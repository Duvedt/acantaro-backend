const pool = require("../db");

// ==========================================
// RUTAS PÚBLICAS
// ==========================================

// GET /api/fincas?ubicacion=...&fecha=...&huespedes=...
async function listarFincas(req, res) {
  try {
    const { ubicacion = "todos", fecha = "cualquiera", huespedes = "cualquiera" } = req.query;

    const conditions = ["estado_finca = 'activa'"];
    const params = [];

    if (ubicacion && ubicacion !== "todos") {
      conditions.push("ciudad_key = ?");
      params.push(ubicacion);
    }

    if (fecha && fecha !== "cualquiera") {
      conditions.push("temporada = ?");
      params.push(fecha);
    }

    if (huespedes && huespedes !== "cualquiera" && !Number.isNaN(Number(huespedes))) {
      conditions.push("huespedes >= ?");
      params.push(Number(huespedes));
    }

    const sql = `
      SELECT id, titulo, municipio, ciudad_key AS ciudadKey, temporada, noches,
             huespedes, disponibilidad, total, noche, estado_finca AS estadoFinca,
             CAST(lat AS DOUBLE) AS lat, CAST(lon AS DOUBLE) AS lon, img
      FROM fincas
      WHERE ${conditions.join(" AND ")}
      ORDER BY id ASC
    `;

    const [rows] = await pool.query(sql, params);
    return res.json({ data: rows });
  } catch (error) {
    console.error("Error al consultar fincas:", error);
    return res.status(500).json({ error: "Error interno al obtener las fincas" });
  }
}

// GET /api/fincas/:id/fechas-ocupadas
async function listarFechasOcupadasFinca(req, res) {
  try {
    const fincaId = Number(req.params.id);
    if (!Number.isFinite(fincaId) || fincaId <= 0) {
      return res.status(400).json({ ok: false, error: "ID de finca inválido" });
    }

    const sql = `
      SELECT id,
             DATE_FORMAT(fecha_inicio, '%Y-%m-%d') AS fecha_inicio,
             DATE_FORMAT(fecha_fin, '%Y-%m-%d') AS fecha_fin,
             estado_reserva
      FROM reservas
      WHERE finca_id = ?
        AND estado_reserva IN ('pendiente', 'confirmada')
        AND fecha_fin >= CURDATE()
      ORDER BY fecha_inicio ASC
    `;

    const [rows] = await pool.execute(sql, [fincaId]);
    return res.json({ ok: true, data: rows });
  } catch (error) {
    console.error("Error al consultar fechas ocupadas:", error);
    return res.status(500).json({ ok: false, error: "Error interno al obtener fechas ocupadas" });
  }
}

// POST /api/reservas (Con bloqueo estricto de traslape de fechas)
async function crearReserva(req, res) {
  try {
    const nombreCompleto = String(
      req.body.nombre_completo || req.body.nombre_cliente || req.body.nombre || ""
    ).trim();

    const telefonoWhatsapp = String(
      req.body.telefono_whatsapp || req.body.telefono || req.body.whatsapp || ""
    ).trim();

    if (!nombreCompleto || !telefonoWhatsapp) {
      return res.status(400).json({
        ok: false,
        error: "Nombre completo y teléfono / WhatsApp son obligatorios"
      });
    }

    const fincaIdRaw = req.body.finca_id ?? null;
    const fincaId =
      fincaIdRaw !== null && fincaIdRaw !== "" && Number.isFinite(Number(fincaIdRaw))
        ? Number(fincaIdRaw)
        : null;

    if (!fincaId || fincaId <= 0) {
      return res.status(400).json({
        ok: false,
        error: "Debes seleccionar una finca válida para reservar"
      });
    }

    const fechaInicio = String(
      req.body.fecha_inicio || req.body.fechaInicio || req.body.fecha_ingreso || ""
    ).trim();

    const fechaFin = String(
      req.body.fecha_fin || req.body.fechaFin || req.body.fecha_salida || ""
    ).trim();

    if (!fechaInicio || !fechaFin) {
      return res.status(400).json({
        ok: false,
        error: "Las fechas de inicio y fin son obligatorias"
      });
    }

    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (!dateRegex.test(fechaInicio) || !dateRegex.test(fechaFin)) {
      return res.status(400).json({
        ok: false,
        error: "Formato de fecha inválido. Usa YYYY-MM-DD"
      });
    }

    if (fechaFin <= fechaInicio) {
      return res.status(400).json({
        ok: false,
        error: "La fecha de salida debe ser posterior a la fecha de ingreso"
      });
    }

    // 1. Verificar que la finca exista y esté activa
    const [fincasRows] = await pool.execute(
      "SELECT id, titulo, estado_finca FROM fincas WHERE id = ? LIMIT 1",
      [fincaId]
    );

    if (fincasRows.length === 0) {
      return res.status(404).json({
        ok: false,
        error: "La finca seleccionada no existe"
      });
    }

    if (fincasRows[0].estado_finca !== "activa") {
      return res.status(400).json({
        ok: false,
        error: "Esta finca no se encuentra disponible actualmente"
      });
    }

    // 2. Verificar cruce de fechas con reservas pendientes o confirmadas
    const conflictoSql = `
      SELECT id,
             DATE_FORMAT(fecha_inicio, '%Y-%m-%d') AS fecha_inicio,
             DATE_FORMAT(fecha_fin, '%Y-%m-%d') AS fecha_fin
      FROM reservas
      WHERE finca_id = ?
        AND estado_reserva IN ('pendiente', 'confirmada')
        AND fecha_inicio < ?
        AND fecha_fin > ?
      LIMIT 1
    `;

    const [conflictos] = await pool.execute(conflictoSql, [
      fincaId,
      fechaFin,
      fechaInicio
    ]);

    if (conflictos.length > 0) {
      return res.status(409).json({
        ok: false,
        error: `La finca ya está reservada entre el ${conflictos[0].fecha_inicio} y el ${conflictos[0].fecha_fin}. Por favor elige otras fechas.`
      });
    }

    const metodoPago = String(
      req.body.metodo_pago || req.body.metodoPago || req.body.pago || ""
    ).trim() || null;

    const notasRequerimientos = String(
      req.body.notas_requerimientos || req.body.notas || req.body.comentarios || ""
    ).trim() || null;

    const sql = `
      INSERT INTO reservas (
        finca_id,
        nombre_completo,
        telefono_whatsapp,
        metodo_pago,
        fecha_inicio,
        fecha_fin,
        notas_requerimientos,
        estado_reserva
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 'pendiente')
    `;

    const [result] = await pool.execute(sql, [
      fincaId,
      nombreCompleto,
      telefonoWhatsapp,
      metodoPago,
      fechaInicio,
      fechaFin,
      notasRequerimientos
    ]);

    return res.status(201).json({
      ok: true,
      id: result.insertId,
      message: "Reserva registrada correctamente"
    });
  } catch (error) {
    console.error("Error al guardar reserva:", error);
    return res.status(500).json({
      ok: false,
      error: "Error interno del servidor al guardar la reserva"
    });
  }
}

// POST /api/pqrs
async function crearPqrs(req, res) {
  try {
    const tipoDocumento = String(
      req.body.tipo_documento || req.body.tipoDocumento || ""
    ).trim();

    const numeroDocumento = String(
      req.body.numero_documento || req.body.numeroDocumento || req.body.documento || ""
    ).trim();

    const numeroContacto = String(
      req.body.numero_contacto || req.body.numeroContacto || req.body.telefono || req.body.contacto || ""
    ).trim();

    const comentarioOpinion = String(
      req.body.comentario_opinion || req.body.comentarioOpinion || req.body.comentario || req.body.opinion || req.body.mensaje || ""
    ).trim();

    if (!tipoDocumento || !numeroDocumento || !numeroContacto || !comentarioOpinion) {
      return res.status(400).json({
        ok: false,
        error: "Tipo de documento, número de documento, número de contacto y comentario / opinión son obligatorios"
      });
    }

    const sql = `
      INSERT INTO pqrs (
        tipo_documento,
        numero_documento,
        numero_contacto,
        comentario_opinion
      ) VALUES (?, ?, ?, ?)
    `;

    const [result] = await pool.execute(sql, [
      tipoDocumento,
      numeroDocumento,
      numeroContacto,
      comentarioOpinion
    ]);

    return res.status(201).json({
      ok: true,
      id: result.insertId,
      message: "PQRS registrada correctamente"
    });
  } catch (error) {
    console.error("Error al guardar PQRS:", error);
    return res.status(500).json({
      ok: false,
      error: "Error interno del servidor al guardar la PQRS"
    });
  }
}

// POST /api/asesorias
async function crearAsesoria(req, res) {
  try {
    const nombreCompleto = String(
      req.body.nombre_completo || req.body.nombre || ""
    ).trim();

    const telefonoWhatsapp = String(
      req.body.telefono_whatsapp || req.body.telefono || req.body.whatsapp || ""
    ).trim();

    if (!nombreCompleto || !telefonoWhatsapp) {
      return res.status(400).json({
        error: "Nombre completo y teléfono / WhatsApp son obligatorios"
      });
    }

    const rawHuespedes = req.body.numero_huespedes ?? req.body.huespedes ?? null;
    const numeroHuespedes =
      rawHuespedes !== null && rawHuespedes !== "" && Number.isFinite(Number(rawHuespedes))
        ? Number(rawHuespedes)
        : null;

    const municipioPreferido = String(
      req.body.municipio_preferido || req.body.municipio || req.body.destino || ""
    ).trim() || null;

    const presupuestoNoche = String(
      req.body.presupuesto_noche || req.body.presupuesto || ""
    ).trim() || null;

    const notasRequerimientos = String(
      req.body.notas_requerimientos || req.body.notas || ""
    ).trim() || null;

    const sql = `
      INSERT INTO asesorias (
        nombre_completo,
        telefono_whatsapp,
        numero_huespedes,
        municipio_preferido,
        presupuesto_noche,
        notas_requerimientos
      ) VALUES (?, ?, ?, ?, ?, ?)
    `;

    const [result] = await pool.execute(sql, [
      nombreCompleto,
      telefonoWhatsapp,
      numeroHuespedes,
      municipioPreferido,
      presupuestoNoche,
      notasRequerimientos
    ]);

    return res.status(201).json({
      ok: true,
      id: result.insertId
    });
  } catch (error) {
    console.error("Error al guardar asesoría:", error);
    return res.status(500).json({ error: "Error interno del servidor" });
  }
}

// ==========================================
// RUTAS ADMINISTRATIVAS DE FINCAS (ADMIN)
// ==========================================

// GET /api/admin/fincas
async function adminListarFincas(req, res) {
  try {
    const sql = `
      SELECT id, titulo, municipio, ciudad_key AS ciudadKey, temporada, noches,
             huespedes, disponibilidad, total, noche, estado_finca AS estadoFinca,
             CAST(lat AS DOUBLE) AS lat, CAST(lon AS DOUBLE) AS lon, img
      FROM fincas
      ORDER BY id DESC
    `;
    const [rows] = await pool.query(sql);
    return res.json({ ok: true, data: rows });
  } catch (error) {
    console.error("Error al listar fincas en admin:", error);
    return res.status(500).json({ ok: false, error: "Error interno al obtener las fincas" });
  }
}

// POST /api/admin/fincas
async function adminCrearFinca(req, res) {
  try {
    const titulo = String(req.body.titulo || "").trim();
    const municipio = String(req.body.municipio || "").trim();

    if (!titulo || !municipio) {
      return res.status(400).json({
        ok: false,
        error: "Título y municipio son obligatorios"
      });
    }

    const ciudadKey = String(req.body.ciudad_key || req.body.ciudadKey || municipio)
      .trim()
      .toLowerCase();
    const temporada = String(req.body.temporada || "cualquiera").trim();
    const noches = Number.isFinite(Number(req.body.noches)) ? Number(req.body.noches) : 1;
    const huespedes = Number.isFinite(Number(req.body.huespedes)) ? Number(req.body.huespedes) : 2;
    const disponibilidad = String(req.body.disponibilidad || "Disponible").trim();
    const total = req.body.total !== undefined && req.body.total !== "" ? Number(req.body.total) : null;
    const noche = req.body.noche !== undefined && req.body.noche !== "" ? Number(req.body.noche) : null;
    const lat = req.body.lat !== undefined && req.body.lat !== "" ? Number(req.body.lat) : null;
    const lon = req.body.lon !== undefined && req.body.lon !== "" ? Number(req.body.lon) : null;
    const img = String(req.body.img || "").trim() || null;
    const estadoFinca =
      req.body.estado_finca === "inactiva" || req.body.estadoFinca === "inactiva"
        ? "inactiva"
        : "activa";

    const sql = `
      INSERT INTO fincas (
        titulo, municipio, ciudad_key, temporada, noches,
        huespedes, disponibilidad, total, noche, lat, lon, img, estado_finca
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    const [result] = await pool.execute(sql, [
      titulo,
      municipio,
      ciudadKey,
      temporada,
      noches,
      huespedes,
      disponibilidad,
      total,
      noche,
      lat,
      lon,
      img,
      estadoFinca
    ]);

    return res.status(201).json({
      ok: true,
      id: result.insertId,
      message: "Finca creada correctamente"
    });
  } catch (error) {
    console.error("Error al crear finca:", error);
    return res.status(500).json({ ok: false, error: "Error interno al crear la finca" });
  }
}

// PUT /api/admin/fincas/:id
async function adminActualizarFinca(req, res) {
  try {
    const id = Number(req.params.id);
    if (!Number.isFinite(id) || id <= 0) {
      return res.status(400).json({ ok: false, error: "ID de finca inválido" });
    }

    const titulo = String(req.body.titulo || "").trim();
    const municipio = String(req.body.municipio || "").trim();

    if (!titulo || !municipio) {
      return res.status(400).json({
        ok: false,
        error: "Título y municipio son obligatorios"
      });
    }

    const ciudadKey = String(req.body.ciudad_key || req.body.ciudadKey || municipio)
      .trim()
      .toLowerCase();
    const temporada = String(req.body.temporada || "cualquiera").trim();
    const noches = Number.isFinite(Number(req.body.noches)) ? Number(req.body.noches) : 1;
    const huespedes = Number.isFinite(Number(req.body.huespedes)) ? Number(req.body.huespedes) : 2;
    const disponibilidad = String(req.body.disponibilidad || "Disponible").trim();
    const total = req.body.total !== undefined && req.body.total !== "" ? Number(req.body.total) : null;
    const noche = req.body.noche !== undefined && req.body.noche !== "" ? Number(req.body.noche) : null;
    const lat = req.body.lat !== undefined && req.body.lat !== "" ? Number(req.body.lat) : null;
    const lon = req.body.lon !== undefined && req.body.lon !== "" ? Number(req.body.lon) : null;
    const img = String(req.body.img || "").trim() || null;
    const estadoFinca =
      req.body.estado_finca === "inactiva" || req.body.estadoFinca === "inactiva"
        ? "inactiva"
        : "activa";

    const sql = `
      UPDATE fincas
      SET titulo = ?,
          municipio = ?,
          ciudad_key = ?,
          temporada = ?,
          noches = ?,
          huespedes = ?,
          disponibilidad = ?,
          total = ?,
          noche = ?,
          lat = ?,
          lon = ?,
          img = ?,
          estado_finca = ?
      WHERE id = ?
    `;

    const [result] = await pool.execute(sql, [
      titulo,
      municipio,
      ciudadKey,
      temporada,
      noches,
      huespedes,
      disponibilidad,
      total,
      noche,
      lat,
      lon,
      img,
      estadoFinca,
      id
    ]);

    if (result.affectedRows === 0) {
      return res.status(404).json({ ok: false, error: "Finca no encontrada" });
    }

    return res.json({
      ok: true,
      message: "Finca actualizada correctamente"
    });
  } catch (error) {
    console.error("Error al actualizar finca:", error);
    return res.status(500).json({ ok: false, error: "Error interno al actualizar la finca" });
  }
}

// PATCH /api/admin/fincas/:id/estado
async function adminCambiarEstadoFinca(req, res) {
  try {
    const id = Number(req.params.id);
    if (!Number.isFinite(id) || id <= 0) {
      return res.status(400).json({ ok: false, error: "ID de finca inválido" });
    }

    const estadoSolicitado = req.body.estado_finca || req.body.estadoFinca;

    if (estadoSolicitado && !["activa", "inactiva"].includes(estadoSolicitado)) {
      return res.status(400).json({
        ok: false,
        error: "El estado debe ser 'activa' o 'inactiva'"
      });
    }

    let sql;
    let params;

    if (estadoSolicitado) {
      sql = "UPDATE fincas SET estado_finca = ? WHERE id = ?";
      params = [estadoSolicitado, id];
    } else {
      sql = `
        UPDATE fincas
        SET estado_finca = IF(estado_finca = 'activa', 'inactiva', 'activa')
        WHERE id = ?
      `;
      params = [id];
    }

    const [result] = await pool.execute(sql, params);

    if (result.affectedRows === 0) {
      return res.status(404).json({ ok: false, error: "Finca no encontrada" });
    }

    const [rows] = await pool.execute(
      "SELECT id, titulo, estado_finca AS estadoFinca FROM fincas WHERE id = ?",
      [id]
    );

    return res.json({
      ok: true,
      message: `Estado actualizado a ${rows[0].estadoFinca}`,
      finca: rows[0]
    });
  } catch (error) {
    console.error("Error al cambiar estado de finca:", error);
    return res.status(500).json({ ok: false, error: "Error interno al cambiar el estado de la finca" });
  }
}

// ==========================================
// RUTAS ADMINISTRATIVAS DE RESERVAS (ADMIN)
// ==========================================

// GET /api/admin/reservas
async function adminListarReservas(req, res) {
  try {
    const sql = `
      SELECT r.id,
             r.finca_id,
             f.titulo AS finca_titulo,
             f.municipio AS finca_municipio,
             r.nombre_completo,
             r.telefono_whatsapp,
             r.metodo_pago,
             DATE_FORMAT(r.fecha_inicio, '%Y-%m-%d') AS fecha_inicio,
             DATE_FORMAT(r.fecha_fin, '%Y-%m-%d') AS fecha_fin,
             r.notas_requerimientos,
             r.estado_reserva,
             r.creado_en
      FROM reservas r
      LEFT JOIN fincas f ON f.id = r.finca_id
      ORDER BY r.id DESC
    `;
    const [rows] = await pool.query(sql);
    return res.json({ ok: true, data: rows });
  } catch (error) {
    console.error("Error al listar reservas en admin:", error);
    return res.status(500).json({ ok: false, error: "Error interno al obtener las reservas" });
  }
}

// PATCH /api/admin/reservas/:id/estado
async function adminCambiarEstadoReserva(req, res) {
  try {
    const id = Number(req.params.id);
    if (!Number.isFinite(id) || id <= 0) {
      return res.status(400).json({ ok: false, error: "ID de reserva inválido" });
    }

    const estadoReserva = String(req.body.estado_reserva || req.body.estadoReserva || "").trim();
    const estadosValidos = ["pendiente", "confirmada", "cancelada"];

    if (!estadosValidos.includes(estadoReserva)) {
      return res.status(400).json({
        ok: false,
        error: "Estado inválido. Debe ser: pendiente, confirmada o cancelada"
      });
    }

    const [result] = await pool.execute(
      "UPDATE reservas SET estado_reserva = ? WHERE id = ?",
      [estadoReserva, id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ ok: false, error: "Reserva no encontrada" });
    }

    return res.json({
      ok: true,
      message: `Reserva actualizada a ${estadoReserva}`
    });
  } catch (error) {
    console.error("Error al actualizar estado de reserva:", error);
    return res.status(500).json({ ok: false, error: "Error interno al actualizar la reserva" });
  }
}
// ==========================================
// RUTAS ADMINISTRATIVAS DE PQRS Y ASESORÍAS
// ==========================================

// GET /api/admin/pqrs
async function adminListarPqrs(req, res) {
  try {
    const sql = `
      SELECT id,
             tipo_documento,
             numero_documento,
             numero_contacto,
             comentario_opinion,
             estado_pqr,
             respuesta_admin,
             creado_en,
             actualizado_en
      FROM pqrs
      ORDER BY id DESC
    `;
    const [rows] = await pool.query(sql);
    return res.json({ ok: true, data: rows });
  } catch (error) {
    console.error("Error al listar PQRS en admin:", error);
    return res.status(500).json({ ok: false, error: "Error interno al obtener las PQRS" });
  }
}

// PATCH /api/admin/pqrs/:id
async function adminGestionarPqrs(req, res) {
  try {
    const id = Number(req.params.id);
    if (!Number.isFinite(id) || id <= 0) {
      return res.status(400).json({ ok: false, error: "ID de PQRS inválido" });
    }

    const estadoPqr = String(req.body.estado_pqr || req.body.estadoPqr || "").trim();
    const respuestaAdmin =
      req.body.respuesta_admin !== undefined
        ? String(req.body.respuesta_admin || "").trim() || null
        : req.body.respuestaAdmin !== undefined
        ? String(req.body.respuestaAdmin || "").trim() || null
        : null;

    const estadosValidos = ["pendiente", "en_proceso", "resuelta"];
    if (!estadosValidos.includes(estadoPqr)) {
      return res.status(400).json({
        ok: false,
        error: "Estado inválido. Debe ser: pendiente, en_proceso o resuelta"
      });
    }

    const [result] = await pool.execute(
      "UPDATE pqrs SET estado_pqr = ?, respuesta_admin = ? WHERE id = ?",
      [estadoPqr, respuestaAdmin, id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ ok: false, error: "PQRS no encontrada" });
    }

    return res.json({
      ok: true,
      message: `PQRS actualizada a ${estadoPqr}`
    });
  } catch (error) {
    console.error("Error al gestionar PQRS:", error);
    return res.status(500).json({ ok: false, error: "Error interno al actualizar la PQRS" });
  }
}

// GET /api/admin/asesorias
async function adminListarAsesorias(req, res) {
  try {
    const sql = `
      SELECT id,
             nombre_completo,
             telefono_whatsapp,
             numero_huespedes,
             municipio_preferido,
             presupuesto_noche,
             notas_requerimientos,
             estado_asesoria,
             notas_admin,
             creado_en,
             actualizado_en
      FROM asesorias
      ORDER BY id DESC
    `;
    const [rows] = await pool.query(sql);
    return res.json({ ok: true, data: rows });
  } catch (error) {
    console.error("Error al listar asesorías en admin:", error);
    return res.status(500).json({ ok: false, error: "Error interno al obtener las asesorías" });
  }
}

// PATCH /api/admin/asesorias/:id
async function adminGestionarAsesoria(req, res) {
  try {
    const id = Number(req.params.id);
    if (!Number.isFinite(id) || id <= 0) {
      return res.status(400).json({ ok: false, error: "ID de asesoría inválido" });
    }

    const estadoAsesoria = String(req.body.estado_asesoria || req.body.estadoAsesoria || "").trim();
    const notasAdmin =
      req.body.notas_admin !== undefined
        ? String(req.body.notas_admin || "").trim() || null
        : req.body.notasAdmin !== undefined
        ? String(req.body.notasAdmin || "").trim() || null
        : null;

    const estadosValidos = ["nueva", "contactada", "cerrada"];
    if (!estadosValidos.includes(estadoAsesoria)) {
      return res.status(400).json({
        ok: false,
        error: "Estado inválido. Debe ser: nueva, contactada o cerrada"
      });
    }

    const [result] = await pool.execute(
      "UPDATE asesorias SET estado_asesoria = ?, notas_admin = ? WHERE id = ?",
      [estadoAsesoria, notasAdmin, id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ ok: false, error: "Asesoría no encontrada" });
    }

    return res.json({
      ok: true,
      message: `Asesoría actualizada a ${estadoAsesoria}`
    });
  } catch (error) {
    console.error("Error al gestionar asesoría:", error);
    return res.status(500).json({ ok: false, error: "Error interno al actualizar la asesoría" });
  }
}

module.exports = {
  listarFincas,
  listarFechasOcupadasFinca,
  crearReserva,
  crearPqrs,
  crearAsesoria,
  adminListarFincas,
  adminCrearFinca,
  adminActualizarFinca,
  adminCambiarEstadoFinca,
  adminListarReservas,
  adminCambiarEstadoReserva,
  adminListarPqrs,
  adminGestionarPqrs,
  adminListarAsesorias,
  adminGestionarAsesoria
};
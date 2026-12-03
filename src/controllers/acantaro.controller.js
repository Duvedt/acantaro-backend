const pool = require("../db");

// GET /api/fincas?ubicacion=...&fecha=...&huespedes=...
async function listarFincas(req, res) {
  try {
    const { ubicacion = "todos", fecha = "cualquiera", huespedes = "cualquiera" } = req.query;

    const conditions = [];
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

    let sql = `
      SELECT id, titulo, municipio, ciudad_key AS ciudadKey, temporada, noches,
             huespedes, disponibilidad, total, noche,
             CAST(lat AS DOUBLE) AS lat, CAST(lon AS DOUBLE) AS lon, img
      FROM fincas
    `;

    if (conditions.length > 0) {
      sql += " WHERE " + conditions.join(" AND ");
    }

    sql += " ORDER BY id ASC";

    const [rows] = await pool.query(sql, params);
    return res.json({ data: rows });
  } catch (error) {
    console.error("Error al consultar fincas:", error);
    return res.status(500).json({ error: "Error interno al obtener las fincas" });
  }
}

// POST /api/reservas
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

    const metodoPago = String(
      req.body.metodo_pago || req.body.metodoPago || req.body.pago || ""
    ).trim() || null;

    const fechaInicio = String(
      req.body.fecha_inicio || req.body.fechaInicio || req.body.fecha_ingreso || ""
    ).trim() || null;

    const fechaFin = String(
      req.body.fecha_fin || req.body.fechaFin || req.body.fecha_salida || ""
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
        notas_requerimientos
      ) VALUES (?, ?, ?, ?, ?, ?, ?)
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

module.exports = {
  listarFincas,
  crearReserva,
  crearPqrs,
  crearAsesoria
};
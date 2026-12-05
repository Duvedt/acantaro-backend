const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const pool = require("../config/db");

function generarToken(usuario) {
  return jwt.sign(
    {
      id: usuario.id,
      nombre: usuario.nombre,
      correo: usuario.correo,
      rol: usuario.rol
    },
    process.env.JWT_SECRET,
    { expiresIn: "7d" }
  );
}

async function registro(req, res) {
  try {
    const nombre = String(req.body.nombre || "").trim();
    const correo = String(req.body.correo || req.body.email || "").trim().toLowerCase();
    const password = String(req.body.password || "");

    if (!nombre || !correo || !password) {
      return res.status(400).json({
        ok: false,
        error: "Nombre, correo y contraseña son obligatorios"
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        ok: false,
        error: "La contraseña debe tener al menos 6 caracteres"
      });
    }

    const [existentes] = await pool.execute(
      "SELECT id FROM usuarios WHERE correo = ? LIMIT 1",
      [correo]
    );

    if (existentes.length > 0) {
      return res.status(409).json({
        ok: false,
        error: "Ya existe una cuenta registrada con ese correo"
      });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    // Siempre se registra como 'usuario' por seguridad
    const [result] = await pool.execute(
      "INSERT INTO usuarios (nombre, correo, password_hash, rol) VALUES (?, ?, ?, 'usuario')",
      [nombre, correo, passwordHash]
    );

    const usuarioCreado = {
      id: result.insertId,
      nombre,
      correo,
      rol: "usuario"
    };

    const token = generarToken(usuarioCreado);

    return res.status(201).json({
      ok: true,
      message: "Usuario registrado correctamente",
      token,
      usuario: usuarioCreado
    });
  } catch (error) {
    console.error("Error en registro:", error);
    return res.status(500).json({
      ok: false,
      error: "Error interno del servidor al registrar el usuario"
    });
  }
}

async function login(req, res) {
  try {
    const correo = String(req.body.correo || req.body.email || "").trim().toLowerCase();
    const password = String(req.body.password || "");

    if (!correo || !password) {
      return res.status(400).json({
        ok: false,
        error: "Correo y contraseña son obligatorios"
      });
    }

    const [rows] = await pool.execute(
      "SELECT id, nombre, correo, password_hash, rol, activo FROM usuarios WHERE correo = ? LIMIT 1",
      [correo]
    );

    if (rows.length === 0) {
      return res.status(401).json({
        ok: false,
        error: "Credenciales inválidas"
      });
    }

    const usuario = rows[0];

    if (!usuario.activo) {
      return res.status(403).json({
        ok: false,
        error: "La cuenta está desactivada"
      });
    }

    const passwordValido = await bcrypt.compare(password, usuario.password_hash);
    if (!passwordValido) {
      return res.status(401).json({
        ok: false,
        error: "Credenciales inválidas"
      });
    }

    const payloadUsuario = {
      id: usuario.id,
      nombre: usuario.nombre,
      correo: usuario.correo,
      rol: usuario.rol
    };

    const token = generarToken(payloadUsuario);

    return res.json({
      ok: true,
      message: "Inicio de sesión exitoso",
      token,
      usuario: payloadUsuario
    });
  } catch (error) {
    console.error("Error en login:", error);
    return res.status(500).json({
      ok: false,
      error: "Error interno del servidor al iniciar sesión"
    });
  }
}

async function perfil(req, res) {
  return res.json({
    ok: true,
    usuario: req.usuario
  });
}

module.exports = {
  registro,
  login,
  perfil
};
const jwt = require("jsonwebtoken");

function verificarToken(req, res, next) {
  const authHeader = req.headers.authorization || "";
  const [scheme, token] = authHeader.split(" ");

  if (scheme !== "Bearer" || !token) {
    return res.status(401).json({
      ok: false,
      error: "Token de autenticación requerido"
    });
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    req.usuario = {
      id: payload.id,
      nombre: payload.nombre,
      correo: payload.correo,
      rol: payload.rol
    };
    return next();
  } catch (error) {
    return res.status(401).json({
      ok: false,
      error: "Token inválido o expirado"
    });
  }
}

function requerirAdmin(req, res, next) {
  if (!req.usuario || req.usuario.rol !== "admin") {
    return res.status(403).json({
      ok: false,
      error: "Acceso denegado: se requieren permisos de administrador"
    });
  }
  return next();
}

module.exports = {
  verificarToken,
  requerirAdmin
};
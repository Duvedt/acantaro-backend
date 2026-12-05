const express = require("express");
const router = express.Router();
const {
  listarFincas,
  listarFechasOcupadasFinca,
  crearReserva,
  crearAsesoria,
  crearPqrs,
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
} = require("../controllers/acantaro.controller");
const { verificarToken, requerirAdmin } = require("../middleware/auth.middleware");

router.get("/health", (req, res) => {
  res.json({ status: "ok", servicio: "acantaro-backend" });
});

// Rutas públicas
router.get("/fincas", listarFincas);
router.get("/fincas/:id/fechas-ocupadas", listarFechasOcupadasFinca);
router.post("/reservas", crearReserva);
router.post("/pqrs", crearPqrs);
router.post("/asesorias", crearAsesoria);

// Rutas protegidas (Solo Admin) - Gestión de fincas
router.get("/admin/fincas", verificarToken, requerirAdmin, adminListarFincas);
router.post("/admin/fincas", verificarToken, requerirAdmin, adminCrearFinca);
router.put("/admin/fincas/:id", verificarToken, requerirAdmin, adminActualizarFinca);
router.patch("/admin/fincas/:id/estado", verificarToken, requerirAdmin, adminCambiarEstadoFinca);

// Rutas protegidas (Solo Admin) - Gestión de reservas
router.get("/admin/reservas", verificarToken, requerirAdmin, adminListarReservas);
router.patch("/admin/reservas/:id/estado", verificarToken, requerirAdmin, adminCambiarEstadoReserva);

// Rutas protegidas (Solo Admin) - Gestión de PQRS y Asesorías
router.get("/admin/pqrs", verificarToken, requerirAdmin, adminListarPqrs);
router.patch("/admin/pqrs/:id", verificarToken, requerirAdmin, adminGestionarPqrs);
router.get("/admin/asesorias", verificarToken, requerirAdmin, adminListarAsesorias);
router.patch("/admin/asesorias/:id", verificarToken, requerirAdmin, adminGestionarAsesoria);

module.exports = router;
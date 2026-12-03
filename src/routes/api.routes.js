const express = require("express");
const router = express.Router();
const {
  listarFincas,
  crearReserva,
  crearPqr,
  crearAsesoria,
  crearPqrs
} = require("../controllers/acantaro.controller");

router.get("/health", (req, res) => {
  res.json({ status: "ok", servicio: "acantaro-backend" });
});

router.get("/fincas", listarFincas);
router.post("/reservas", crearReserva);
router.post("/pqrs", crearPqrs); 
router.post("/asesorias", crearAsesoria);

module.exports = router;
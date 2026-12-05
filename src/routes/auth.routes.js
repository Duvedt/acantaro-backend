const express = require("express");
const router = express.Router();
const { registro, login, perfil } = require("../controllers/auth.controller");
const { verificarToken } = require("../middleware/auth.middleware");

router.post("/registro", registro);
router.post("/login", login);
router.get("/me", verificarToken, perfil);

module.exports = router;
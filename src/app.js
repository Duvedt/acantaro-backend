const express = require("express");
const cors = require("cors");
require("dotenv").config();

const apiRoutes = require("./routes/api.routes");

const app = express();
const PORT = process.env.PORT || 3000;

// Permite peticiones desde tu frontend local y desde Vercel
const allowedOrigins = [
  "http://localhost:5500",
  "http://127.0.0.1:5500",
  process.env.FRONTEND_ORIGIN
].filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin) || origin.endsWith(".vercel.app")) {
        return callback(null, true);
      }
      return callback(new Error("Origen no permitido por CORS"));
    }
  })
);

app.use(express.json());

app.use("/api", apiRoutes);

app.listen(PORT, () => {
  console.log(`Servidor Acantaro escuchando en http://localhost:${PORT}`);
});
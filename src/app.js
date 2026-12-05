const express = require("express");
const cors = require("cors");
require("dotenv").config();

const apiRoutes = require("./routes/api.routes");

const authRoutes = require("./routes/auth.routes");
// ... después de express.json() y cors()
app.use("/api/auth", authRoutes);

const app = express();
const PORT = process.env.PORT || 3000;

// Permite peticiones desde tu frontend local y desde Vercel
const allowedOrigins = [
  "http://localhost:5500",
  "http://127.0.0.1:5500",
  "http://localhost:3000",
  "https://acantaro-11x1ru5rf-duvedt.vercel.app",
  process.env.FRONTEND_ORIGIN
].filter(Boolean);

function isVercelOrigin(origin) {
  try {
    const parsed = new URL(origin);
    return parsed.protocol === "https:" && parsed.hostname.endsWith(".vercel.app");
  } catch {
    return false;
  }
}

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin) || isVercelOrigin(origin)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"]
  })
);

app.use(express.json());

app.use("/api", apiRoutes);

app.listen(PORT, () => {
  console.log(`Servidor Acantaro escuchando en http://localhost:${PORT}`);
});
const mysql = require("mysql2/promise");

const pool = mysql.createPool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT) || 4000,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME || "acantaro_db",
  ssl: {
    minVersion: "TLSv1.2",
    rejectUnauthorized: false
  },
  waitForConnections: true,
  connectionLimit: 10
});

module.exports = pool;
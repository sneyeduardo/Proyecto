const mysql = require('mysql2/promise');
const fs = require('fs');
const path = require('path');

const caPath = path.join(__dirname, 'ca.pem');

// Si guardas el certificado de Aiven en config/ca.pem valida estrictamente; si no, usa SSL directo
const sslConfig = fs.existsSync(caPath)
  ? { ca: fs.readFileSync(caPath), rejectUnauthorized: true }
  : { rejectUnauthorized: false };

const pool = mysql.createPool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  ssl: sslConfig,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  charset: 'utf8mb4',
});

async function testConnection() {
  const connection = await pool.getConnection();
  try {
    await connection.ping();
    return true;
  } finally {
    connection.release();
  }
}

module.exports = { pool, testConnection };
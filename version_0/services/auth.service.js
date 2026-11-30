const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { pool } = require('../config/db');

const BCRYPT_ROUNDS = 10;
const OTP_EXPIRATION_MINUTES = 10;
const MAX_OTP_ATTEMPTS = 5;

const hashPassword = async (plainPassword) => bcrypt.hash(plainPassword, BCRYPT_ROUNDS);

const verifyPassword = async (plainPassword, hash) => bcrypt.compare(plainPassword, hash);

const sha256 = (value) => crypto.createHash('sha256').update(String(value)).digest('hex');

const getClientIp = (req) => {
  const forwarded = req.headers['x-forwarded-for'];
  if (forwarded) return forwarded.split(',')[0].trim();
  return req.ip || req.socket?.remoteAddress || '127.0.0.1';
};

/**
 * Genera un OTP numérico de 6 dígitos, invalida pendientes del mismo propósito
 * y guarda su hash SHA-256 en autenticacion_tokens_otp.
 */
async function generarOtp(usuarioId, proposito, ip, canal = 'EMAIL', conn = pool) {
  const codigoPlano = String(crypto.randomInt(100000, 1000000));
  const codigoHash = sha256(codigoPlano);

  // Invalidar tokens previos no consumidos del mismo propósito
  await conn.query(
    `UPDATE autenticacion_tokens_otp
     SET consumido_en = NOW()
     WHERE usuario_id = ? AND proposito = ? AND consumido_en IS NULL`,
    [usuarioId, proposito]
  );

  await conn.query(
    `INSERT INTO autenticacion_tokens_otp
      (usuario_id, proposito, codigo_otp_hash, canal_envio, expira_en, ip_solicitud)
     VALUES (?, ?, ?, ?, DATE_ADD(NOW(), INTERVAL ? MINUTE), ?)`,
    [usuarioId, proposito, codigoHash, canal, OTP_EXPIRATION_MINUTES, ip]
  );

  return codigoPlano;
}

/**
 * Valida un código OTP contra el último token activo del usuario.
 */
async function validarOtp(usuarioId, proposito, codigoIngresado) {
  const [rows] = await pool.query(
    `SELECT token_id, codigo_otp_hash, intentos_validacion, expira_en
     FROM autenticacion_tokens_otp
     WHERE usuario_id = ? AND proposito = ? AND consumido_en IS NULL
     ORDER BY creado_en DESC
     LIMIT 1`,
    [usuarioId, proposito]
  );

  if (rows.length === 0) {
    return { ok: false, motivo: 'No hay un código OTP activo. Solicita uno nuevo.' };
  }

  const token = rows[0];

  if (new Date(token.expira_en) < new Date()) {
    return { ok: false, motivo: 'El código OTP ha expirado. Solicita uno nuevo.' };
  }

  if (token.intentos_validacion >= MAX_OTP_ATTEMPTS) {
    return { ok: false, motivo: 'Demasiados intentos fallidos con este código. Solicita uno nuevo.' };
  }

  if (sha256(codigoIngresado) !== token.codigo_otp_hash) {
    await pool.query(
      `UPDATE autenticacion_tokens_otp
       SET intentos_validacion = intentos_validacion + 1
       WHERE token_id = ?`,
      [token.token_id]
    );
    return { ok: false, motivo: 'Código OTP incorrecto.' };
  }

  await pool.query(
    `UPDATE autenticacion_tokens_otp SET consumido_en = NOW() WHERE token_id = ?`,
    [token.token_id]
  );

  return { ok: true };
}

/**
 * Crea una sesión persistente en sesiones_usuarios y devuelve los JWT firmados.
 */
async function crearSesion(usuario, ip, userAgent, remember = false) {
  const sesionId = crypto.randomUUID();
  const diasRefresh = remember ? 30 : 1;

  const payloadBase = {
    sid: sesionId,
    uid: usuario.usuario_id,
    aid: usuario.actor_id,
    tipo: usuario.tipo_usuario,
    nombre: usuario.nombre_mostrar,
  };

  const accessToken = jwt.sign(payloadBase, process.env.JWT_SECRET, {
    expiresIn: '2h',
  });

  const refreshToken = jwt.sign(
    { sid: sesionId, uid: usuario.usuario_id },
    process.env.JWT_REFRESH_SECRET,
    { expiresIn: `${diasRefresh}d` }
  );

  await pool.query(
    `INSERT INTO sesiones_usuarios
      (sesion_id, usuario_id, refresh_token_hash, user_agent, ip_conexion, expira_en)
     VALUES (?, ?, ?, ?, ?, DATE_ADD(NOW(), INTERVAL ? DAY))`,
    [
      sesionId,
      usuario.usuario_id,
      sha256(refreshToken),
      (userAgent || '').slice(0, 255),
      ip,
      diasRefresh,
    ]
  );

  await pool.query(
    `UPDATE usuarios
     SET ultimo_acceso_en = NOW(), intentos_fallidos = 0, bloqueado_hasta = NULL
     WHERE usuario_id = ?`,
    [usuario.usuario_id]
  );

  return { sesionId, accessToken, refreshToken, diasRefresh };
}

/**
 * Revoca una sesión en sesiones_usuarios (Logout).
 */
async function revocarSesion(sesionId) {
  await pool.query(
    `UPDATE sesiones_usuarios SET revocada = 1 WHERE sesion_id = ?`,
    [sesionId]
  );
}

/**
 * Registra la aceptación de todos los documentos legales vigentes (para Onboarding).
 */
async function registrarFirmasLegales(conn, usuarioId, ip, userAgent) {
  const [docs] = await conn.query(
    `SELECT documento_id, hash_contenido_sha256
     FROM documentos_legales
     WHERE obligatorio_registro = 1 AND vigente = 1`
  );

  const ahora = new Date().toISOString();
  for (const doc of docs) {
    const evidencia = sha256(
      `${usuarioId}|${doc.documento_id}|${doc.hash_contenido_sha256}|${ahora}|${ip}`
    );
    await conn.query(
      `INSERT IGNORE INTO firmas_documentos_usuarios
        (usuario_id, documento_id, firmado_digitalmente, firma_hash_evidencia, ip_firma, user_agent_firma)
       VALUES (?, ?, 1, ?, ?, ?)`,
      [usuarioId, doc.documento_id, evidencia, ip, (userAgent || '').slice(0, 255)]
    );
  }
}

module.exports = {
  hashPassword,
  verifyPassword,
  sha256,
  getClientIp,
  generarOtp,
  validarOtp,
  crearSesion,
  revocarSesion,
  registrarFirmasLegales,
};
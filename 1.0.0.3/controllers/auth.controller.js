const jwt = require('jsonwebtoken');
const { pool } = require('../config/db');
const authService = require('../services/auth.service');
const mailService = require('../services/mail.service');
const MAX_LOGIN_ATTEMPTS = 5;
const LOCK_MINUTES = 15;

const COOKIE_BASE = {
  httpOnly: true,
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production',
  path: '/',
};

function mapearTiposUsuario(tipoActor) {
  if (tipoActor === 'NATURAL') return ['CLIENTE_NATURAL'];
  if (tipoActor === 'JURIDICO') return ['CLIENTE_JURIDICO'];
  if (tipoActor === 'USUARIO_APP') return ['ADMINISTRADOR', 'OPERADOR', 'ADM_REPORTES'];
  return [];
}

function renderRegistro(req, res) {
  return res.render('registro', {
    layout: false,
    title: 'Registrarme | ConstruGuía',
  });
}

async function validarRegistro(req, res) {
  try {
    const tipoActor = String(req.body.tipo_actor || 'NATURAL').toUpperCase();
    const tipoDoc = String(req.body.tipo_documento || 'V').toUpperCase();
    const numLimpio = String(req.body.numero_documento || '').replace(/\D/g, '');

    if (!numLimpio || numLimpio.length < 6) {
      return res.status(400).json({ ok: false, message: 'Número de documento inválido.' });
    }

    const prefijosValidos = {
      NATURAL: ['V', 'E'],
      JURIDICO: ['J'],
      USUARIO_APP: ['V', 'E'],
    };

    if (!prefijosValidos[tipoActor]?.includes(tipoDoc)) {
      return res.status(400).json({
        ok: false,
        message: `El prefijo ${tipoDoc} no corresponde al perfil ${tipoActor}.`,
      });
    }

    const actorIdNum = Number(numLimpio);

    // 1. Verificar en actores_comerciales por actor_id (cédula / RIF numérico)
    const [actores] = await pool.query(
      'SELECT actor_id, tipo_actor FROM actores_comerciales WHERE actor_id = ? LIMIT 1',
      [actorIdNum]
    );

    if (actores.length > 0) {
      return res.json({
        ok: true,
        registrado: true,
        tipo_actor_existente: actores[0].tipo_actor,
        message: 'Este documento ya está registrado en ConstruGuía.',
      });
    }

    // 2. Verificación adicional en clientes_naturales por numero_documento
    if (tipoActor === 'NATURAL') {
      const [naturales] = await pool.query(
        'SELECT actor_id FROM clientes_naturales WHERE numero_documento = ? LIMIT 1',
        [numLimpio]
      );
      if (naturales.length > 0) {
        return res.json({
          ok: true,
          registrado: true,
          message: 'Esta cédula ya se encuentra registrada como Persona Natural.',
        });
      }
    }

    return res.json({
      ok: true,
      registrado: false,
      tipo_actor: tipoActor,
      tipo_documento: tipoDoc,
      numero_documento: numLimpio,
    });
  } catch (error) {
    console.error('Error en validarRegistro:', error);
    return res.status(500).json({ ok: false, message: 'Error interno al validar el documento.' });
  }
}

/**
 * POST /api/auth/login
 * Paso 1: Valida Cédula/RIF + Contraseña y genera OTP 2FA (si aplica) o abre sesión.
 */
async function login(req, res) {
  try {
    const { tipo_actor, tipo_documento, numero_documento, password, remember } = req.body;

    const tiposValidos = mapearTiposUsuario(tipo_actor);
    if (tiposValidos.length === 0 || !tipo_documento || !numero_documento || !password) {
      return res.status(400).json({ ok: false, error: 'Completa todos los campos de acceso.' });
    }

    const docLimpio = String(numero_documento).trim();
    const placeholders = tiposValidos.map(() => '?').join(', ');

    const [rows] = await pool.query(
      `SELECT u.*, a.estado_comercial
       FROM usuarios u
       INNER JOIN actores_comerciales a ON a.actor_id = u.actor_id
       WHERE u.tipo_documento = ?
         AND u.numero_documento = ?
         AND u.tipo_usuario IN (${placeholders})
       LIMIT 1`,
      [tipo_documento, docLimpio, ...tiposValidos]
    );

    if (rows.length === 0) {
      return res.status(401).json({ ok: false, error: 'Documento o contraseña incorrectos.' });
    }

    const usuario = rows[0];

    if (usuario.estado_cuenta === 'INACTIVO' || usuario.estado_cuenta === 'BLOQUEADO') {
      return res.status(403).json({ ok: false, error: 'Tu cuenta se encuentra bloqueada o inactiva.' });
    }

    if (usuario.bloqueado_hasta && new Date(usuario.bloqueado_hasta) > new Date()) {
      return res.status(423).json({
        ok: false,
        error: 'Cuenta bloqueada temporalmente por intentos fallidos. Intenta en unos minutos.',
      });
    }

    const passValido = await authService.verifyPassword(password, usuario.password_hash);
    if (!passValido) {
      const nuevosIntentos = (usuario.intentos_fallidos || 0) + 1;
      const bloquear = nuevosIntentos >= MAX_LOGIN_ATTEMPTS;

      await pool.query(
        `UPDATE usuarios
         SET intentos_fallidos = ?,
             bloqueado_hasta = ${bloquear ? `DATE_ADD(NOW(), INTERVAL ${LOCK_MINUTES} MINUTE)` : 'NULL'}
         WHERE usuario_id = ?`,
        [nuevosIntentos, usuario.usuario_id]
      );

      return res.status(401).json({
        ok: false,
        error: bloquear
          ? `Demasiados intentos fallidos. Cuenta bloqueada por ${LOCK_MINUTES} minutos.`
          : 'Documento o contraseña incorrectos.',
      });
    }

    const ip = authService.getClientIp(req);

    // Si requiere MFA OTP, generamos el código y enviamos un token temporal de desafío
    if (usuario.requiere_mfa_otp) {
   const codigoOtp = await authService.generarOtp(usuario.usuario_id, 'LOGIN_OTP', ip, 'EMAIL');

   let envio = { enviado: false };
   try {
     envio = await mailService.enviarCodigoOtp({
       toEmail: usuario.email,
       toName: usuario.nombre_mostrar,
       codigo: codigoOtp,
       proposito: 'LOGIN_OTP',
     });
   } catch (mailErr) {
     console.error('❌ Error enviando correo con Brevo:', mailErr.message);
   }

   if (process.env.NODE_ENV !== 'production') {
     console.log(`🔐 [DEV OTP] ${usuario.tipo_documento}-${usuario.numero_documento} (${usuario.email}): ${codigoOtp}`);
   }

   const otpToken = jwt.sign(
     { uid: usuario.usuario_id, remember: Boolean(remember), step: 'LOGIN_OTP' },
     process.env.JWT_SECRET,
     { expiresIn: '10m' }
   );

   return res.json({
     ok: true,
     requiere_otp: true,
     otp_token: otpToken,
     mensaje: envio.enviado
       ? 'Te enviamos un código de 6 dígitos a tu correo registrado.'
       : 'Código OTP generado. Revisa la consola en modo desarrollo.',
   });
 }

    // Acceso directo si MFA está desactivado
    const sesion = await authService.crearSesion(usuario, ip, req.headers['user-agent'], Boolean(remember));
    res.cookie('cg_access', sesion.accessToken, { ...COOKIE_BASE, maxAge: 2 * 60 * 60 * 1000 });
    res.cookie('cg_refresh', sesion.refreshToken, {
      ...COOKIE_BASE,
      maxAge: sesion.diasRefresh * 24 * 60 * 60 * 1000,
    });

    return res.json({
      ok: true,
      requiere_otp: false,
      usuario: {
        nombre: usuario.nombre_mostrar,
        tipo_usuario: usuario.tipo_usuario,
      },
      redirect: usuario.tipo_usuario.startsWith('CLIENTE_') ? '/' : '/admin/',
    });
  } catch (error) {
    console.error('Error en login:', error);
    return res.status(500).json({ ok: false, error: 'Error interno al iniciar sesión.' });
  }
}

/**
 * POST /api/auth/verify-otp
 * Paso 2: Valida el OTP de 6 dígitos y registra la sesión en sesiones_usuarios.
 */
async function verificarOtp(req, res) {
  try {
    const { otp_token, codigo } = req.body;
    if (!otp_token || !codigo) {
      return res.status(400).json({ ok: false, error: 'Falta el código OTP o la sesión de verificación.' });
    }

    let decoded;
    try {
      decoded = jwt.verify(otp_token, process.env.JWT_SECRET);
      if (decoded.step !== 'LOGIN_OTP') throw new Error('Paso inválido');
    } catch {
      return res.status(401).json({ ok: false, error: 'La verificación expiró. Inicia sesión nuevamente.' });
    }

    const resultado = await authService.validarOtp(decoded.uid, 'LOGIN_OTP', String(codigo).trim());
    if (!resultado.ok) {
      return res.status(401).json({ ok: false, error: resultado.motivo });
    }

    const [rows] = await pool.query(
      `SELECT usuario_id, actor_id, tipo_usuario, nombre_mostrar, email
       FROM usuarios WHERE usuario_id = ? LIMIT 1`,
      [decoded.uid]
    );
    if (rows.length === 0) {
      return res.status(404).json({ ok: false, error: 'Usuario no encontrado.' });
    }

    const usuario = rows[0];
    const ip = authService.getClientIp(req);
    const sesion = await authService.crearSesion(usuario, ip, req.headers['user-agent'], decoded.remember);

    res.cookie('cg_access', sesion.accessToken, { ...COOKIE_BASE, maxAge: 2 * 60 * 60 * 1000 });
    res.cookie('cg_refresh', sesion.refreshToken, {
      ...COOKIE_BASE,
      maxAge: sesion.diasRefresh * 24 * 60 * 60 * 1000,
    });

    return res.json({
      ok: true,
      mensaje: 'Sesión iniciada correctamente.',
      usuario: {
        nombre: usuario.nombre_mostrar,
        tipo_usuario: usuario.tipo_usuario,
      },
      redirect: usuario.tipo_usuario.startsWith('CLIENTE_') ? '/' : '/admin/',
    });
  } catch (error) {
    console.error('Error en verificarOtp:', error);
    return res.status(500).json({ ok: false, error: 'Error interno al verificar OTP.' });
  }
}

/**
 * POST /api/auth/resend-otp
 */
/**
 * POST /api/auth/resend-otp
 */
async function reenviarOtp(req, res) {
  try {
    const { otp_token } = req.body || {};
    if (!otp_token) {
      return res.status(400).json({ ok: false, error: 'Sesión de verificación no encontrada.' });
    }

    let decoded;
    try {
      decoded = jwt.verify(otp_token, process.env.JWT_SECRET);
    } catch {
      return res.status(401).json({ ok: false, error: 'La verificación expiró. Vuelve a ingresar.' });
    }

    // Bloque nuevo: busca el correo del usuario y reenvía el OTP vía Brevo
    const [rows] = await pool.query(
      `SELECT email, nombre_mostrar FROM usuarios WHERE usuario_id = ? LIMIT 1`,
      [decoded.uid]
    );
    if (rows.length === 0) {
      return res.status(404).json({ ok: false, error: 'Usuario no encontrado.' });
    }

    const ip = authService.getClientIp(req);
    const codigoOtp = await authService.generarOtp(decoded.uid, 'LOGIN_OTP', ip, 'EMAIL');

    await mailService.enviarCodigoOtp({
      toEmail: rows[0].email,
      toName: rows[0].nombre_mostrar,
      codigo: codigoOtp,
      proposito: 'LOGIN_OTP',
    });

    if (process.env.NODE_ENV !== 'production') {
      console.log(`🔐 [DEV OTP REENVIADO] Usuario ID ${decoded.uid}: ${codigoOtp}`);
    }

    return res.json({ ok: true, mensaje: 'Nuevo código OTP enviado a tu correo.' });
  } catch (error) {
    console.error('Error en reenviarOtp:', error);
    return res.status(500).json({ ok: false, error: 'No se pudo reenviar el código.' });
  }
}

/**
 * POST /api/auth/logout
 */
async function logout(req, res) {
  try {
    if (req.user?.sesion_id) {
      await authService.revocarSesion(req.user.sesion_id);
    }
    res.clearCookie('cg_access', COOKIE_BASE);
    res.clearCookie('cg_refresh', COOKIE_BASE);
    return res.json({ ok: true, mensaje: 'Sesión cerrada correctamente.' });
  } catch (error) {
    console.error('Error en logout:', error);
    return res.status(500).json({ ok: false, error: 'Error al cerrar sesión.' });
  }
}

/**
 * GET /api/auth/me
 */
function me(req, res) {
  if (!req.user) {
    return res.json({ ok: true, autenticado: false, usuario: null });
  }
  return res.json({ ok: true, autenticado: true, usuario: req.user });
}
/**
 * POST /api/auth/forgot-password
 * Paso 1: Busca el usuario (por email o documento), genera OTP y lo envía vía Brevo.
 */
async function solicitarRecuperacion(req, res) {
  try {
    const { email, tipo_documento, numero_documento } = req.body || {};
    const emailLimpio = String(email || '').trim().toLowerCase();
    const docLimpio = String(numero_documento || '').trim();

    if (!emailLimpio && (!tipo_documento || !docLimpio)) {
      return res.status(400).json({ ok: false, error: 'Ingresa tu correo o documento registrado.' });
    }

    const [rows] = emailLimpio
      ? await pool.query(
          `SELECT usuario_id, email, nombre_mostrar, estado_cuenta
           FROM usuarios
           WHERE LOWER(email) = ?
           LIMIT 1`,
          [emailLimpio]
        )
      : await pool.query(
          `SELECT usuario_id, email, nombre_mostrar, estado_cuenta
           FROM usuarios
           WHERE tipo_documento = ? AND numero_documento = ?
           LIMIT 1`,
          [String(tipo_documento).trim().toUpperCase(), docLimpio]
        );

    if (rows.length === 0) {
      return res.status(404).json({ ok: false, error: 'No encontramos una cuenta con esos datos.' });
    }

    const usuario = rows[0];
    if (usuario.estado_cuenta === 'INACTIVO' || usuario.estado_cuenta === 'BLOQUEADO') {
      return res.status(403).json({ ok: false, error: 'Tu cuenta se encuentra bloqueada o inactiva.' });
    }

    const ip = authService.getClientIp(req);
    const codigoOtp = await authService.generarOtp(usuario.usuario_id, 'RECUPERACION_PASSWORD', ip, 'EMAIL');

    let envio = { enviado: false };
    try {
      envio = await mailService.enviarCodigoOtp({
        toEmail: usuario.email,
        toName: usuario.nombre_mostrar,
        codigo: codigoOtp,
        proposito: 'RECUPERACION_PASSWORD',
      });
    } catch (mailErr) {
      console.error('❌ Error enviando correo de recuperación con Brevo:', mailErr.message);
    }

    if (process.env.NODE_ENV !== 'production') {
      console.log(`🔐 [DEV OTP RECUPERACION] (${usuario.email}): ${codigoOtp}`);
    }

    const recoveryToken = jwt.sign(
      { uid: usuario.usuario_id, step: 'RECUPERACION_PASSWORD' },
      process.env.JWT_SECRET,
      { expiresIn: '10m' }
    );

    return res.json({
      ok: true,
      recovery_token: recoveryToken,
      mensaje: envio.enviado
        ? 'Te enviamos un código de 6 dígitos a tu correo registrado.'
        : 'Código generado. Revisa la consola en modo desarrollo.',
    });
  } catch (error) {
    console.error('Error en solicitarRecuperacion:', error);
    return res.status(500).json({ ok: false, error: 'No se pudo procesar la recuperación de contraseña.' });
  }
}

/**
 * POST /api/auth/reset-password
 * Paso 2: Valida el OTP de recuperación y actualiza la contraseña.
 */
async function restablecerPassword(req, res) {
  try {
    const { recovery_token, email, codigo, nueva_password, password } = req.body || {};
    const passFinal = String(nueva_password || password || '');

    if (!codigo || passFinal.length < 8) {
      return res.status(400).json({
        ok: false,
        error: 'Ingresa el código OTP y una nueva contraseña de al menos 8 caracteres.',
      });
    }

    let usuarioId = null;
    if (recovery_token) {
      try {
        const decoded = jwt.verify(recovery_token, process.env.JWT_SECRET);
        if (decoded.step !== 'RECUPERACION_PASSWORD') throw new Error('Paso inválido');
        usuarioId = decoded.uid;
      } catch {
        return res.status(401).json({ ok: false, error: 'La solicitud expiró. Pide un nuevo código.' });
      }
    } else if (email) {
      const [rows] = await pool.query(
        `SELECT usuario_id FROM usuarios WHERE LOWER(email) = ? LIMIT 1`,
        [String(email).trim().toLowerCase()]
      );
      usuarioId = rows[0]?.usuario_id || null;
    }

    if (!usuarioId) {
      return res.status(400).json({ ok: false, error: 'Falta el identificador de recuperación.' });
    }

    const validacion = await authService.validarOtp(usuarioId, 'RECUPERACION_PASSWORD', String(codigo).trim());
    if (!validacion.ok) {
      return res.status(401).json({ ok: false, error: validacion.motivo });
    }

    const nuevoHash = await authService.hashPassword(passFinal);

    await pool.query(
      `UPDATE usuarios
       SET password_hash = ?, intentos_fallidos = 0, bloqueado_hasta = NULL
       WHERE usuario_id = ?`,
      [nuevoHash, usuarioId]
    );

    await pool.query(
      `UPDATE sesiones_usuarios SET revocada = 1 WHERE usuario_id = ? AND revocada = 0`,
      [usuarioId]
    );

    return res.json({ ok: true, mensaje: 'Contraseña actualizada correctamente. Ya puedes iniciar sesión.' });
  } catch (error) {
    console.error('Error en restablecerPassword:', error);
    return res.status(500).json({ ok: false, error: 'Error interno al restablecer la contraseña.' });
  }
}

module.exports = {
  renderRegistro,
  validarRegistro,
  login,
  verificarOtp,
  reenviarOtp,
  logout,
  me,
  solicitarRecuperacion,
  restablecerPassword,
};
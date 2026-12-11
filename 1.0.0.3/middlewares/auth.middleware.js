const jwt = require('jsonwebtoken');
const { pool } = require('../config/db');

async function cargarUsuarioSesion(req, res, next) {
  req.user = null;
  res.locals.user = null;

  const token = req.cookies?.cg_access;
  if (!token) return next();

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const [rows] = await pool.query(
      `SELECT s.sesion_id, u.usuario_id, u.actor_id, u.tipo_usuario, u.nombre_mostrar, u.email
       FROM sesiones_usuarios s
       INNER JOIN usuarios u ON u.usuario_id = s.usuario_id
       WHERE s.sesion_id = ? AND s.revocada = 0 AND s.expira_en > NOW() AND u.estado_cuenta = 'ACTIVO'
       LIMIT 1`,
      [decoded.sid]
    );

    if (rows.length > 0) {
      req.user = rows[0];
      res.locals.user = rows[0];
    } else if (process.env.NODE_ENV !== 'production') {
      console.warn('⚠️ [AUTH] Token válido pero sin sesión activa en BD. sid:', decoded.sid);
    }
  } catch (err) {
    if (process.env.NODE_ENV !== 'production') {
      console.warn('⚠️ [AUTH] Error verificando cookie cg_access:', err.message);
    }
  }

  next();
}

function requireAuth(req, res, next) {
  if (!req.user) {
    if (req.originalUrl.startsWith('/api/')) {
      return res.status(401).json({ ok: false, error: 'Sesión requerida o expirada.' });
    }
    return res.redirect('/login');
  }
  next();
}

function requireRole(...rolesPermitidos) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ ok: false, error: 'No autenticado.' });
    }
    if (!rolesPermitidos.includes(req.user.tipo_usuario)) {
      return res.status(403).json({ ok: false, error: 'No tienes permisos para esta acción.' });
    }
    next();
  };
}

module.exports = { cargarUsuarioSesion, requireAuth, requireRole };
const crypto = require('crypto');
const { pool } = require('../../config/db');

let bcrypt;
try {
  bcrypt = require('bcryptjs');
} catch {
  bcrypt = require('bcrypt');
}

const AUDITORIA_NAV = Object.freeze([
  { slug: 'hub', label: '← Hub CRUDs', href: '/cruds' },
  { slug: 'documentos-legales', label: 'Documentos Legales', href: '/cruds/documentos-legales' },
  { slug: 'firmas-usuarios', label: 'Firmas de Usuarios', href: '/cruds/firmas-usuarios' },
  { slug: 'sesiones', label: 'Sesiones de Usuario', href: '/cruds/sesiones' },
  { slug: 'tokens-otp', label: 'Tokens OTP', href: '/cruds/tokens-otp' },
  { slug: 'historial-passwords', label: 'Historial Passwords', href: '/cruds/historial-passwords' },
]);

const buildNav = (activoSlug) =>
  AUDITORIA_NAV.map((item) => ({ ...item, activo: item.slug === activoSlug }));

const pad2 = (n) => String(n).padStart(2, '0');

const toDateTimeLocal = (val) => {
  if (!val) return '';
  if (val instanceof Date) {
    return `${val.getFullYear()}-${pad2(val.getMonth() + 1)}-${pad2(val.getDate())}T${pad2(val.getHours())}:${pad2(val.getMinutes())}`;
  }
  const s = String(val).trim().replace(' ', 'T');
  return s.length >= 16 ? s.slice(0, 16) : s;
};

const toReadableDateTime = (val) => {
  const iso = toDateTimeLocal(val);
  return iso ? iso.replace('T', ' ') : '-';
};

const toSqlDateTime = (val) => {
  const s = String(val || '').trim();
  if (!s) return null;
  const norm = s.replace('T', ' ');
  return norm.length === 16 ? `${norm}:00` : norm.slice(0, 19);
};

const shortHash = (hash) => {
  const h = String(hash || '');
  return h.length > 16 ? `${h.slice(0, 10)}...${h.slice(-6)}` : h;
};

const ensureSha256 = (val, seedFallback = '') => {
  const clean = String(val || '').trim();
  if (/^[a-fA-F0-9]{64}$/.test(clean)) return clean.toLowerCase();
  const base = clean || `${seedFallback}|${crypto.randomUUID()}|${Date.now()}`;
  return crypto.createHash('sha256').update(base).digest('hex');
};

const detectDevice = (ua = '') => {
  const s = String(ua || '');
  if (!s) return 'Desconocido';
  if (/iPhone|iPad|iOS/i.test(s)) return 'Safari iOS';
  if (/Android/i.test(s)) return 'Chrome Android';
  if (/Edg\//i.test(s)) return 'Edge';
  if (/Firefox/i.test(s)) return 'Firefox';
  if (/Chrome/i.test(s)) return 'Chrome';
  if (/Safari/i.test(s)) return 'Safari';
  return s.slice(0, 28);
};

/* ============================================================================
   1. DOCUMENTOS LEGALES (documentos_legales)
   ============================================================================ */
async function queryDocumentosLegales() {
  const [rows] = await pool.query(
    `SELECT * FROM documentos_legales ORDER BY documento_id DESC`
  );
  return rows.map((r) => ({
    ...r,
    es_obligatorio: Boolean(r.obligatorio_registro),
    es_vigente: Boolean(r.vigente),
    hash_corto: shortHash(r.hash_contenido_sha256),
    publicado_local: toDateTimeLocal(r.publicado_en),
    publicado_fmt: toReadableDateTime(r.publicado_en),
  }));
}

async function renderDocumentosLegales(req, res) {
  try {
    const documentos = await queryDocumentosLegales();
    return res.render('cruds/documentos-legales', {
      title: 'Documentos Legales | ConstruGuía',
      navItems: buildNav('documentos-legales'),
      documentos,
    });
  } catch (err) {
    console.error('Error renderDocumentosLegales:', err);
    return res.status(500).send('Error cargando Documentos Legales.');
  }
}

async function listarDocumentosLegales(req, res) {
  try {
    return res.json({ ok: true, registros: await queryDocumentosLegales() });
  } catch (err) {
    console.error('Error listarDocumentosLegales:', err);
    return res.status(500).json({ ok: false, error: 'Error consultando documentos legales.' });
  }
}

function validarDocumentoLegal(b) {
  const tipo_documento = String(b.tipo_documento || '').toUpperCase();
  const version = String(b.version || '').trim();
  const titulo = String(b.titulo || '').trim();
  const url_documento = String(b.url_documento || '').trim();
  const publicado_en = toSqlDateTime(b.publicado_en);

  const tiposValidos = ['POLITICA_PRIVACIDAD', 'ACUERDO_CONFIDENCIALIDAD', 'TERMINOS_CONDICIONES'];
  if (!tiposValidos.includes(tipo_documento)) return { error: 'Tipo de documento legal inválido.' };
  if (!version || version.length > 20) return { error: 'La versión es obligatoria (máx. 20 caracteres).' };
  if (!titulo || titulo.length > 150) return { error: 'El título es obligatorio (máx. 150 caracteres).' };
  if (!url_documento || url_documento.length > 500) return { error: 'La URL del documento es obligatoria.' };
  if (!publicado_en) return { error: 'La fecha de publicación es obligatoria.' };

  return {
    tipo_documento,
    version,
    titulo,
    url_documento,
    hash_contenido_sha256: ensureSha256(b.hash_contenido_sha256, `${tipo_documento}|${version}|${url_documento}`),
    obligatorio_registro: b.obligatorio_registro ? 1 : 0,
    vigente: b.vigente ? 1 : 0,
    publicado_en,
  };
}

async function crearDocumentoLegal(req, res) {
  const d = validarDocumentoLegal(req.body || {});
  if (d.error) return res.status(400).json({ ok: false, error: d.error });

  try {
    const [result] = await pool.query(
      `INSERT INTO documentos_legales
        (tipo_documento, version, titulo, url_documento, hash_contenido_sha256,
         obligatorio_registro, vigente, publicado_en)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        d.tipo_documento, d.version, d.titulo, d.url_documento,
        d.hash_contenido_sha256, d.obligatorio_registro, d.vigente, d.publicado_en,
      ]
    );
    return res.status(201).json({ ok: true, id: result.insertId, mensaje: 'Documento legal registrado correctamente.' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ ok: false, error: 'Ya existe un documento con ese tipo y esa misma versión.' });
    }
    console.error('Error crearDocumentoLegal:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo registrar el documento legal.' });
  }
}

async function actualizarDocumentoLegal(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ ok: false, error: 'ID inválido.' });

  const d = validarDocumentoLegal(req.body || {});
  if (d.error) return res.status(400).json({ ok: false, error: d.error });

  try {
    const [result] = await pool.query(
      `UPDATE documentos_legales
       SET tipo_documento = ?, version = ?, titulo = ?, url_documento = ?,
           hash_contenido_sha256 = ?, obligatorio_registro = ?, vigente = ?, publicado_en = ?
       WHERE documento_id = ?`,
      [
        d.tipo_documento, d.version, d.titulo, d.url_documento,
        d.hash_contenido_sha256, d.obligatorio_registro, d.vigente, d.publicado_en, id,
      ]
    );
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Documento no encontrado.' });
    return res.json({ ok: true, mensaje: 'Documento legal actualizado correctamente.' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ ok: false, error: 'Ya existe otro documento con ese tipo y versión.' });
    }
    console.error('Error actualizarDocumentoLegal:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo actualizar el documento.' });
  }
}

async function cambiarVigenciaDocumento(req, res) {
  const id = Number(req.params.id);
  const vigente = req.body?.vigente ? 1 : 0;
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ ok: false, error: 'ID inválido.' });

  try {
    const [result] = await pool.query(
      `UPDATE documentos_legales SET vigente = ? WHERE documento_id = ?`,
      [vigente, id]
    );
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Documento no encontrado.' });
    return res.json({ ok: true, mensaje: `Documento marcado como ${vigente ? 'VIGENTE' : 'HISTÓRICO'}.` });
  } catch (err) {
    console.error('Error cambiarVigenciaDocumento:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo actualizar la vigencia.' });
  }
}

async function eliminarDocumentoLegal(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ ok: false, error: 'ID inválido.' });

  try {
    const [result] = await pool.query('DELETE FROM documentos_legales WHERE documento_id = ?', [id]);
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Documento no encontrado.' });
    return res.json({ ok: true, mensaje: 'Documento eliminado.' });
  } catch (err) {
    if (err.code === 'ER_ROW_IS_REFERENCED_2') {
      return res.status(409).json({
        ok: false,
        error: 'Este documento ya fue firmado por usuarios. Cámbialo a HISTÓRICO en lugar de eliminarlo.',
      });
    }
    console.error('Error eliminarDocumentoLegal:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo eliminar el documento.' });
  }
}

/* ============================================================================
   2. FIRMAS DE DOCUMENTOS DE USUARIOS (firmas_documentos_usuarios)
   ============================================================================ */
async function queryFirmas() {
  const [rows] = await pool.query(
    `SELECT f.*,
            u.nombre_mostrar AS usuario_nombre,
            u.email AS usuario_email,
            d.tipo_documento,
            d.version AS doc_version,
            d.titulo AS doc_titulo
     FROM firmas_documentos_usuarios f
     INNER JOIN usuarios u ON u.usuario_id = f.usuario_id
     INNER JOIN documentos_legales d ON d.documento_id = f.documento_id
     ORDER BY f.firma_id DESC`
  );
  return rows.map((r) => ({
    ...r,
    es_firmado: Boolean(r.firmado_digitalmente),
    hash_corto: shortHash(r.firma_hash_evidencia),
    firmado_local: toDateTimeLocal(r.firmado_en),
    firmado_fmt: toReadableDateTime(r.firmado_en),
  }));
}

async function renderFirmas(req, res) {
  try {
    const [firmas, [usuarios], documentos] = await Promise.all([
      queryFirmas(),
      pool.query(`SELECT usuario_id, nombre_mostrar, email FROM usuarios ORDER BY usuario_id DESC`),
      queryDocumentosLegales(),
    ]);
    return res.render('cruds/firmas-usuarios', {
      title: 'Firmas de Usuarios | ConstruGuía',
      navItems: buildNav('firmas-usuarios'),
      firmas,
      usuarios,
      documentos,
    });
  } catch (err) {
    console.error('Error renderFirmas:', err);
    return res.status(500).send('Error cargando Firmas de Usuarios.');
  }
}

async function listarFirmas(req, res) {
  try {
    return res.json({ ok: true, registros: await queryFirmas() });
  } catch (err) {
    console.error('Error listarFirmas:', err);
    return res.status(500).json({ ok: false, error: 'Error consultando firmas.' });
  }
}

function validarFirma(b, reqIp) {
  const usuario_id = Number(b.usuario_id);
  const documento_id = Number(b.documento_id);
  const ip_firma = String(b.ip_firma || reqIp || '127.0.0.1').trim().slice(0, 45);
  const user_agent_firma = String(b.user_agent_firma || '').trim().slice(0, 255) || null;
  const firmado_digitalmente = Number(b.firmado_digitalmente) === 0 ? 0 : 1;
  const firmado_en = toSqlDateTime(b.firmado_en);

  if (!Number.isInteger(usuario_id) || usuario_id <= 0) return { error: 'Debes seleccionar un usuario.' };
  if (!Number.isInteger(documento_id) || documento_id <= 0) return { error: 'Debes seleccionar un documento legal.' };
  if (!ip_firma) return { error: 'La dirección IP de firma es obligatoria.' };

  return {
    usuario_id,
    documento_id,
    firmado_digitalmente,
    firma_hash_evidencia: ensureSha256(b.firma_hash_evidencia, `${usuario_id}|${documento_id}|${ip_firma}`),
    ip_firma,
    user_agent_firma,
    firmado_en,
  };
}

async function crearFirma(req, res) {
  const d = validarFirma(req.body || {}, req.ip);
  if (d.error) return res.status(400).json({ ok: false, error: d.error });

  try {
    const cols = ['usuario_id', 'documento_id', 'firmado_digitalmente', 'firma_hash_evidencia', 'ip_firma', 'user_agent_firma'];
    const vals = [d.usuario_id, d.documento_id, d.firmado_digitalmente, d.firma_hash_evidencia, d.ip_firma, d.user_agent_firma];
    if (d.firmado_en) {
      cols.push('firmado_en');
      vals.push(d.firmado_en);
    }

    const [result] = await pool.query(
      `INSERT INTO firmas_documentos_usuarios (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`,
      vals
    );
    return res.status(201).json({ ok: true, id: result.insertId, mensaje: 'Firma legal registrada correctamente.' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ ok: false, error: 'Este usuario ya tiene registrada una firma para ese documento.' });
    }
    console.error('Error crearFirma:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo registrar la firma.' });
  }
}

async function actualizarFirma(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ ok: false, error: 'ID inválido.' });

  const d = validarFirma(req.body || {}, req.ip);
  if (d.error) return res.status(400).json({ ok: false, error: d.error });

  try {
    const sets = [
      'usuario_id = ?',
      'documento_id = ?',
      'firmado_digitalmente = ?',
      'firma_hash_evidencia = ?',
      'ip_firma = ?',
      'user_agent_firma = ?',
    ];
    const vals = [d.usuario_id, d.documento_id, d.firmado_digitalmente, d.firma_hash_evidencia, d.ip_firma, d.user_agent_firma];
    if (d.firmado_en) {
      sets.push('firmado_en = ?');
      vals.push(d.firmado_en);
    }
    vals.push(id);

    const [result] = await pool.query(
      `UPDATE firmas_documentos_usuarios SET ${sets.join(', ')} WHERE firma_id = ?`,
      vals
    );
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Firma no encontrada.' });
    return res.json({ ok: true, mensaje: 'Firma legal actualizada correctamente.' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ ok: false, error: 'Ya existe otro registro de firma para ese usuario y documento.' });
    }
    console.error('Error actualizarFirma:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo actualizar la firma.' });
  }
}

async function cambiarEstadoFirma(req, res) {
  const id = Number(req.params.id);
  const firmado = Number(req.body?.firmado_digitalmente) === 0 ? 0 : 1;
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ ok: false, error: 'ID inválido.' });

  try {
    const [result] = await pool.query(
      `UPDATE firmas_documentos_usuarios SET firmado_digitalmente = ? WHERE firma_id = ?`,
      [firmado, id]
    );
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Firma no encontrada.' });
    return res.json({ ok: true, mensaje: `Firma marcada como ${firmado ? 'FIRMADO' : 'NO FIRMADO'}.` });
  } catch (err) {
    console.error('Error cambiarEstadoFirma:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo cambiar el estado de la firma.' });
  }
}

async function eliminarFirma(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ ok: false, error: 'ID inválido.' });

  try {
    const [result] = await pool.query('DELETE FROM firmas_documentos_usuarios WHERE firma_id = ?', [id]);
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Firma no encontrada.' });
    return res.json({ ok: true, mensaje: 'Firma eliminada.' });
  } catch (err) {
    console.error('Error eliminarFirma:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo eliminar la firma.' });
  }
}

/* ============================================================================
   3. SESIONES DE USUARIOS (sesiones_usuarios)
   ============================================================================ */
async function querySesiones() {
  const [rows] = await pool.query(
    `SELECT s.*, u.nombre_mostrar AS usuario_nombre, u.email AS usuario_email
     FROM sesiones_usuarios s
     INNER JOIN usuarios u ON u.usuario_id = s.usuario_id
     ORDER BY s.creado_en DESC`
  );
  const now = Date.now();
  return rows.map((r) => {
    const expMs = r.expira_en ? new Date(r.expira_en).getTime() : 0;
    let estado = 'ACTIVA';
    if (r.revocada) estado = 'REVOCADA';
    else if (expMs && expMs < now) estado = 'EXPIRADA';

    return {
      ...r,
      short_id: String(r.sesion_id || '').slice(-6),
      dispositivo: detectDevice(r.user_agent),
      expira_local: toDateTimeLocal(r.expira_en),
      expira_fmt: toReadableDateTime(r.expira_en),
      estado,
      estado_slug: estado.toLowerCase(),
      es_activa: estado === 'ACTIVA',
    };
  });
}

async function renderSesiones(req, res) {
  try {
    const [sesiones, [usuarios]] = await Promise.all([
      querySesiones(),
      pool.query(`SELECT usuario_id, nombre_mostrar, email FROM usuarios ORDER BY usuario_id DESC`),
    ]);
    return res.render('cruds/sesiones', {
      title: 'Sesiones de Usuarios | ConstruGuía',
      navItems: buildNav('sesiones'),
      sesiones,
      usuarios,
    });
  } catch (err) {
    console.error('Error renderSesiones:', err);
    return res.status(500).send('Error cargando Sesiones.');
  }
}

async function listarSesiones(req, res) {
  try {
    return res.json({ ok: true, registros: await querySesiones() });
  } catch (err) {
    console.error('Error listarSesiones:', err);
    return res.status(500).json({ ok: false, error: 'Error consultando sesiones.' });
  }
}

async function crearSesion(req, res) {
  const b = req.body || {};
  const sesion_id = String(b.sesion_id || '').trim() || crypto.randomUUID();
  const usuario_id = Number(b.usuario_id);
  const ip_conexion = String(b.ip_conexion || req.ip || '127.0.0.1').trim().slice(0, 45);
  const user_agent = String(b.user_agent || '').trim().slice(0, 255) || null;
  const expira_en = toSqlDateTime(b.expira_en);
  const revocada = Number(b.revocada) === 1 ? 1 : 0;

  if (sesion_id.length !== 36) return res.status(400).json({ ok: false, error: 'El identificador de sesión debe ser un UUID de 36 caracteres.' });
  if (!Number.isInteger(usuario_id) || usuario_id <= 0) return res.status(400).json({ ok: false, error: 'Debes seleccionar un usuario.' });
  if (!expira_en) return res.status(400).json({ ok: false, error: 'La fecha de expiración es obligatoria.' });

  const refresh_token_hash = ensureSha256(b.refresh_token_hash, `${sesion_id}|${usuario_id}`);

  try {
    await pool.query(
      `INSERT INTO sesiones_usuarios
        (sesion_id, usuario_id, refresh_token_hash, user_agent, ip_conexion, expira_en, revocada)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [sesion_id, usuario_id, refresh_token_hash, user_agent, ip_conexion, expira_en, revocada]
    );
    return res.status(201).json({ ok: true, id: sesion_id, mensaje: 'Sesión registrada correctamente.' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ ok: false, error: 'Ya existe una sesión con ese identificador.' });
    console.error('Error crearSesion:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo crear la sesión.' });
  }
}

async function actualizarSesion(req, res) {
  const sesionId = String(req.params.id || '').trim();
  const b = req.body || {};
  const usuario_id = Number(b.usuario_id);
  const ip_conexion = String(b.ip_conexion || '').trim().slice(0, 45);
  const user_agent = String(b.user_agent || '').trim().slice(0, 255) || null;
  const expira_en = toSqlDateTime(b.expira_en);
  const revocada = Number(b.revocada) === 1 ? 1 : 0;

  if (sesionId.length !== 36) return res.status(400).json({ ok: false, error: 'Identificador de sesión inválido.' });
  if (!Number.isInteger(usuario_id) || !ip_conexion || !expira_en) {
    return res.status(400).json({ ok: false, error: 'Completa usuario, IP y fecha de expiración.' });
  }

  const refresh_token_hash = ensureSha256(b.refresh_token_hash, `${sesionId}|${usuario_id}`);

  try {
    const [result] = await pool.query(
      `UPDATE sesiones_usuarios
       SET usuario_id = ?, refresh_token_hash = ?, user_agent = ?, ip_conexion = ?, expira_en = ?, revocada = ?
       WHERE sesion_id = ?`,
      [usuario_id, refresh_token_hash, user_agent, ip_conexion, expira_en, revocada, sesionId]
    );
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Sesión no encontrada.' });
    return res.json({ ok: true, mensaje: 'Sesión actualizada correctamente.' });
  } catch (err) {
    console.error('Error actualizarSesion:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo actualizar la sesión.' });
  }
}

async function cambiarEstadoSesion(req, res) {
  const sesionId = String(req.params.id || '').trim();
  const revocada = Number(req.body?.revocada) === 1 ? 1 : 0;

  try {
    const [result] = await pool.query(
      `UPDATE sesiones_usuarios SET revocada = ? WHERE sesion_id = ?`,
      [revocada, sesionId]
    );
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Sesión no encontrada.' });
    return res.json({ ok: true, mensaje: revocada ? 'Sesión revocada.' : 'Sesión reactivada.' });
  } catch (err) {
    console.error('Error cambiarEstadoSesion:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo cambiar el estado de la sesión.' });
  }
}

async function eliminarSesion(req, res) {
  const sesionId = String(req.params.id || '').trim();
  try {
    const [result] = await pool.query('DELETE FROM sesiones_usuarios WHERE sesion_id = ?', [sesionId]);
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Sesión no encontrada.' });
    return res.json({ ok: true, mensaje: 'Sesión eliminada.' });
  } catch (err) {
    console.error('Error eliminarSesion:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo eliminar la sesión.' });
  }
}

/* ============================================================================
   4. TOKENS OTP (autenticacion_tokens_otp)
   ============================================================================ */
async function queryTokensOtp() {
  const [rows] = await pool.query(
    `SELECT t.*, u.nombre_mostrar AS usuario_nombre, u.email AS usuario_email
     FROM autenticacion_tokens_otp t
     INNER JOIN usuarios u ON u.usuario_id = t.usuario_id
     ORDER BY t.token_id DESC`
  );
  const now = Date.now();
  return rows.map((r) => {
    const expMs = r.expira_en ? new Date(r.expira_en).getTime() : 0;
    let estado = 'VIGENTE';
    if (r.consumido_en) estado = 'CONSUMIDO';
    else if (expMs && expMs < now) estado = 'EXPIRADO';

    return {
      ...r,
      hash_corto: shortHash(r.codigo_otp_hash),
      expira_local: toDateTimeLocal(r.expira_en),
      consumido_local: toDateTimeLocal(r.consumido_en),
      expira_fmt: toReadableDateTime(r.expira_en),
      estado,
      estado_slug: estado.toLowerCase(),
      es_vigente: estado === 'VIGENTE',
    };
  });
}

async function renderTokensOtp(req, res) {
  try {
    const [tokens, [usuarios]] = await Promise.all([
      queryTokensOtp(),
      pool.query(`SELECT usuario_id, nombre_mostrar, email FROM usuarios ORDER BY usuario_id DESC`),
    ]);
    return res.render('cruds/tokens-otp', {
      title: 'Tokens OTP | ConstruGuía',
      navItems: buildNav('tokens-otp'),
      tokens,
      usuarios,
    });
  } catch (err) {
    console.error('Error renderTokensOtp:', err);
    return res.status(500).send('Error cargando Tokens OTP.');
  }
}

async function listarTokensOtp(req, res) {
  try {
    return res.json({ ok: true, registros: await queryTokensOtp() });
  } catch (err) {
    console.error('Error listarTokensOtp:', err);
    return res.status(500).json({ ok: false, error: 'Error consultando tokens OTP.' });
  }
}

function validarTokenOtp(b, reqIp) {
  const usuario_id = Number(b.usuario_id);
  const proposito = String(b.proposito || '').toUpperCase();
  const canal_envio = String(b.canal_envio || 'EMAIL').toUpperCase();
  const intentos_validacion = Math.min(255, Math.max(0, parseInt(b.intentos_validacion, 10) || 0));
  const expira_en = toSqlDateTime(b.expira_en);
  const consumido_en = toSqlDateTime(b.consumido_en);
  const ip_solicitud = String(b.ip_solicitud || reqIp || '127.0.0.1').trim().slice(0, 45);

  const propositosValidos = ['LOGIN_OTP', 'VERIFICACION_EMAIL', 'RECUPERACION_PASSWORD', 'RECUPERACION_USUARIO'];
  if (!Number.isInteger(usuario_id) || usuario_id <= 0) return { error: 'Debes seleccionar un usuario.' };
  if (!propositosValidos.includes(proposito)) return { error: 'Propósito de token inválido.' };
  if (!['EMAIL', 'SMS'].includes(canal_envio)) return { error: 'El canal de envío debe ser EMAIL o SMS.' };
  if (!expira_en) return { error: 'La fecha de expiración es obligatoria.' };
  if (!ip_solicitud) return { error: 'La IP de solicitud es obligatoria.' };

  return {
    usuario_id,
    proposito,
    codigo_otp_hash: ensureSha256(b.codigo_otp_hash, `${usuario_id}|${proposito}`),
    canal_envio,
    intentos_validacion,
    expira_en,
    consumido_en,
    ip_solicitud,
  };
}

async function crearTokenOtp(req, res) {
  const d = validarTokenOtp(req.body || {}, req.ip);
  if (d.error) return res.status(400).json({ ok: false, error: d.error });

  try {
    const [result] = await pool.query(
      `INSERT INTO autenticacion_tokens_otp
        (usuario_id, proposito, codigo_otp_hash, canal_envio, intentos_validacion, expira_en, consumido_en, ip_solicitud)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [d.usuario_id, d.proposito, d.codigo_otp_hash, d.canal_envio, d.intentos_validacion, d.expira_en, d.consumido_en, d.ip_solicitud]
    );
    return res.status(201).json({ ok: true, id: result.insertId, mensaje: 'Token OTP registrado correctamente.' });
  } catch (err) {
    console.error('Error crearTokenOtp:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo crear el token OTP.' });
  }
}

async function actualizarTokenOtp(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ ok: false, error: 'ID inválido.' });

  const d = validarTokenOtp(req.body || {}, req.ip);
  if (d.error) return res.status(400).json({ ok: false, error: d.error });

  try {
    const [result] = await pool.query(
      `UPDATE autenticacion_tokens_otp
       SET usuario_id = ?, proposito = ?, codigo_otp_hash = ?, canal_envio = ?,
           intentos_validacion = ?, expira_en = ?, consumido_en = ?, ip_solicitud = ?
       WHERE token_id = ?`,
      [d.usuario_id, d.proposito, d.codigo_otp_hash, d.canal_envio, d.intentos_validacion, d.expira_en, d.consumido_en, d.ip_solicitud, id]
    );
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Token OTP no encontrado.' });
    return res.json({ ok: true, mensaje: 'Token OTP actualizado correctamente.' });
  } catch (err) {
    console.error('Error actualizarTokenOtp:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo actualizar el token OTP.' });
  }
}

async function invalidarTokenOtp(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ ok: false, error: 'ID inválido.' });

  try {
    const [result] = await pool.query(
      `UPDATE autenticacion_tokens_otp SET consumido_en = NOW() WHERE token_id = ?`,
      [id]
    );
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Token OTP no encontrado.' });
    return res.json({ ok: true, mensaje: 'Token OTP invalidado (marcado como consumido).' });
  } catch (err) {
    console.error('Error invalidarTokenOtp:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo invalidar el token.' });
  }
}

async function eliminarTokenOtp(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ ok: false, error: 'ID inválido.' });

  try {
    const [result] = await pool.query('DELETE FROM autenticacion_tokens_otp WHERE token_id = ?', [id]);
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Token OTP no encontrado.' });
    return res.json({ ok: true, mensaje: 'Token OTP eliminado.' });
  } catch (err) {
    console.error('Error eliminarTokenOtp:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo eliminar el token.' });
  }
}

/* ============================================================================
   5. HISTORIAL DE CONTRASEÑAS (historial_passwords — Auditoría protegida)
   ============================================================================ */
async function queryHistorialPasswords() {
  const [rows] = await pool.query(
    `SELECT h.*, u.nombre_mostrar AS usuario_nombre, u.email AS usuario_email
     FROM historial_passwords h
     INNER JOIN usuarios u ON u.usuario_id = h.usuario_id
     ORDER BY h.creado_en DESC, h.historial_id DESC`
  );
  return rows.map((r) => ({
    ...r,
    hash_corto: shortHash(r.password_hash),
    creado_local: toDateTimeLocal(r.creado_en),
    act_local: toDateTimeLocal(r.fech_ult_act),
    creado_fmt: toReadableDateTime(r.creado_en),
    act_fmt: toReadableDateTime(r.fech_ult_act),
  }));
}

async function renderHistorialPasswords(req, res) {
  try {
    const [registros, [usuarios]] = await Promise.all([
      queryHistorialPasswords(),
      pool.query(`SELECT usuario_id, nombre_mostrar, email FROM usuarios ORDER BY usuario_id DESC`),
    ]);
    return res.render('cruds/historial-passwords', {
      title: 'Historial de Contraseñas | ConstruGuía',
      navItems: buildNav('historial-passwords'),
      registros,
      usuarios,
    });
  } catch (err) {
    console.error('Error renderHistorialPasswords:', err);
    return res.status(500).send('Error cargando Historial de Contraseñas.');
  }
}

async function listarHistorialPasswords(req, res) {
  try {
    return res.json({ ok: true, registros: await queryHistorialPasswords() });
  } catch (err) {
    console.error('Error listarHistorialPasswords:', err);
    return res.status(500).json({ ok: false, error: 'Error consultando historial.' });
  }
}

async function crearHistorialPassword(req, res) {
  const b = req.body || {};
  const usuario_id = Number(b.usuario_id);
  const rawPass = String(b.password_hash || '').trim();
  const ip_cambio = String(b.ip_cambio || req.ip || '127.0.0.1').trim().slice(0, 45);
  const creado_en = toSqlDateTime(b.creado_en);

  if (!Number.isInteger(usuario_id) || usuario_id <= 0) return res.status(400).json({ ok: false, error: 'Debes seleccionar un usuario.' });
  if (!rawPass) return res.status(400).json({ ok: false, error: 'Debes indicar un hash o contraseña a registrar.' });
  if (!ip_cambio) return res.status(400).json({ ok: false, error: 'La dirección IP es obligatoria.' });

  const password_hash = rawPass.startsWith('$2') || rawPass.startsWith('$argon2')
    ? rawPass.slice(0, 255)
    : await bcrypt.hash(rawPass, 10);

  try {
    const cols = ['usuario_id', 'password_hash', 'ip_cambio'];
    const vals = [usuario_id, password_hash, ip_cambio];
    if (creado_en) {
      cols.push('creado_en');
      vals.push(creado_en);
    }
    const [result] = await pool.query(
      `INSERT INTO historial_passwords (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`,
      vals
    );
    return res.status(201).json({ ok: true, id: result.insertId, mensaje: 'Registro de auditoría guardado correctamente.' });
  } catch (err) {
    console.error('Error crearHistorialPassword:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo guardar el registro.' });
  }
}

async function actualizarHistorialPassword(req, res) {
  const id = Number(req.params.id);
  const b = req.body || {};
  const usuario_id = Number(b.usuario_id);
  const rawPass = String(b.password_hash || '').trim();
  const ip_cambio = String(b.ip_cambio || '').trim().slice(0, 45);

  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ ok: false, error: 'ID inválido.' });
  if (!Number.isInteger(usuario_id) || !rawPass || !ip_cambio) {
    return res.status(400).json({ ok: false, error: 'Usuario, hash e IP son obligatorios.' });
  }

  const password_hash = rawPass.startsWith('$2') || rawPass.startsWith('$argon2')
    ? rawPass.slice(0, 255)
    : await bcrypt.hash(rawPass, 10);

  try {
    const [result] = await pool.query(
      `UPDATE historial_passwords SET usuario_id = ?, password_hash = ?, ip_cambio = ? WHERE historial_id = ?`,
      [usuario_id, password_hash, ip_cambio, id]
    );
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Registro no encontrado.' });
    return res.json({ ok: true, mensaje: 'Registro de auditoría actualizado.' });
  } catch (err) {
    console.error('Error actualizarHistorialPassword:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo actualizar el registro.' });
  }
}

module.exports = {
  renderDocumentosLegales, listarDocumentosLegales, crearDocumentoLegal, actualizarDocumentoLegal, cambiarVigenciaDocumento, eliminarDocumentoLegal,
  renderFirmas, listarFirmas, crearFirma, actualizarFirma, cambiarEstadoFirma, eliminarFirma,
  renderSesiones, listarSesiones, crearSesion, actualizarSesion, cambiarEstadoSesion, eliminarSesion,
  renderTokensOtp, listarTokensOtp, crearTokenOtp, actualizarTokenOtp, invalidarTokenOtp, eliminarTokenOtp,
  renderHistorialPasswords, listarHistorialPasswords, crearHistorialPassword, actualizarHistorialPassword,
};
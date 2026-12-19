const crypto = require('crypto');
const { pool } = require('../../config/db');

const NOTIF_NAV = Object.freeze([
  { slug: 'hub', label: '← Hub CRUDs', href: '/cruds' },
  { slug: 'notif-eventos', label: 'Tipos de Evento', href: '/cruds/notif-eventos' },
  { slug: 'notif-preferencias', label: 'Preferencias por Actor', href: '/cruds/notif-preferencias' },
  { slug: 'notif-bandeja', label: 'Bandeja Notificaciones', href: '/cruds/notif-bandeja' },
  { slug: 'notif-interacciones', label: 'Auditoría Interacciones', href: '/cruds/notif-interacciones' },
  { slug: 'notif-panel', label: 'Panel Vertical', href: '/cruds/notif-panel' },
]);

const buildNav = (activoSlug) =>
  NOTIF_NAV.map((item) => ({ ...item, activo: item.slug === activoSlug }));

const CATEGORIAS_EVENTO = [
  'SISTEMA_SEGURIDAD',
  'SUSCRIPCION_PLANES',
  'SALA_INTERACTIVA',
  'MARKETPLACE_PREVENTA',
  'ORDENES_LOGISTICA',
  'REPUTACION_RESENAS',
  'PROMOCIONES_ALERTAS',
];

const PRIORIDADES_EVENTO = ['BAJA', 'NORMAL', 'ALTA', 'CRITICA'];

const ENTIDADES_ORIGEN = [
  'SISTEMA',
  'SUSCRIPCION',
  'SALA_SOLICITUD',
  'SALA_OFERTA',
  'PRODUCTO',
  'PREGUNTA_PRODUCTO',
  'COMENTARIO_PRODUCTO',
  'ORDEN_COMPRA',
  'BLOG_NOTICIA',
];

const ESTATUS_BANDEJA = ['ACTIVA', 'EXPIRADA', 'ARCHIVADA_USUARIO', 'OCULTA_MODERACION'];

const CANALES_CONTACTO = [
  'MENSAJE_INTERNO_APP',
  'WHATSAPP',
  'CORREO_ELECTRONICO',
  'LLAMADA_TELEFONICA',
  'INSTAGRAM',
  'TIKTOK',
  'YOUTUBE',
  'LINKEDIN',
];

const pad2 = (n) => String(n).padStart(2, '0');
const toSlug = (v) => String(v || '').toLowerCase().trim().replace(/\s+/g, '_');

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

const toTimeShort = (val) => {
  if (!val) return '';
  const s = String(val).trim();
  return s.length >= 5 ? s.slice(0, 5) : s;
};

const toSqlTime = (val) => {
  const s = String(val || '').trim();
  if (!s) return null;
  if (/^\d{2}:\d{2}$/.test(s)) return `${s}:00`;
  if (/^\d{2}:\d{2}:\d{2}$/.test(s)) return s;
  return null;
};

const stringifyJson = (val) => {
  if (val === null || val === undefined || val === '') return '';
  if (typeof val === 'string') return val;
  try {
    return JSON.stringify(val);
  } catch {
    return '';
  }
};

async function expirarNotificacionesVencidas() {
  try {
    await pool.query(
      `UPDATE notificaciones_bandeja
       SET estatus_bandeja = 'EXPIRADA'
       WHERE estatus_bandeja = 'ACTIVA'
         AND fecha_expiracion <= NOW()`
    );
  } catch (err) {
    console.error('Aviso expirarNotificacionesVencidas:', err.message);
  }
}

async function queryActoresLegibles() {
  const [rows] = await pool.query(
    `SELECT ac.actor_id,
            ac.tipo_actor,
            COALESCE(
              cj.razon_social,
              CONCAT(cn.nombres, ' ', cn.apellidos),
              u.nombre_mostrar,
              CONCAT('Actor #', ac.actor_id)
            ) AS nombre_actor
     FROM actores_comerciales ac
     LEFT JOIN clientes_juridicos cj ON cj.actor_id = ac.actor_id
     LEFT JOIN clientes_naturales cn ON cn.actor_id = ac.actor_id
     LEFT JOIN usuarios u ON u.actor_id = ac.actor_id
     GROUP BY ac.actor_id, ac.tipo_actor, cj.razon_social, cn.nombres, cn.apellidos, u.nombre_mostrar
     ORDER BY ac.actor_id DESC`
  );
  return rows;
}

/* ============================================================================
   1. TIPOS DE EVENTO DE NOTIFICACIÓN (notificaciones_tipos_evento)
   ============================================================================ */
async function queryTiposEvento() {
  const [rows] = await pool.query(
    `SELECT * FROM notificaciones_tipos_evento ORDER BY tipo_evento_id DESC`
  );
  return rows.map((r) => ({
    ...r,
    permite_resp_bool: Boolean(r.permite_respuesta_directa),
    es_obligatoria_bool: Boolean(r.es_obligatoria),
    es_activo: r.estatus === 'ACTIVO',
    es_prioridad_alta: r.nivel_prioridad === 'ALTA' || r.nivel_prioridad === 'CRITICA',
    estado_slug: toSlug(r.estatus),
    cuerpo_corto: String(r.cuerpo_template || '').slice(0, 68),
  }));
}

async function renderTiposEvento(req, res) {
  try {
    const eventos = await queryTiposEvento();
    return res.render('cruds/notif-eventos', {
      title: 'Tipos de Evento de Notificación | ConstruGuía',
      navItems: buildNav('notif-eventos'),
      eventos,
    });
  } catch (err) {
    console.error('Error renderTiposEvento:', err);
    return res.status(500).send('Error cargando Tipos de Evento de Notificación.');
  }
}

async function listarTiposEvento(req, res) {
  try {
    return res.json({ ok: true, registros: await queryTiposEvento() });
  } catch (err) {
    console.error('Error listarTiposEvento:', err);
    return res.status(500).json({ ok: false, error: 'Error consultando tipos de evento.' });
  }
}

function validarTipoEvento(b) {
  const codigo_evento = String(b.codigo_evento || '').trim().toUpperCase().replace(/\s+/g, '_');
  const categoria_evento = String(b.categoria_evento || '').toUpperCase();
  const nombre_evento = String(b.nombre_evento || '').trim();
  const descripcion = String(b.descripcion || '').trim() || null;
  const titulo_template = String(b.titulo_template || '').trim();
  const cuerpo_template = String(b.cuerpo_template || '').trim();
  const icono_ui = String(b.icono_ui || 'bell').trim().slice(0, 50) || 'bell';
  const nivel_prioridad = String(b.nivel_prioridad || 'NORMAL').toUpperCase();
  const dias_vigencia_default = Math.min(3650, Math.max(1, parseInt(b.dias_vigencia_default, 10) || 15));
  const permite_respuesta_directa = b.permite_respuesta_directa ? 1 : 0;
  const es_obligatoria = b.es_obligatoria ? 1 : 0;
  const estatus = String(b.estatus || 'ACTIVO').toUpperCase();

  if (!codigo_evento || codigo_evento.length > 60) return { error: 'El código del evento es obligatorio (máx. 60 caracteres).' };
  if (!CATEGORIAS_EVENTO.includes(categoria_evento)) return { error: 'Categoría de evento inválida.' };
  if (!nombre_evento || nombre_evento.length > 120) return { error: 'El nombre del evento es obligatorio (máx. 120 caracteres).' };
  if (!titulo_template || titulo_template.length > 150) return { error: 'El título de plantilla es obligatorio (máx. 150 caracteres).' };
  if (!cuerpo_template || cuerpo_template.length > 500) return { error: 'El cuerpo de plantilla es obligatorio (máx. 500 caracteres).' };
  if (!PRIORIDADES_EVENTO.includes(nivel_prioridad)) return { error: 'Nivel de prioridad inválido.' };
  if (!['ACTIVO', 'INACTIVO', 'EN_REVISION'].includes(estatus)) return { error: 'Estatus inválido.' };

  return {
    codigo_evento,
    categoria_evento,
    nombre_evento,
    descripcion: descripcion ? descripcion.slice(0, 255) : null,
    titulo_template,
    cuerpo_template,
    icono_ui,
    nivel_prioridad,
    dias_vigencia_default,
    permite_respuesta_directa,
    es_obligatoria,
    estatus,
  };
}

async function crearTipoEvento(req, res) {
  const d = validarTipoEvento(req.body || {});
  if (d.error) return res.status(400).json({ ok: false, error: d.error });

  try {
    const [result] = await pool.query(
      `INSERT INTO notificaciones_tipos_evento (
        codigo_evento, categoria_evento, nombre_evento, descripcion,
        titulo_template, cuerpo_template, icono_ui, nivel_prioridad,
        dias_vigencia_default, permite_respuesta_directa, es_obligatoria, estatus
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        d.codigo_evento, d.categoria_evento, d.nombre_evento, d.descripcion,
        d.titulo_template, d.cuerpo_template, d.icono_ui, d.nivel_prioridad,
        d.dias_vigencia_default, d.permite_respuesta_directa, d.es_obligatoria, d.estatus,
      ]
    );
    return res.status(201).json({ ok: true, id: result.insertId, mensaje: 'Tipo de evento creado correctamente.' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ ok: false, error: 'Ya existe un tipo de evento con ese código.' });
    }
    console.error('Error crearTipoEvento:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo crear el tipo de evento.' });
  }
}

async function actualizarTipoEvento(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ ok: false, error: 'ID inválido.' });

  const d = validarTipoEvento(req.body || {});
  if (d.error) return res.status(400).json({ ok: false, error: d.error });

  try {
    const [result] = await pool.query(
      `UPDATE notificaciones_tipos_evento
       SET codigo_evento = ?, categoria_evento = ?, nombre_evento = ?, descripcion = ?,
           titulo_template = ?, cuerpo_template = ?, icono_ui = ?, nivel_prioridad = ?,
           dias_vigencia_default = ?, permite_respuesta_directa = ?, es_obligatoria = ?, estatus = ?
       WHERE tipo_evento_id = ?`,
      [
        d.codigo_evento, d.categoria_evento, d.nombre_evento, d.descripcion,
        d.titulo_template, d.cuerpo_template, d.icono_ui, d.nivel_prioridad,
        d.dias_vigencia_default, d.permite_respuesta_directa, d.es_obligatoria, d.estatus, id,
      ]
    );
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Tipo de evento no encontrado.' });
    return res.json({ ok: true, mensaje: 'Tipo de evento actualizado correctamente.' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ ok: false, error: 'Ya existe otro tipo de evento con ese código.' });
    }
    console.error('Error actualizarTipoEvento:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo actualizar el tipo de evento.' });
  }
}

async function cambiarEstadoTipoEvento(req, res) {
  const id = Number(req.params.id);
  const estatus = String(req.body?.estatus || '').toUpperCase();
  if (!Number.isInteger(id) || !['ACTIVO', 'INACTIVO', 'EN_REVISION'].includes(estatus)) {
    return res.status(400).json({ ok: false, error: 'Parámetros inválidos.' });
  }

  try {
    const [result] = await pool.query(
      `UPDATE notificaciones_tipos_evento SET estatus = ? WHERE tipo_evento_id = ?`,
      [estatus, id]
    );
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Tipo de evento no encontrado.' });
    return res.json({ ok: true, mensaje: `Tipo de evento marcado como ${estatus}.` });
  } catch (err) {
    console.error('Error cambiarEstadoTipoEvento:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo cambiar el estatus.' });
  }
}

async function eliminarTipoEvento(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ ok: false, error: 'ID inválido.' });

  try {
    const [result] = await pool.query(`DELETE FROM notificaciones_tipos_evento WHERE tipo_evento_id = ?`, [id]);
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Tipo de evento no encontrado.' });
    return res.json({ ok: true, mensaje: 'Tipo de evento eliminado.' });
  } catch (err) {
    if (err.code === 'ER_ROW_IS_REFERENCED_2') {
      return res.status(409).json({ ok: false, error: 'Tiene notificaciones o preferencias asociadas. Cámbialo a INACTIVO en su lugar.' });
    }
    console.error('Error eliminarTipoEvento:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo eliminar el tipo de evento.' });
  }
}

/* ============================================================================
   2. PREFERENCIAS POR ACTOR (notificaciones_preferencias_actor)
   ============================================================================ */
async function queryPreferencias() {
  const [rows] = await pool.query(
    `SELECT np.*,
            te.codigo_evento, te.categoria_evento, te.nombre_evento,
            ac.tipo_actor,
            COALESCE(
              cj.razon_social,
              CONCAT(cn.nombres, ' ', cn.apellidos),
              u.nombre_mostrar,
              CONCAT('Actor #', np.actor_id)
            ) AS actor_nombre
     FROM notificaciones_preferencias_actor np
     INNER JOIN notificaciones_tipos_evento te ON te.tipo_evento_id = np.tipo_evento_id
     INNER JOIN actores_comerciales ac ON ac.actor_id = np.actor_id
     LEFT JOIN clientes_juridicos cj ON cj.actor_id = np.actor_id
     LEFT JOIN clientes_naturales cn ON cn.actor_id = np.actor_id
     LEFT JOIN usuarios u ON u.actor_id = np.actor_id
     GROUP BY np.preferencia_id, te.codigo_evento, te.categoria_evento, te.nombre_evento,
              ac.tipo_actor, cj.razon_social, cn.nombres, cn.apellidos, u.nombre_mostrar
     ORDER BY np.preferencia_id DESC`
  );

  return rows.map((r) => {
    const inApp = Boolean(r.canal_in_app);
    const email = Boolean(r.canal_email);
    const wa = Boolean(r.canal_whatsapp);
    const desde = toTimeShort(r.silenciar_desde);
    const hasta = toTimeShort(r.silenciar_hasta);

    return {
      ...r,
      in_app_bool: inApp,
      email_bool: email,
      whatsapp_bool: wa,
      desde_corto: desde,
      hasta_corto: hasta,
      canales_resumen: `In-App ${inApp ? '✓' : '✕'} • Email ${email ? '✓' : '✕'} • WA ${wa ? '✓' : '✕'}`,
      silencio_resumen: desde && hasta ? `Silencio: ${desde}–${hasta}` : 'Sin horario silencioso',
      es_activo: r.estatus === 'ACTIVO',
      estado_slug: toSlug(r.estatus),
    };
  });
}

async function renderPreferencias(req, res) {
  try {
    const [preferencias, actores, eventos] = await Promise.all([
      queryPreferencias(),
      queryActoresLegibles(),
      queryTiposEvento(),
    ]);
    return res.render('cruds/notif-preferencias', {
      title: 'Preferencias de Notificación | ConstruGuía',
      navItems: buildNav('notif-preferencias'),
      preferencias,
      actores,
      eventos,
    });
  } catch (err) {
    console.error('Error renderPreferencias:', err);
    return res.status(500).send('Error cargando Preferencias de Notificación.');
  }
}

async function listarPreferencias(req, res) {
  try {
    return res.json({ ok: true, registros: await queryPreferencias() });
  } catch (err) {
    console.error('Error listarPreferencias:', err);
    return res.status(500).json({ ok: false, error: 'Error consultando preferencias.' });
  }
}

function validarPreferencia(b) {
  const actor_id = Number(b.actor_id);
  const tipo_evento_id = Number(b.tipo_evento_id);
  const canal_in_app = b.canal_in_app ? 1 : 0;
  const canal_email = b.canal_email ? 1 : 0;
  const canal_whatsapp = b.canal_whatsapp ? 1 : 0;
  const silenciar_desde = toSqlTime(b.silenciar_desde);
  const silenciar_hasta = toSqlTime(b.silenciar_hasta);
  const estatus = String(b.estatus || 'ACTIVO').toUpperCase();

  if (!Number.isInteger(actor_id) || actor_id <= 0) return { error: 'Debes seleccionar un usuario / actor.' };
  if (!Number.isInteger(tipo_evento_id) || tipo_evento_id <= 0) return { error: 'Debes seleccionar un tipo de evento.' };
  if ((silenciar_desde && !silenciar_hasta) || (!silenciar_desde && silenciar_hasta)) {
    return { error: 'Para el horario silencioso debes indicar tanto la hora de inicio como la de fin.' };
  }
  if (!['ACTIVO', 'INACTIVO'].includes(estatus)) return { error: 'Estatus inválido.' };

  return { actor_id, tipo_evento_id, canal_in_app, canal_email, canal_whatsapp, silenciar_desde, silenciar_hasta, estatus };
}

async function crearPreferencia(req, res) {
  const d = validarPreferencia(req.body || {});
  if (d.error) return res.status(400).json({ ok: false, error: d.error });

  try {
    const [result] = await pool.query(
      `INSERT INTO notificaciones_preferencias_actor
        (actor_id, tipo_evento_id, canal_in_app, canal_email, canal_whatsapp, silenciar_desde, silenciar_hasta, estatus)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [d.actor_id, d.tipo_evento_id, d.canal_in_app, d.canal_email, d.canal_whatsapp, d.silenciar_desde, d.silenciar_hasta, d.estatus]
    );
    return res.status(201).json({ ok: true, id: result.insertId, mensaje: 'Preferencia registrada correctamente.' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ ok: false, error: 'Este actor ya tiene configurada una preferencia para ese evento.' });
    }
    console.error('Error crearPreferencia:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo registrar la preferencia.' });
  }
}

async function actualizarPreferencia(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ ok: false, error: 'ID inválido.' });

  const d = validarPreferencia(req.body || {});
  if (d.error) return res.status(400).json({ ok: false, error: d.error });

  try {
    const [result] = await pool.query(
      `UPDATE notificaciones_preferencias_actor
       SET actor_id = ?, tipo_evento_id = ?, canal_in_app = ?, canal_email = ?,
           canal_whatsapp = ?, silenciar_desde = ?, silenciar_hasta = ?, estatus = ?
       WHERE preferencia_id = ?`,
      [d.actor_id, d.tipo_evento_id, d.canal_in_app, d.canal_email, d.canal_whatsapp, d.silenciar_desde, d.silenciar_hasta, d.estatus, id]
    );
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Preferencia no encontrada.' });
    return res.json({ ok: true, mensaje: 'Preferencia actualizada correctamente.' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ ok: false, error: 'Ya existe otra preferencia con ese mismo actor y evento.' });
    }
    console.error('Error actualizarPreferencia:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo actualizar la preferencia.' });
  }
}

async function cambiarEstadoPreferencia(req, res) {
  const id = Number(req.params.id);
  const estatus = String(req.body?.estatus || '').toUpperCase();
  if (!Number.isInteger(id) || !['ACTIVO', 'INACTIVO'].includes(estatus)) {
    return res.status(400).json({ ok: false, error: 'Parámetros inválidos.' });
  }

  try {
    const [result] = await pool.query(
      `UPDATE notificaciones_preferencias_actor SET estatus = ? WHERE preferencia_id = ?`,
      [estatus, id]
    );
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Preferencia no encontrada.' });
    return res.json({ ok: true, mensaje: `Preferencia marcada como ${estatus}.` });
  } catch (err) {
    console.error('Error cambiarEstadoPreferencia:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo cambiar el estatus.' });
  }
}

async function eliminarPreferencia(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ ok: false, error: 'ID inválido.' });

  try {
    const [result] = await pool.query(`DELETE FROM notificaciones_preferencias_actor WHERE preferencia_id = ?`, [id]);
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Preferencia no encontrada.' });
    return res.json({ ok: true, mensaje: 'Preferencia eliminada.' });
  } catch (err) {
    console.error('Error eliminarPreferencia:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo eliminar la preferencia.' });
  }
}

/* ============================================================================
   3. BANDEJA DE NOTIFICACIONES (notificaciones_bandeja)
   ============================================================================ */
async function queryBandeja() {
  await expirarNotificacionesVencidas();
  const [rows] = await pool.query(
    `SELECT nb.*,
            te.codigo_evento, te.nombre_evento,
            COALESCE(
              cj_rec.razon_social,
              CONCAT(cn_rec.nombres, ' ', cn_rec.apellidos),
              u_rec.nombre_mostrar,
              CONCAT('Actor #', nb.actor_receptor_id)
            ) AS receptor_nombre,
            COALESCE(
              cj_emi.razon_social,
              CONCAT(cn_emi.nombres, ' ', cn_emi.apellidos),
              u_emi.nombre_mostrar,
              IF(nb.actor_emisor_id IS NULL, 'Sistema ConstruGuía', CONCAT('Actor #', nb.actor_emisor_id))
            ) AS emisor_nombre
     FROM notificaciones_bandeja nb
     INNER JOIN notificaciones_tipos_evento te ON te.tipo_evento_id = nb.tipo_evento_id
     LEFT JOIN clientes_juridicos cj_rec ON cj_rec.actor_id = nb.actor_receptor_id
     LEFT JOIN clientes_naturales cn_rec ON cn_rec.actor_id = nb.actor_receptor_id
     LEFT JOIN usuarios u_rec ON u_rec.actor_id = nb.actor_receptor_id
     LEFT JOIN clientes_juridicos cj_emi ON cj_emi.actor_id = nb.actor_emisor_id
     LEFT JOIN clientes_naturales cn_emi ON cn_emi.actor_id = nb.actor_emisor_id
     LEFT JOIN usuarios u_emi ON u_emi.actor_id = nb.actor_emisor_id
     GROUP BY nb.notificacion_id, te.codigo_evento, te.nombre_evento,
              cj_rec.razon_social, cn_rec.nombres, cn_rec.apellidos, u_rec.nombre_mostrar,
              cj_emi.razon_social, cn_emi.nombres, cn_emi.apellidos, u_emi.nombre_mostrar
     ORDER BY nb.notificacion_id DESC`
  );

  return rows.map((r) => ({
    ...r,
    uuid_corto: String(r.codigo_notificacion || '').slice(0, 8),
    metadata_str: stringifyJson(r.metadata_json),
    leida_bool: Boolean(r.leida),
    inicio_local: toDateTimeLocal(r.fecha_inicio_vigencia),
    expira_local: toDateTimeLocal(r.fecha_expiracion),
    expira_fmt: toReadableDateTime(r.fecha_expiracion),
    estado_slug: toSlug(r.estatus_bandeja),
    origen_resumen: r.entidad_origen_id ? `${r.entidad_origen_tipo} #${r.entidad_origen_id}` : r.entidad_origen_tipo,
  }));
}

async function renderBandeja(req, res) {
  try {
    const [notificaciones, actores, eventos] = await Promise.all([
      queryBandeja(),
      queryActoresLegibles(),
      queryTiposEvento(),
    ]);
    return res.render('cruds/notif-bandeja', {
      title: 'Bandeja de Notificaciones | ConstruGuía',
      navItems: buildNav('notif-bandeja'),
      notificaciones,
      actores,
      eventos,
    });
  } catch (err) {
    console.error('Error renderBandeja:', err);
    return res.status(500).send('Error cargando Bandeja de Notificaciones.');
  }
}

async function listarBandeja(req, res) {
  try {
    return res.json({ ok: true, registros: await queryBandeja() });
  } catch (err) {
    console.error('Error listarBandeja:', err);
    return res.status(500).json({ ok: false, error: 'Error consultando bandeja.' });
  }
}

function validarBandeja(b) {
  const tipo_evento_id = Number(b.tipo_evento_id);
  const actor_receptor_id = Number(b.actor_receptor_id);
  const actor_emisor_id = Number(b.actor_emisor_id) > 0 ? Number(b.actor_emisor_id) : null;
  const titulo = String(b.titulo || '').trim();
  const mensaje = String(b.mensaje || '').trim();
  const entidad_origen_tipo = String(b.entidad_origen_tipo || 'SISTEMA').toUpperCase();
  const entidad_origen_id = Number(b.entidad_origen_id) > 0 ? Number(b.entidad_origen_id) : null;
  const url_accion_interna = String(b.url_accion_interna || '').trim().slice(0, 300) || null;
  const leida = Number(b.leida) === 1 || b.leida === true ? 1 : 0;
  const estatus_bandeja = String(b.estatus_bandeja || 'ACTIVA').toUpperCase();
  const fecha_inicio_vigencia = toSqlDateTime(b.fecha_inicio_vigencia);
  const fecha_expiracion = toSqlDateTime(b.fecha_expiracion);

  let metadata_json = null;
  const metaRaw = String(b.metadata_json || '').trim();
  if (metaRaw) {
    try {
      metadata_json = JSON.stringify(JSON.parse(metaRaw));
    } catch {
      return { error: 'El campo de datos adicionales debe ser un JSON válido (ej. {"dias": 7}) o quedar vacío.' };
    }
  }

  if (!Number.isInteger(tipo_evento_id) || tipo_evento_id <= 0) return { error: 'Debes seleccionar un tipo de evento.' };
  if (!Number.isInteger(actor_receptor_id) || actor_receptor_id <= 0) return { error: 'Debes seleccionar un actor receptor.' };
  if (!titulo || titulo.length > 160) return { error: 'El título es obligatorio (máx. 160 caracteres).' };
  if (!mensaje) return { error: 'El mensaje es obligatorio.' };
  if (!ENTIDADES_ORIGEN.includes(entidad_origen_tipo)) return { error: 'Tipo de entidad origen inválido.' };
  if (!ESTATUS_BANDEJA.includes(estatus_bandeja)) return { error: 'Estatus de bandeja inválido.' };
  if (!fecha_inicio_vigencia || !fecha_expiracion) return { error: 'Las fechas de inicio y expiración son obligatorias.' };
  if (fecha_expiracion <= fecha_inicio_vigencia) {
    return { error: 'La fecha de expiración debe ser posterior a la fecha de inicio de vigencia.' };
  }

  return {
    tipo_evento_id,
    actor_receptor_id,
    actor_emisor_id,
    titulo,
    mensaje,
    entidad_origen_tipo,
    entidad_origen_id,
    url_accion_interna,
    metadata_json,
    leida,
    fecha_inicio_vigencia,
    fecha_expiracion,
    estatus_bandeja,
  };
}

async function crearBandeja(req, res) {
  const d = validarBandeja(req.body || {});
  if (d.error) return res.status(400).json({ ok: false, error: d.error });

  const codigo = crypto.randomUUID();
  try {
    const [result] = await pool.query(
      `INSERT INTO notificaciones_bandeja (
        codigo_notificacion, tipo_evento_id, actor_receptor_id, actor_emisor_id,
        titulo, mensaje, entidad_origen_tipo, entidad_origen_id,
        url_accion_interna, metadata_json, leida, fecha_lectura,
        fecha_inicio_vigencia, fecha_expiracion, estatus_bandeja
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        codigo, d.tipo_evento_id, d.actor_receptor_id, d.actor_emisor_id,
        d.titulo, d.mensaje, d.entidad_origen_tipo, d.entidad_origen_id,
        d.url_accion_interna, d.metadata_json, d.leida, d.leida ? new Date() : null,
        d.fecha_inicio_vigencia, d.fecha_expiracion, d.estatus_bandeja,
      ]
    );
    return res.status(201).json({ ok: true, id: result.insertId, mensaje: 'Notificación creada en bandeja correctamente.' });
  } catch (err) {
    console.error('Error crearBandeja:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo crear la notificación.' });
  }
}

async function actualizarBandeja(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ ok: false, error: 'ID inválido.' });

  const d = validarBandeja(req.body || {});
  if (d.error) return res.status(400).json({ ok: false, error: d.error });

  try {
    const [result] = await pool.query(
      `UPDATE notificaciones_bandeja
       SET tipo_evento_id = ?, actor_receptor_id = ?, actor_emisor_id = ?,
           titulo = ?, mensaje = ?, entidad_origen_tipo = ?, entidad_origen_id = ?,
           url_accion_interna = ?, metadata_json = ?, leida = ?,
           fecha_lectura = IF(? = 1, COALESCE(fecha_lectura, NOW()), NULL),
           fecha_inicio_vigencia = ?, fecha_expiracion = ?, estatus_bandeja = ?
       WHERE notificacion_id = ?`,
      [
        d.tipo_evento_id, d.actor_receptor_id, d.actor_emisor_id,
        d.titulo, d.mensaje, d.entidad_origen_tipo, d.entidad_origen_id,
        d.url_accion_interna, d.metadata_json, d.leida, d.leida,
        d.fecha_inicio_vigencia, d.fecha_expiracion, d.estatus_bandeja, id,
      ]
    );
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Notificación no encontrada.' });
    return res.json({ ok: true, mensaje: 'Notificación actualizada correctamente.' });
  } catch (err) {
    console.error('Error actualizarBandeja:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo actualizar la notificación.' });
  }
}

async function cambiarEstadoBandeja(req, res) {
  const id = Number(req.params.id);
  const b = req.body || {};
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ ok: false, error: 'ID inválido.' });

  const sets = [];
  const vals = [];

  if (b.estatus_bandeja !== undefined) {
    const est = String(b.estatus_bandeja).toUpperCase();
    if (!ESTATUS_BANDEJA.includes(est)) return res.status(400).json({ ok: false, error: 'Estatus inválido.' });
    sets.push('estatus_bandeja = ?');
    vals.push(est);
  }
  if (b.leida !== undefined) {
    const l = b.leida ? 1 : 0;
    sets.push('leida = ?', 'fecha_lectura = IF(? = 1, NOW(), NULL)');
    vals.push(l, l);
  }
  if (!sets.length) return res.status(400).json({ ok: false, error: 'Nada por actualizar.' });

  vals.push(id);
  try {
    const [result] = await pool.query(`UPDATE notificaciones_bandeja SET ${sets.join(', ')} WHERE notificacion_id = ?`, vals);
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Notificación no encontrada.' });
    return res.json({ ok: true, mensaje: 'Notificación actualizada.' });
  } catch (err) {
    console.error('Error cambiarEstadoBandeja:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo actualizar la notificación.' });
  }
}

async function eliminarBandeja(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ ok: false, error: 'ID inválido.' });

  try {
    const [result] = await pool.query(`DELETE FROM notificaciones_bandeja WHERE notificacion_id = ?`, [id]);
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Notificación no encontrada.' });
    return res.json({ ok: true, mensaje: 'Notificación eliminada.' });
  } catch (err) {
    if (err.code === 'ER_ROW_IS_REFERENCED_2') {
      return res.status(409).json({ ok: false, error: 'Tiene interacciones registradas. Archívala en lugar de eliminarla.' });
    }
    console.error('Error eliminarBandeja:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo eliminar la notificación.' });
  }
}

/* ============================================================================
   4. AUDITORÍA DE INTERACCIONES (notificaciones_interacciones_contacto)
   ============================================================================ */
async function queryInteracciones() {
  const [rows] = await pool.query(
    `SELECT nic.*,
            nb.titulo AS notif_titulo,
            COALESCE(
              cj_res.razon_social,
              CONCAT(cn_res.nombres, ' ', cn_res.apellidos),
              u_res.nombre_mostrar,
              CONCAT('Actor #', nic.actor_responde_id)
            ) AS responde_nombre,
            COALESCE(
              cj_des.razon_social,
              CONCAT(cn_des.nombres, ' ', cn_des.apellidos),
              u_des.nombre_mostrar,
              CONCAT('Actor #', nic.actor_destino_id)
            ) AS destino_nombre
     FROM notificaciones_interacciones_contacto nic
     INNER JOIN notificaciones_bandeja nb ON nb.notificacion_id = nic.notificacion_id
     LEFT JOIN clientes_juridicos cj_res ON cj_res.actor_id = nic.actor_responde_id
     LEFT JOIN clientes_naturales cn_res ON cn_res.actor_id = nic.actor_responde_id
     LEFT JOIN usuarios u_res ON u_res.actor_id = nic.actor_responde_id
     LEFT JOIN clientes_juridicos cj_des ON cj_des.actor_id = nic.actor_destino_id
     LEFT JOIN clientes_naturales cn_des ON cn_des.actor_id = nic.actor_destino_id
     LEFT JOIN usuarios u_des ON u_des.actor_id = nic.actor_destino_id
     GROUP BY nic.interaccion_id, nb.titulo,
              cj_res.razon_social, cn_res.nombres, cn_res.apellidos, u_res.nombre_mostrar,
              cj_des.razon_social, cn_des.nombres, cn_des.apellidos, u_des.nombre_mostrar
     ORDER BY nic.interaccion_id DESC`
  );

  const canalesSociales = ['INSTAGRAM', 'TIKTOK', 'YOUTUBE', 'LINKEDIN'];
  return rows.map((r) => ({
    ...r,
    grupo_canal: canalesSociales.includes(r.canal_utilizado) ? 'SOCIAL' : 'MENSAJERIA',
    extracto: String(r.mensaje_respuesta || '').slice(0, 62),
    creado_fmt: toReadableDateTime(r.creado_en),
  }));
}

async function renderInteracciones(req, res) {
  try {
    const [interacciones, notificaciones, actores] = await Promise.all([
      queryInteracciones(),
      queryBandeja(),
      queryActoresLegibles(),
    ]);
    return res.render('cruds/notif-interacciones', {
      title: 'Auditoría de Interacciones | ConstruGuía',
      navItems: buildNav('notif-interacciones'),
      interacciones,
      notificaciones,
      actores,
    });
  } catch (err) {
    console.error('Error renderInteracciones:', err);
    return res.status(500).send('Error cargando Auditoría de Interacciones.');
  }
}

async function listarInteracciones(req, res) {
  try {
    return res.json({ ok: true, registros: await queryInteracciones() });
  } catch (err) {
    console.error('Error listarInteracciones:', err);
    return res.status(500).json({ ok: false, error: 'Error consultando interacciones.' });
  }
}

function validarInteraccion(b, reqIp) {
  const notificacion_id = Number(b.notificacion_id);
  const actor_responde_id = Number(b.actor_responde_id);
  const actor_destino_id = Number(b.actor_destino_id);
  const canal_utilizado = String(b.canal_utilizado || '').toUpperCase();
  const destino_contacto_usado = String(b.destino_contacto_usado || '').trim().slice(0, 180) || null;
  const mensaje_respuesta = String(b.mensaje_respuesta || '').trim() || null;
  const ip_origen = String(b.ip_origen || reqIp || '127.0.0.1').trim().slice(0, 45);

  if (!Number.isInteger(notificacion_id) || notificacion_id <= 0) return { error: 'Debes seleccionar una notificación.' };
  if (!Number.isInteger(actor_responde_id) || actor_responde_id <= 0) return { error: 'Debes seleccionar el actor que responde.' };
  if (!Number.isInteger(actor_destino_id) || actor_destino_id <= 0) return { error: 'Debes seleccionar el actor destino.' };
  if (!CANALES_CONTACTO.includes(canal_utilizado)) return { error: 'Canal de contacto inválido.' };
  if (!ip_origen) return { error: 'La dirección IP de origen es obligatoria.' };

  return {
    notificacion_id,
    actor_responde_id,
    actor_destino_id,
    canal_utilizado,
    destino_contacto_usado,
    mensaje_respuesta,
    ip_origen,
  };
}

async function crearInteraccion(req, res) {
  const d = validarInteraccion(req.body || {}, req.ip);
  if (d.error) return res.status(400).json({ ok: false, error: d.error });

  try {
    const [result] = await pool.query(
      `INSERT INTO notificaciones_interacciones_contacto (
        notificacion_id, actor_responde_id, actor_destino_id,
        canal_utilizado, mensaje_respuesta, destino_contacto_usado, ip_origen
      ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        d.notificacion_id, d.actor_responde_id, d.actor_destino_id,
        d.canal_utilizado, d.mensaje_respuesta, d.destino_contacto_usado, d.ip_origen,
      ]
    );
    return res.status(201).json({ ok: true, id: result.insertId, mensaje: 'Interacción de contacto registrada correctamente.' });
  } catch (err) {
    console.error('Error crearInteraccion:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo registrar la interacción.' });
  }
}

async function actualizarInteraccion(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ ok: false, error: 'ID inválido.' });

  const d = validarInteraccion(req.body || {}, req.ip);
  if (d.error) return res.status(400).json({ ok: false, error: d.error });

  try {
    const [result] = await pool.query(
      `UPDATE notificaciones_interacciones_contacto
       SET notificacion_id = ?, actor_responde_id = ?, actor_destino_id = ?,
           canal_utilizado = ?, mensaje_respuesta = ?, destino_contacto_usado = ?, ip_origen = ?
       WHERE interaccion_id = ?`,
      [
        d.notificacion_id, d.actor_responde_id, d.actor_destino_id,
        d.canal_utilizado, d.mensaje_respuesta, d.destino_contacto_usado, d.ip_origen, id,
      ]
    );
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Interacción no encontrada.' });
    return res.json({ ok: true, mensaje: 'Interacción actualizada correctamente.' });
  } catch (err) {
    console.error('Error actualizarInteraccion:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo actualizar la interacción.' });
  }
}

async function eliminarInteraccion(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ ok: false, error: 'ID inválido.' });

  try {
    const [result] = await pool.query(
      `DELETE FROM notificaciones_interacciones_contacto WHERE interaccion_id = ?`,
      [id]
    );
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Interacción no encontrada.' });
    return res.json({ ok: true, mensaje: 'Interacción eliminada.' });
  } catch (err) {
    console.error('Error eliminarInteraccion:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo eliminar la interacción.' });
  }
}

/* ============================================================================
   5. PANEL VERTICAL DE NOTIFICACIONES (vw_notificaciones_panel_vertical)
   ============================================================================ */
async function queryPanelVertical() {
  await expirarNotificacionesVencidas();
  const [rows] = await pool.query(
    `SELECT * FROM vw_notificaciones_panel_vertical ORDER BY leida ASC, creado_en DESC`
  );
  return rows.map((r) => {
    const contactos = [
      r.emisor_telefono,
      r.emisor_correo,
      r.emisor_instagram ? `IG: ${r.emisor_instagram}` : '',
      r.emisor_linkedin ? `IN: ${r.emisor_linkedin}` : '',
    ].filter(Boolean);

    return {
      ...r,
      leida_bool: Boolean(r.leida),
      permite_resp_bool: Boolean(r.permite_respuesta_directa),
      puede_responder: Boolean(r.permite_respuesta_directa && r.actor_emisor_id),
      metadata_str: stringifyJson(r.metadata_json),
      expira_fmt: toReadableDateTime(r.fecha_expiracion),
      emisor_tipo_texto: r.emisor_tipo || 'SISTEMA',
      contacto_resumen: contactos.length ? contactos.join(' • ') : 'Notificación del sistema',
      origen_resumen: r.entidad_origen_id
        ? `${r.entidad_origen_tipo} #${r.entidad_origen_id}${r.url_accion_interna ? ` • ${r.url_accion_interna}` : ''}`
        : `${r.entidad_origen_tipo}${r.url_accion_interna ? ` • ${r.url_accion_interna}` : ''}`,
    };
  });
}

async function renderPanelVertical(req, res) {
  try {
    const registros = await queryPanelVertical();
    return res.render('cruds/notif-panel', {
      title: 'Panel Vertical de Notificaciones | ConstruGuía',
      navItems: buildNav('notif-panel'),
      registros,
    });
  } catch (err) {
    console.error('Error renderPanelVertical:', err);
    return res.status(500).send('Error cargando Panel Vertical de Notificaciones.');
  }
}

async function listarPanelVertical(req, res) {
  try {
    return res.json({ ok: true, registros: await queryPanelVertical() });
  } catch (err) {
    console.error('Error listarPanelVertical:', err);
    return res.status(500).json({ ok: false, error: 'Error consultando el panel vertical.' });
  }
}

module.exports = {
  renderTiposEvento, listarTiposEvento, crearTipoEvento, actualizarTipoEvento, cambiarEstadoTipoEvento, eliminarTipoEvento,
  renderPreferencias, listarPreferencias, crearPreferencia, actualizarPreferencia, cambiarEstadoPreferencia, eliminarPreferencia,
  renderBandeja, listarBandeja, crearBandeja, actualizarBandeja, cambiarEstadoBandeja, eliminarBandeja,
  renderInteracciones, listarInteracciones, crearInteraccion, actualizarInteraccion, eliminarInteraccion,
  renderPanelVertical, listarPanelVertical,
};
const crypto = require('crypto');
const { pool } = require('../../config/db');

const JURIDICO_NAV = Object.freeze([
  { slug: 'hub', label: '← Hub CRUDs', href: '/cruds' },
  { slug: 'actores', label: 'Actores Comerciales', href: '/cruds/actores' },
  { slug: 'personas-naturales', label: 'Personas Naturales', href: '/cruds/personas-naturales' },
  { slug: 'personas-juridicas', label: 'Personas Jurídicas', href: '/cruds/personas-juridicas' },
  { slug: 'sucursales-juridicas', label: 'Sucursales Jurídicas', href: '/cruds/sucursales-juridicas' },
  { slug: 'vinculos-juridicos', label: 'Vínculos Jurídicos', href: '/cruds/vinculos-juridicos' },
]);

const CONTACTO_NAV = Object.freeze([
  { slug: 'hub', label: '← Hub CRUDs', href: '/cruds' },
  { slug: 'contacto-tickets', label: 'Tickets de Soporte', href: '/cruds/contacto-tickets' },
  { slug: 'contactanos-publico', label: 'Ver Formulario Público ↗', href: '/contactanos' },
]);

const buildNav = (list, activoSlug) =>
  list.map((item) => ({ ...item, activo: item.slug === activoSlug }));

const TIPOS_ID_JUR = ['RIF', 'RUC', 'NIT', 'RFC', 'CIF'];
const ESTADOS_COMERCIALES = ['ACTIVO', 'EN_VERIFICACION', 'SUSPENDIDO', 'INACTIVO'];
const MODALIDADES_ANU = [
  'Venta al mayor / Venta al detal',
  'Despacho / Entrega a domicilio o en obra',
  'Retiro en tienda / almacén',
  'Cotizaciones a medida / Licitaciones o proyectos corporativos',
  'Alquiler / Servicio técnico / Instalación',
];

const ESTADOS_TICKET = [
  'ABIERTO',
  'EN_REVISION_TECNICA',
  'EN_REVISION_ADMIN',
  'PENDIENTE_RESPUESTA_USUARIO',
  'RESUELTO',
  'CERRADO',
];
const PRIORIDADES_TICKET = ['BAJA', 'MEDIA', 'ALTA', 'URGENTE'];
const ESTATUS_REG_TICKET = ['ACTIVO', 'ARCHIVADO', 'SPAM_BLOQUEADO'];
const ORIGENES_SEG = ['AREA_TECNICA', 'AREA_ADMINISTRATIVA', 'CLIENTE_REGISTRADO', 'VISITANTE_EMAIL'];
const TIPOS_INT_SEG = ['RESPUESTA_PUBLICA', 'NOTA_INTERNA', 'CAMBIO_ESTADO', 'ESCALAMIENTO'];

const pad2 = (n) => String(n).padStart(2, '0');
const toSlug = (v) => String(v || '').toLowerCase().trim().replace(/\s+/g, '_');

const formatDateTime = (val) => {
  if (!val) return '-';
  if (val instanceof Date) {
    return `${val.getFullYear()}-${pad2(val.getMonth() + 1)}-${pad2(val.getDate())} ${pad2(val.getHours())}:${pad2(val.getMinutes())}`;
  }
  return String(val).replace('T', ' ').slice(0, 16);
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

const ensureHashTag = (val) => {
  const clean = String(val || '').trim();
  if (!clean) return null;
  const tag = clean.startsWith('#') ? clean : `#${clean}`;
  return tag.slice(0, 150);
};

let juridicosColsCache = null;

async function getJuridicosCols() {
  if (juridicosColsCache) return juridicosColsCache;
  const [rows] = await pool.query(
    `SELECT COLUMN_NAME
     FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE()
       AND TABLE_NAME = 'clientes_juridicos'`
  );
  juridicosColsCache = new Set(rows.map((r) => String(r.COLUMN_NAME).toLowerCase()));
  return juridicosColsCache;
}

/* ============================================================================
   1. PERSONAS JURÍDICAS (clientes_juridicos + actores_comerciales)
   ============================================================================ */
async function queryJuridicos() {
  const [rows] = await pool.query(
    `SELECT cj.*,
            ac.estado_comercial,
            tc.descripcion AS tipo_comercio_nombre,
            c.descripcion AS categoria_nombre,
            e.descripcion AS estado_nombre,
            m.descripcion AS municipio_nombre
     FROM clientes_juridicos cj
     INNER JOIN actores_comerciales ac ON ac.actor_id = cj.actor_id
     LEFT JOIN tipo_comercio tc ON tc.tipo_comercio_id = cj.tipo_comercio_id
     LEFT JOIN categoria c ON c.categoria_id = cj.categoria_id
     LEFT JOIN estado e ON e.estado_id = cj.estado_id
     LEFT JOIN municipio m ON m.municipio_id = cj.municipio_id
     ORDER BY cj.actor_id DESC`
  );

  return rows.map((r) => ({
    ...r,
    logotipo: undefined,
    anu_banner: undefined,
    anunciante_bool: Boolean(r.anunciante),
    verificado_bool: Boolean(r.verificado_kyb),
    anu_notif_bool: Boolean(r.anu_notificaciones),
    hora_desde_corto: toTimeShort(r.anu_hora_aten_desde),
    hora_hasta_corto: toTimeShort(r.anu_hora_aten_hasta),
    estado_slug: toSlug(r.estado_comercial),
  }));
}

async function renderJuridicos(req, res) {
  try {
    const [
      empresas,
      [tiposComercio],
      [tiposAnunciante],
      [categorias],
      [subespecialidades],
      [paises],
      [estados],
      [municipios],
      [zonas],
    ] = await Promise.all([
      queryJuridicos(),
      pool.query(`SELECT tipo_comercio_id, descripcion FROM tipo_comercio ORDER BY descripcion ASC`),
      pool.query(`SELECT anu_tipo_emp_id, descripcion FROM tipo_empresa_anunciante ORDER BY descripcion ASC`),
      pool.query(`SELECT categoria_id, descripcion FROM categoria ORDER BY descripcion ASC`),
      pool.query(`SELECT subespecialidad_id, categoria_id, descripcion FROM subespecialidad ORDER BY descripcion ASC`),
      pool.query(`SELECT pais_id, nombre_pais FROM pais ORDER BY nombre_pais ASC`),
      pool.query(`SELECT estado_id, pais_id, descripcion FROM estado ORDER BY descripcion ASC`),
      pool.query(`SELECT municipio_id, estado_id, descripcion FROM municipio ORDER BY descripcion ASC`),
      pool.query(`SELECT zona_cobertura_id, descripcion FROM zonas_cobertura ORDER BY descripcion ASC`),
    ]);

    return res.render('cruds/personas-juridicas', {
      title: 'Personas Jurídicas | ConstruGuía',
      navItems: buildNav(JURIDICO_NAV, 'personas-juridicas'),
      empresas,
      tiposComercio,
      tiposAnunciante,
      categorias,
      subespecialidades,
      paises,
      estados,
      municipios,
      zonas,
      modalidadesAnunciante: MODALIDADES_ANU,
    });
  } catch (err) {
    console.error('Error renderJuridicos:', err);
    return res.status(500).send('Error cargando Personas Jurídicas.');
  }
}

async function listarJuridicos(req, res) {
  try {
    return res.json({ ok: true, registros: await queryJuridicos() });
  } catch (err) {
    console.error('Error listarJuridicos:', err);
    return res.status(500).json({ ok: false, error: 'Error consultando personas jurídicas.' });
  }
}

function validarJuridico(b) {
  const tipo_identificacion = String(b.tipo_identificacion || 'RIF').toUpperCase();
  const numero_identificacion = String(b.numero_identificacion || '').trim().toUpperCase();
  const razon_social = String(b.razon_social || '').trim();
  const nombre_comercial = String(b.nombre_comercial || '').trim() || razon_social;
  const telefono_corporativo = String(b.telefono_corporativo || '').trim();
  const correo_e = String(b.correo_e || '').trim().toLowerCase();
  const tipo_comercio_id = Number(b.tipo_comercio_id);
  const categoria_id = Number(b.categoria_id);
  const subespecialidad1_id = Number(b.subespecialidad1_id);
  const subespecialidad2_id = Number(b.subespecialidad2_id) > 0 ? Number(b.subespecialidad2_id) : null;
  const subespecialidad3_id = Number(b.subespecialidad3_id) > 0 ? Number(b.subespecialidad3_id) : null;
  const pais_id = Number(b.pais_id);
  const estado_id = Number(b.estado_id);
  const municipio_id = Number(b.municipio_id);
  const zona_cobertura_id = Number(b.zona_cobertura_id) > 0 ? Number(b.zona_cobertura_id) : null;
  const direccion_oficina = String(b.direccion_oficina || '').trim();

  const tag_seo1 = ensureHashTag(b.tag_seo1);
  const tag_seo2 = ensureHashTag(b.tag_seo2);
  const tag_seo3 = ensureHashTag(b.tag_seo3);

  const resena_corp = String(b.resena_corp || '').trim().slice(0, 255) || null;
  const sitio_web = String(b.sitio_web || '').trim().slice(0, 255) || null;
  const sector_construccion = String(b.sector_construccion || '').trim().slice(0, 100) || null;
  const id_ig = String(b.id_ig || '').trim().slice(0, 40) || null;
  const id_tiktok = String(b.id_tiktok || '').trim().slice(0, 40) || null;
  const id_youtube = String(b.id_youtube || '').trim().slice(0, 40) || null;
  const id_linkedin = String(b.id_linkedin || '').trim().slice(0, 40) || null;

  const estado_comercial = String(b.estado_comercial || 'ACTIVO').toUpperCase();
  const verificado_kyb = b.verificado_kyb ? 1 : 0;
  const anunciante = b.anunciante ? 1 : 0;

  const anu_tipo_emp_id = Number(b.anu_tipo_emp_id) > 0 ? Number(b.anu_tipo_emp_id) : null;
  const anu_ano_fund = b.anu_ano_fund ? parseInt(b.anu_ano_fund, 10) : null;
  const anu_ano_func = b.anu_ano_func ? parseInt(b.anu_ano_func, 10) : null;
  const anu_certificaciones = String(b.anu_certificaciones || '').trim().slice(0, 150) || null;
  const anu_modalidad_aten = String(b.anu_modalidad_aten || '').trim() || null;
  const anu_persona_contacto = String(b.anu_persona_contacto || '').trim().slice(0, 60) || null;
  const anu_hora_aten_desde = toSqlTime(b.anu_hora_aten_desde);
  const anu_hora_aten_hasta = toSqlTime(b.anu_hora_aten_hasta);
  const anu_notificaciones = b.anu_notificaciones ? 1 : 0;

  if (!TIPOS_ID_JUR.includes(tipo_identificacion)) return { error: 'Tipo de identificación fiscal inválido.' };
  if (!numero_identificacion || numero_identificacion.length > 30) return { error: 'El número de identificación fiscal es obligatorio.' };
  if (!razon_social || razon_social.length > 180) return { error: 'La razón social es obligatoria (máx. 180 caracteres).' };
  if (!telefono_corporativo || telefono_corporativo.length > 25) return { error: 'El teléfono corporativo es obligatorio.' };
  if (!correo_e || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo_e)) return { error: 'Ingresa un correo electrónico corporativo válido.' };
  if (!Number.isInteger(tipo_comercio_id) || tipo_comercio_id <= 0) return { error: 'Selecciona el tipo de comercio.' };
  if (!Number.isInteger(categoria_id) || categoria_id <= 0) return { error: 'Selecciona una categoría.' };
  if (!Number.isInteger(subespecialidad1_id) || subespecialidad1_id <= 0) return { error: 'Selecciona la subespecialidad principal.' };
  if (!Number.isInteger(pais_id) || pais_id <= 0) return { error: 'Selecciona el país.' };
  if (!Number.isInteger(estado_id) || estado_id <= 0) return { error: 'Selecciona el estado.' };
  if (!Number.isInteger(municipio_id) || municipio_id <= 0) return { error: 'Selecciona el municipio.' };
  if (!direccion_oficina || direccion_oficina.length > 150) return { error: 'La dirección de oficina es obligatoria (máx. 150 caracteres).' };
  if (!tag_seo1) return { error: 'El #Tag principal es obligatorio (ej. #AceroEstructural).' };
  if (!ESTADOS_COMERCIALES.includes(estado_comercial)) return { error: 'Estado comercial inválido.' };

  if (anunciante) {
    if (
      !anu_tipo_emp_id || !anu_ano_fund || !anu_ano_func || !anu_certificaciones ||
      !anu_modalidad_aten || !MODALIDADES_ANU.includes(anu_modalidad_aten) ||
      !anu_persona_contacto || !anu_hora_aten_desde || !anu_hora_aten_hasta
    ) {
      return {
        error: 'Si activas el perfil Anunciante debes completar todos los campos de la sección Anunciante (tipo, años, certificaciones, modalidad, contacto y horario).',
      };
    }
  }

  return {
    estado_comercial,
    row: {
      tipo_identificacion,
      numero_identificacion,
      razon_social,
      nombre_comercial,
      telefono_corporativo,
      tipo_comercio_id,
      resena_corp,
      categoria_id,
      subespecialidad1_id,
      subespecialidad2_id,
      subespecialidad3_id,
      tag_seo1,
      tag_seo2,
      tag_seo3,
      pais_id,
      estado_id,
      municipio_id,
      zona_cobertura_id,
      direccion_oficina,
      termino_privacidad: 1,
      id_ig,
      id_tiktok,
      id_youtube,
      id_linkedin,
      anunciante,
      anu_tipo_emp_id: anunciante ? anu_tipo_emp_id : null,
      anu_ano_fund: anunciante ? anu_ano_fund : null,
      anu_ano_func: anunciante ? anu_ano_func : null,
      anu_certificaciones: anunciante ? anu_certificaciones : null,
      anu_modalidad_aten: anunciante ? anu_modalidad_aten : null,
      anu_persona_contacto: anunciante ? anu_persona_contacto : null,
      anu_hora_aten_desde: anunciante ? anu_hora_aten_desde : null,
      anu_hora_aten_hasta: anunciante ? anu_hora_aten_hasta : null,
      anu_notificaciones: anunciante ? anu_notificaciones : 0,
      sitio_web,
      correo_e,
      sector_construccion,
      verificado_kyb,
    },
  };
}

async function crearJuridico(req, res) {
  const d = validarJuridico(req.body || {});
  if (d.error) return res.status(400).json({ ok: false, error: d.error });

  const allowedCols = await getJuridicosCols();
  const conn = await pool.getConnection();

  try {
    await conn.beginTransaction();

    const codigoPublico = crypto.randomUUID();
    const [actorRes] = await conn.query(
      `INSERT INTO actores_comerciales (tipo_actor, codigo_publico, estado_comercial)
       VALUES ('JURIDICO', ?, ?)`,
      [codigoPublico, d.estado_comercial]
    );
    const actorId = actorRes.insertId;

    const payload = { ...d.row, actor_id: actorId };
    const cols = Object.keys(payload).filter((c) => allowedCols.has(c.toLowerCase()));
    const placeholders = cols.map(() => '?').join(', ');
    const vals = cols.map((c) => payload[c]);

    await conn.query(`INSERT INTO clientes_juridicos (${cols.join(', ')}) VALUES (${placeholders})`, vals);
    await conn.commit();

    return res.status(201).json({
      ok: true,
      actor_id: actorId,
      mensaje: `Empresa registrada correctamente con Actor #${actorId}.`,
    });
  } catch (err) {
    await conn.rollback();
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ ok: false, error: 'Ya existe una empresa con esa identificación fiscal o con ese mismo #Tag.' });
    }
    if (err.code === 'ER_DATA_TOO_LONG') {
      return res.status(400).json({ ok: false, error: `Uno de los campos excede el tamaño permitido en la tabla: ${err.sqlMessage}` });
    }
    console.error('Error crearJuridico:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo registrar la persona jurídica.' });
  } finally {
    conn.release();
  }
}

async function actualizarJuridico(req, res) {
  const actorId = Number(req.params.actorId);
  if (!Number.isInteger(actorId) || actorId <= 0) {
    return res.status(400).json({ ok: false, error: 'ID de actor inválido.' });
  }

  const d = validarJuridico(req.body || {});
  if (d.error) return res.status(400).json({ ok: false, error: d.error });

  const allowedCols = await getJuridicosCols();
  const conn = await pool.getConnection();

  try {
    await conn.beginTransaction();

    await conn.query(
      `UPDATE actores_comerciales SET estado_comercial = ? WHERE actor_id = ?`,
      [d.estado_comercial, actorId]
    );

    const cols = Object.keys(d.row).filter((c) => allowedCols.has(c.toLowerCase()));
    const setSql = cols.map((c) => `${c} = ?`).join(', ');
    const vals = cols.map((c) => d.row[c]);

    const [result] = await conn.query(
      `UPDATE clientes_juridicos SET ${setSql} WHERE actor_id = ?`,
      [...vals, actorId]
    );
    if (!result.affectedRows) {
      await conn.rollback();
      return res.status(404).json({ ok: false, error: 'Persona jurídica no encontrada.' });
    }

    await conn.commit();
    return res.json({ ok: true, mensaje: 'Persona jurídica actualizada correctamente.' });
  } catch (err) {
    await conn.rollback();
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ ok: false, error: 'Esa identificación fiscal o #Tag ya pertenecen a otra empresa.' });
    }
    if (err.code === 'ER_DATA_TOO_LONG') {
      return res.status(400).json({ ok: false, error: `Uno de los campos excede el tamaño permitido: ${err.sqlMessage}` });
    }
    console.error('Error actualizarJuridico:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo actualizar la persona jurídica.' });
  } finally {
    conn.release();
  }
}

async function cambiarKybJuridico(req, res) {
  const actorId = Number(req.params.actorId);
  const verificado = req.body?.verificado_kyb ? 1 : 0;
  if (!Number.isInteger(actorId) || actorId <= 0) {
    return res.status(400).json({ ok: false, error: 'ID inválido.' });
  }

  try {
    const [result] = await pool.query(
      `UPDATE clientes_juridicos SET verificado_kyb = ? WHERE actor_id = ?`,
      [verificado, actorId]
    );
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Empresa no encontrada.' });
    return res.json({ ok: true, mensaje: `Verificación KYB ${verificado ? 'aprobada' : 'removida'}.` });
  } catch (err) {
    console.error('Error cambiarKybJuridico:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo actualizar la verificación KYB.' });
  }
}

async function eliminarJuridico(req, res) {
  const actorId = Number(req.params.actorId);
  if (!Number.isInteger(actorId) || actorId <= 0) {
    return res.status(400).json({ ok: false, error: 'ID inválido.' });
  }

  try {
    const [result] = await pool.query(`DELETE FROM clientes_juridicos WHERE actor_id = ?`, [actorId]);
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Empresa no encontrada.' });
    return res.json({ ok: true, mensaje: 'Empresa eliminada.' });
  } catch (err) {
    if (err.code === 'ER_ROW_IS_REFERENCED_2') {
      return res.status(409).json({
        ok: false,
        error: 'Esta empresa tiene sucursales, tiendas o productos asociados. Cambia su estado comercial a INACTIVO en lugar de eliminarla.',
      });
    }
    console.error('Error eliminarJuridico:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo eliminar la empresa.' });
  }
}

/* ============================================================================
   2. GESTOR DE TICKETS DE CONTÁCTANOS (contacto_solicitudes + seguimiento)
   ============================================================================ */
async function queryTickets() {
  const [rows] = await pool.query(
    `SELECT cs.*,
            cts.codigo_tipo, cts.descripcion AS tipo_solicitud_nombre, cts.area_responsable,
            COALESCE(
              cj.nombre_comercial,
              CONCAT(cn.nombres, ' ', cn.apellidos),
              cs.nombre_apellido,
              'Visitante'
            ) AS remitente_nombre,
            COALESCE(cj.correo_e, cn.correo_e, cs.correo_electronico) AS remitente_correo,
            COALESCE(cj.telefono_corporativo, cn.telefono_movil, cs.telefono_whatsapp) AS remitente_telefono,
            u.nombre_mostrar AS agente_nombre,
            (SELECT COUNT(*) FROM contacto_solicitudes_seguimiento s WHERE s.solicitud_id = cs.solicitud_id) AS total_mensajes
     FROM contacto_solicitudes cs
     INNER JOIN contacto_tipos_solicitud cts ON cts.tipo_solicitud_id = cs.tipo_solicitud_id
     LEFT JOIN clientes_juridicos cj ON cj.actor_id = cs.actor_id
     LEFT JOIN clientes_naturales cn ON cn.actor_id = cs.actor_id
     LEFT JOIN usuarios u ON u.usuario_id = cs.usuario_asignado_id
     ORDER BY cs.solicitud_id DESC`
  );

  return rows.map((r) => ({
    ...r,
    creado_fmt: formatDateTime(r.creado_en),
    sla_fmt: formatDateTime(r.fecha_limite_sla),
    estado_slug: toSlug(r.estado_ticket),
    prio_slug: toSlug(r.prioridad),
    es_cerrado: r.estado_ticket === 'RESUELTO' || r.estado_ticket === 'CERRADO',
  }));
}

async function renderTickets(req, res) {
  try {
    const [tickets, [agentes]] = await Promise.all([
      queryTickets(),
      pool.query(
        `SELECT usuario_id, nombre_mostrar, tipo_usuario
         FROM usuarios
         WHERE estado_cuenta = 'ACTIVO'
         ORDER BY nombre_mostrar ASC`
      ),
    ]);

    return res.render('cruds/contacto-tickets', {
      title: 'Tickets de Contáctanos y Soporte | ConstruGuía',
      navItems: buildNav(CONTACTO_NAV, 'contacto-tickets'),
      tickets,
      agentes,
    });
  } catch (err) {
    console.error('Error renderTickets:', err);
    return res.status(500).send('Error cargando Tickets de Contáctanos.');
  }
}

async function listarTickets(req, res) {
  try {
    return res.json({ ok: true, registros: await queryTickets() });
  } catch (err) {
    console.error('Error listarTickets:', err);
    return res.status(500).json({ ok: false, error: 'Error consultando tickets.' });
  }
}

async function actualizarTicket(req, res) {
  const id = Number(req.params.id);
  const b = req.body || {};
  const estado_ticket = String(b.estado_ticket || '').toUpperCase();
  const prioridad = String(b.prioridad || '').toUpperCase();
  const estatus_registro = String(b.estatus_registro || 'ACTIVO').toUpperCase();
  const usuario_asignado_id = Number(b.usuario_asignado_id) > 0 ? Number(b.usuario_asignado_id) : null;

  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ ok: false, error: 'ID inválido.' });
  if (!ESTADOS_TICKET.includes(estado_ticket)) return res.status(400).json({ ok: false, error: 'Estado de ticket inválido.' });
  if (!PRIORIDADES_TICKET.includes(prioridad)) return res.status(400).json({ ok: false, error: 'Prioridad inválida.' });
  if (!ESTATUS_REG_TICKET.includes(estatus_registro)) return res.status(400).json({ ok: false, error: 'Estatus de registro inválido.' });

  const esCierre = estado_ticket === 'RESUELTO' || estado_ticket === 'CERRADO';
  try {
    const [result] = await pool.query(
      `UPDATE contacto_solicitudes
       SET estado_ticket = ?, prioridad = ?, usuario_asignado_id = ?, estatus_registro = ?,
           fecha_cierre = IF(? = 1, COALESCE(fecha_cierre, NOW()), NULL)
       WHERE solicitud_id = ?`,
      [estado_ticket, prioridad, usuario_asignado_id, estatus_registro, esCierre ? 1 : 0, id]
    );
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Ticket no encontrado.' });
    return res.json({ ok: true, mensaje: 'Ticket actualizado correctamente.' });
  } catch (err) {
    console.error('Error actualizarTicket:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo actualizar el ticket.' });
  }
}

async function listarSeguimientoTicket(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ ok: false, error: 'ID inválido.' });

  try {
    const [rows] = await pool.query(
      `SELECT s.*, u.nombre_mostrar AS agente_nombre
       FROM contacto_solicitudes_seguimiento s
       LEFT JOIN usuarios u ON u.usuario_id = s.usuario_agente_id
       WHERE s.solicitud_id = ?
       ORDER BY s.creado_en ASC, s.seguimiento_id ASC`,
      [id]
    );
    return res.json({
      ok: true,
      mensajes: rows.map((r) => ({ ...r, creado_fmt: formatDateTime(r.creado_en) })),
    });
  } catch (err) {
    console.error('Error listarSeguimientoTicket:', err);
    return res.status(500).json({ ok: false, error: 'Error consultando el historial del ticket.' });
  }
}

async function responderTicket(req, res) {
  const id = Number(req.params.id);
  const b = req.body || {};
  const origen_mensaje = String(b.origen_mensaje || 'AREA_ADMINISTRATIVA').toUpperCase();
  const tipo_interaccion = String(b.tipo_interaccion || 'RESPUESTA_PUBLICA').toUpperCase();
  const mensaje_respuesta = String(b.mensaje_respuesta || '').trim();
  const usuarioSesion = req.usuario || res.locals.usuario || null;
  const usuario_agente_id = Number(b.usuario_agente_id) > 0
    ? Number(b.usuario_agente_id)
    : (Number(usuarioSesion?.usuario_id) > 0 ? Number(usuarioSesion.usuario_id) : null);

  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ ok: false, error: 'ID inválido.' });
  if (!ORIGENES_SEG.includes(origen_mensaje)) return res.status(400).json({ ok: false, error: 'Origen inválido.' });
  if (!TIPOS_INT_SEG.includes(tipo_interaccion)) return res.status(400).json({ ok: false, error: 'Tipo de interacción inválido.' });
  if (!mensaje_respuesta) return res.status(400).json({ ok: false, error: 'Escribe un mensaje de seguimiento.' });

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    await conn.query(
      `INSERT INTO contacto_solicitudes_seguimiento
        (solicitud_id, usuario_agente_id, origen_mensaje, tipo_interaccion, mensaje_respuesta)
       VALUES (?, ?, ?, ?, ?)`,
      [id, usuario_agente_id, origen_mensaje, tipo_interaccion, mensaje_respuesta]
    );

    if (tipo_interaccion === 'RESPUESTA_PUBLICA') {
      await conn.query(
        `UPDATE contacto_solicitudes
         SET fecha_primera_respuesta = COALESCE(fecha_primera_respuesta, NOW())
         WHERE solicitud_id = ?`,
        [id]
      );
    }

    await conn.commit();
    return res.status(201).json({ ok: true, mensaje: 'Seguimiento registrado correctamente.' });
  } catch (err) {
    await conn.rollback();
    console.error('Error responderTicket:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo guardar el seguimiento.' });
  } finally {
    conn.release();
  }
}

module.exports = {
  renderJuridicos, listarJuridicos, crearJuridico, actualizarJuridico, cambiarKybJuridico, eliminarJuridico,
  renderTickets, listarTickets, actualizarTicket, listarSeguimientoTicket, responderTicket,
};
const crypto = require('crypto');
const { pool } = require('../../config/db');

const PIZARRA_NAV = Object.freeze([
  { slug: 'hub', label: '← Hub CRUDs', href: '/cruds' },
  { slug: 'pizarra-solicitudes', label: 'Pizarra Interactiva', href: '/cruds/pizarra-solicitudes' },
  { slug: 'contacto-tipos', label: 'Tipos de Contacto', href: '/cruds/contacto-tipos' },
  { slug: 'contacto-tickets', label: 'Tickets de Soporte', href: '/cruds/contacto-tickets' },
]);

const buildNav = (activoSlug) =>
  PIZARRA_NAV.map((item) => ({ ...item, activo: item.slug === activoSlug }));

const AREAS_CONTACTO = ['TECNICA', 'ADMINISTRATIVA', 'COMERCIAL_AFILIACIONES', 'SOPORTE_OPERACIONES'];
const ESTADOS_PIZARRA = ['CREADA', 'ACTIVA', 'INACTIVA', 'CERRADA'];
const MOTIVOS_CIERRE = ['ATENDIDA_PROVEEDOR', 'CANCELADA_SOLICITANTE', 'EXPIRADA_VIGENCIA', 'MODERACION'];

const pad2 = (n) => String(n).padStart(2, '0');
const toSlug = (v) => String(v || '').toLowerCase().trim().replace(/\s+/g, '_');

const formatDateTime = (val) => {
  if (!val) return '-';
  if (val instanceof Date) {
    return `${val.getFullYear()}-${pad2(val.getMonth() + 1)}-${pad2(val.getDate())} ${pad2(val.getHours())}:${pad2(val.getMinutes())}`;
  }
  return String(val).replace('T', ' ').slice(0, 16);
};

async function queryActoresActivos() {
  const [rows] = await pool.query(
    `SELECT ac.actor_id,
            ac.tipo_actor,
            ac.estado_comercial,
            COALESCE(
              cj.nombre_comercial,
              cj.razon_social,
              CONCAT(cn.nombres, ' ', cn.apellidos),
              u.nombre_mostrar,
              CONCAT('Actor #', ac.actor_id)
            ) AS nombre_actor
     FROM actores_comerciales ac
     LEFT JOIN clientes_juridicos cj ON cj.actor_id = ac.actor_id
     LEFT JOIN clientes_naturales cn ON cn.actor_id = ac.actor_id
     LEFT JOIN usuarios u ON u.actor_id = ac.actor_id
     WHERE ac.tipo_actor IN ('NATURAL', 'JURIDICO')
     GROUP BY ac.actor_id, ac.tipo_actor, ac.estado_comercial, cj.nombre_comercial, cj.razon_social, cn.nombres, cn.apellidos, u.nombre_mostrar
     ORDER BY ac.actor_id DESC`
  );
  return rows;
}

/* ============================================================================
   MOTOR DE MATCHING Y NOTIFICACIONES IN-APP (REPLICA DEL SP EN NODE.JS)
   ============================================================================ */
async function procesarEventoEstadoPizarra(conn, solicitudId) {
  const [[sol]] = await conn.query(
    `SELECT solicitud_id, actor_solicitante_id, categoria_id, subespecialidad_id,
            producto_id, pais_id, estado_id, municipio_id, titulo_sticker, estatus
     FROM pizarra_solicitudes
     WHERE solicitud_id = ? LIMIT 1`,
    [solicitudId]
  );
  if (!sol) return;

  if (sol.estatus === 'ACTIVA') {
    const [[ev]] = await conn.query(
      `SELECT tipo_evento_id, dias_vigencia_default
       FROM notificaciones_tipos_evento
       WHERE codigo_evento = 'SALA_PROVEEDOR_SELECCIONADO' AND estatus = 'ACTIVO'
       LIMIT 1`
    );
    const dias = Number(ev?.dias_vigencia_default) || 10;

    // 1. Jurídicos con el producto exacto disponible en inventario
    if (sol.producto_id) {
      await conn.query(
        `INSERT IGNORE INTO pizarra_solicitudes_proveedores_match
          (solicitud_id, actor_proveedor_id, tipo_actor_proveedor, criterio_seleccion, score_relevancia)
         SELECT DISTINCT ?, pi.actor_id, 'JURIDICO', 'INVENTARIO_PRODUCTO_EXACTO', 100.00
         FROM productos_inventario pi
         INNER JOIN clientes_juridicos cj ON pi.actor_id = cj.actor_id
         INNER JOIN actores_comerciales ac ON cj.actor_id = ac.actor_id
         WHERE pi.producto_id = ?
           AND pi.estatus = 'DISPONIBLE'
           AND ac.estado_comercial = 'ACTIVO'
           AND cj.actor_id <> ?
           AND cj.pais_id = ?
           AND cj.estado_id = ?`,
        [solicitudId, sol.producto_id, sol.actor_solicitante_id, sol.pais_id, sol.estado_id]
      );
    }

    // 2. Jurídicos por categoría, subespecialidad y zona
    await conn.query(
      `INSERT IGNORE INTO pizarra_solicitudes_proveedores_match
        (solicitud_id, actor_proveedor_id, tipo_actor_proveedor, criterio_seleccion, score_relevancia)
       SELECT ?, cj.actor_id, 'JURIDICO',
              IF(cj.municipio_id = ?, 'ESPECIALIDAD_Y_MUNICIPIO', 'ESPECIALIDAD_Y_ESTADO'),
              IF(cj.municipio_id = ?, 95.00, 85.00)
       FROM clientes_juridicos cj
       INNER JOIN actores_comerciales ac ON cj.actor_id = ac.actor_id
       WHERE ac.estado_comercial = 'ACTIVO'
         AND cj.actor_id <> ?
         AND cj.pais_id = ?
         AND cj.estado_id = ?
         AND cj.categoria_id = ?
         AND (cj.subespecialidad1_id = ? OR cj.subespecialidad2_id = ? OR cj.subespecialidad3_id = ?)`,
      [
        solicitudId, sol.municipio_id, sol.municipio_id,
        sol.actor_solicitante_id, sol.pais_id, sol.estado_id, sol.categoria_id,
        sol.subespecialidad_id, sol.subespecialidad_id, sol.subespecialidad_id,
      ]
    );

    // 3. Naturales disponibles por categoría, subespecialidad y zona
    await conn.query(
      `INSERT IGNORE INTO pizarra_solicitudes_proveedores_match
        (solicitud_id, actor_proveedor_id, tipo_actor_proveedor, criterio_seleccion, score_relevancia)
       SELECT ?, cn.actor_id, 'NATURAL',
              IF(cn.municipio_id = ?, 'ESPECIALIDAD_Y_MUNICIPIO', 'ESPECIALIDAD_Y_ESTADO'),
              IF(cn.municipio_id = ?, 90.00, 80.00)
       FROM clientes_naturales cn
       INNER JOIN actores_comerciales ac ON cn.actor_id = ac.actor_id
       WHERE ac.estado_comercial = 'ACTIVO'
         AND cn.disponibilidad = 1
         AND cn.actor_id <> ?
         AND cn.pais_id = ?
         AND cn.estado_id = ?
         AND cn.categoria_id = ?
         AND (cn.subespecialidad1_id = ? OR cn.subespecialidad2_id = ? OR cn.subespecialidad3_id = ?)`,
      [
        solicitudId, sol.municipio_id, sol.municipio_id,
        sol.actor_solicitante_id, sol.pais_id, sol.estado_id, sol.categoria_id,
        sol.subespecialidad_id, sol.subespecialidad_id, sol.subespecialidad_id,
      ]
    );

    // 4. Notificaciones in-app a los proveedores nuevos sin notificar
    if (ev?.tipo_evento_id) {
      const [pendientes] = await conn.query(
        `SELECT match_id, actor_proveedor_id
         FROM pizarra_solicitudes_proveedores_match
         WHERE solicitud_id = ? AND notificacion_activacion_id IS NULL`,
        [solicitudId]
      );
      for (const m of pendientes) {
        const [nRes] = await conn.query(
          `INSERT INTO notificaciones_bandeja (
            codigo_notificacion, tipo_evento_id, actor_receptor_id, actor_emisor_id,
            titulo, mensaje, entidad_origen_tipo, entidad_origen_id,
            url_accion_interna, fecha_inicio_vigencia, fecha_expiracion, estatus_bandeja
          ) VALUES (?, ?, ?, ?, ?, ?, 'SALA_SOLICITUD', ?, ?, NOW(), DATE_ADD(NOW(), INTERVAL ? DAY), 'ACTIVA')`,
          [
            crypto.randomUUID(),
            ev.tipo_evento_id,
            m.actor_proveedor_id,
            sol.actor_solicitante_id,
            '¡Un cliente requiere tus productos/servicios!',
            `Has sido seleccionado para atender la solicitud en Pizarra Interactiva: "${sol.titulo_sticker}".`,
            solicitudId,
            `/cruds/pizarra-solicitudes?id=${solicitudId}`,
            dias,
          ]
        );
        await conn.query(
          `UPDATE pizarra_solicitudes_proveedores_match SET notificacion_activacion_id = ? WHERE match_id = ?`,
          [nRes.insertId, m.match_id]
        );
      }
    }

    await conn.query(
      `UPDATE pizarra_solicitudes
       SET total_proveedores_notificados = (
         SELECT COUNT(*) FROM pizarra_solicitudes_proveedores_match WHERE solicitud_id = ?
       )
       WHERE solicitud_id = ?`,
      [solicitudId, solicitudId]
    );
  } else if (sol.estatus === 'INACTIVA' || sol.estatus === 'CERRADA') {
    const codigoEv = sol.estatus === 'INACTIVA' ? 'SALA_SOLICITUD_INACTIVA' : 'SALA_SOLICITUD_CERRADA';
    const [[ev]] = await conn.query(
      `SELECT tipo_evento_id, dias_vigencia_default
       FROM notificaciones_tipos_evento
       WHERE codigo_evento = ? AND estatus = 'ACTIVO'
       LIMIT 1`,
      [codigoEv]
    );
    if (!ev?.tipo_evento_id) return;

    const dias = Number(ev.dias_vigencia_default) || 7;
    const colNotif = sol.estatus === 'INACTIVA' ? 'notificacion_inactiva_id' : 'notificacion_cierre_id';
    const titulo = sol.estatus === 'INACTIVA'
      ? 'Solicitud pausada en Pizarra Interactiva'
      : 'Solicitud cerrada en Pizarra Interactiva';
    const msg = sol.estatus === 'INACTIVA'
      ? `El solicitante colocó en estado INACTIVA la solicitud "${sol.titulo_sticker}".`
      : `La solicitud "${sol.titulo_sticker}" quedó CERRADA definitivamente por el solicitante.`;

    const [matches] = await conn.query(
      `SELECT match_id, actor_proveedor_id
       FROM pizarra_solicitudes_proveedores_match
       WHERE solicitud_id = ?`,
      [solicitudId]
    );
    for (const m of matches) {
      const [nRes] = await conn.query(
        `INSERT INTO notificaciones_bandeja (
          codigo_notificacion, tipo_evento_id, actor_receptor_id, actor_emisor_id,
          titulo, mensaje, entidad_origen_tipo, entidad_origen_id,
          url_accion_interna, fecha_inicio_vigencia, fecha_expiracion, estatus_bandeja
        ) VALUES (?, ?, ?, ?, ?, ?, 'SALA_SOLICITUD', ?, ?, NOW(), DATE_ADD(NOW(), INTERVAL ? DAY), 'ACTIVA')`,
        [
          crypto.randomUUID(),
          ev.tipo_evento_id,
          m.actor_proveedor_id,
          sol.actor_solicitante_id,
          titulo,
          msg,
          solicitudId,
          `/cruds/pizarra-solicitudes?id=${solicitudId}`,
          dias,
        ]
      );
      await conn.query(
        `UPDATE pizarra_solicitudes_proveedores_match SET ${colNotif} = ? WHERE match_id = ?`,
        [nRes.insertId, m.match_id]
      );
    }
  }
}

/* ============================================================================
   1. PIZARRA INTERACTIVA (pizarra_solicitudes + match + respuestas + historial)
   ============================================================================ */
async function queryStickers() {
  const [rows] = await pool.query(
    `SELECT ps.*,
            c.descripcion AS categoria_nombre,
            s.descripcion AS subespecialidad_nombre,
            pi.nombre_producto AS producto_referencia_nombre,
            p.nombre_pais AS pais_nombre,
            e.descripcion AS estado_nombre,
            m.descripcion AS municipio_nombre,
            ac.tipo_actor AS solicitante_tipo,
            COALESCE(
              CONCAT(cn.nombres, ' ', cn.apellidos),
              cj.nombre_comercial,
              cj.razon_social,
              CONCAT('Actor #', ps.actor_solicitante_id)
            ) AS solicitante_nombre
     FROM pizarra_solicitudes ps
     INNER JOIN actores_comerciales ac ON ac.actor_id = ps.actor_solicitante_id
     INNER JOIN categoria c ON c.categoria_id = ps.categoria_id
     INNER JOIN subespecialidad s ON s.subespecialidad_id = ps.subespecialidad_id
     INNER JOIN pais p ON p.pais_id = ps.pais_id
     INNER JOIN estado e ON e.estado_id = ps.estado_id
     INNER JOIN municipio m ON m.municipio_id = ps.municipio_id
     LEFT JOIN productos_inventario pi ON pi.producto_id = ps.producto_id
     LEFT JOIN clientes_naturales cn ON cn.actor_id = ac.actor_id AND ac.tipo_actor = 'NATURAL'
     LEFT JOIN clientes_juridicos cj ON cj.actor_id = ac.actor_id AND ac.tipo_actor = 'JURIDICO'
     ORDER BY ps.solicitud_id DESC`
  );

  return rows.map((r) => ({
    ...r,
    creado_fmt: formatDateTime(r.creado_en),
    estado_slug: toSlug(r.estatus),
    es_cerrada: r.estatus === 'CERRADA',
    es_activa: r.estatus === 'ACTIVA',
    ubicacion_resumen: `${r.pais_nombre} • ${r.estado_nombre} • ${r.municipio_nombre}`,
    taxonomia_resumen: `${r.categoria_nombre} • ${r.subespecialidad_nombre}`,
  }));
}

async function renderPizarra(req, res) {
  try {
    const [
      stickers,
      actores,
      [categorias],
      [subespecialidades],
      [productos],
      [paises],
      [estados],
      [municipios],
    ] = await Promise.all([
      queryStickers(),
      queryActoresActivos(),
      pool.query(`SELECT categoria_id, descripcion FROM categoria ORDER BY descripcion ASC`),
      pool.query(`SELECT subespecialidad_id, categoria_id, descripcion FROM subespecialidad ORDER BY descripcion ASC`),
      pool.query(`SELECT producto_id, nombre_producto, sku_interno FROM productos_inventario ORDER BY producto_id DESC`),
      pool.query(`SELECT pais_id, nombre_pais FROM pais ORDER BY nombre_pais ASC`),
      pool.query(`SELECT estado_id, pais_id, descripcion FROM estado ORDER BY descripcion ASC`),
      pool.query(`SELECT municipio_id, estado_id, descripcion FROM municipio ORDER BY descripcion ASC`),
    ]);

    return res.render('cruds/pizarra-solicitudes', {
      title: 'Pizarra Interactiva de Solicitudes | ConstruGuía',
      navItems: buildNav('pizarra-solicitudes'),
      stickers,
      actores,
      categorias,
      subespecialidades,
      productos,
      paises,
      estados,
      municipios,
    });
  } catch (err) {
    console.error('Error renderPizarra:', err);
    return res.status(500).send('Error cargando Pizarra Interactiva.');
  }
}

async function listarStickers(req, res) {
  try {
    return res.json({ ok: true, registros: await queryStickers() });
  } catch (err) {
    console.error('Error listarStickers:', err);
    return res.status(500).json({ ok: false, error: 'Error consultando stickers.' });
  }
}

function validarSticker(b) {
  const actor_solicitante_id = Number(b.actor_solicitante_id);
  const tipo_requerimiento = String(b.tipo_requerimiento || 'PRODUCTO').toUpperCase();
  const categoria_id = Number(b.categoria_id);
  const subespecialidad_id = Number(b.subespecialidad_id);
  const producto_id = Number(b.producto_id) > 0 ? Number(b.producto_id) : null;
  const titulo_sticker = String(b.titulo_sticker || '').trim();
  const descripcion_solicitud = String(b.descripcion_solicitud || '').trim();
  const cantidad_condiciones = String(b.cantidad_condiciones || '').trim();
  const color_sticker_ui = /^#[0-9A-Fa-f]{6}$/.test(String(b.color_sticker_ui || '').trim())
    ? String(b.color_sticker_ui).trim().toUpperCase()
    : '#FFF59D';
  const pais_id = Number(b.pais_id);
  const estado_id = Number(b.estado_id);
  const municipio_id = Number(b.municipio_id);

  if (!Number.isInteger(actor_solicitante_id) || actor_solicitante_id <= 0) return { error: 'Selecciona el actor solicitante.' };
  if (!['PRODUCTO', 'SERVICIO'].includes(tipo_requerimiento)) return { error: 'Tipo de requerimiento inválido.' };
  if (!Number.isInteger(categoria_id) || categoria_id <= 0) return { error: 'Selecciona una categoría.' };
  if (!Number.isInteger(subespecialidad_id) || subespecialidad_id <= 0) return { error: 'Selecciona una subespecialidad.' };
  if (!titulo_sticker || titulo_sticker.length > 140) return { error: 'El título del sticker es obligatorio (máx. 140 caracteres).' };
  if (!descripcion_solicitud) return { error: 'La descripción de la solicitud es obligatoria.' };
  if (!cantidad_condiciones || cantidad_condiciones.length > 500) return { error: 'Indica cantidad y condiciones (máx. 500 caracteres).' };
  if (!Number.isInteger(pais_id) || pais_id <= 0) return { error: 'Selecciona el país.' };
  if (!Number.isInteger(estado_id) || estado_id <= 0) return { error: 'Selecciona el estado.' };
  if (!Number.isInteger(municipio_id) || municipio_id <= 0) return { error: 'Selecciona el municipio.' };

  return {
    actor_solicitante_id,
    tipo_requerimiento,
    categoria_id,
    subespecialidad_id,
    producto_id,
    titulo_sticker,
    descripcion_solicitud,
    cantidad_condiciones,
    color_sticker_ui,
    pais_id,
    estado_id,
    municipio_id,
  };
}

async function crearSticker(req, res) {
  const d = validarSticker(req.body || {});
  if (d.error) return res.status(400).json({ ok: false, error: d.error });

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [[actor]] = await conn.query(
      `SELECT tipo_actor, estado_comercial FROM actores_comerciales WHERE actor_id = ? LIMIT 1`,
      [d.actor_solicitante_id]
    );
    if (!actor || !['NATURAL', 'JURIDICO'].includes(actor.tipo_actor)) {
      await conn.rollback();
      return res.status(400).json({ ok: false, error: 'Solo clientes NATURALES o JURÍDICOS registrados pueden crear stickers.' });
    }
    if (actor.estado_comercial !== 'ACTIVO') {
      await conn.rollback();
      return res.status(400).json({ ok: false, error: 'La cuenta del solicitante debe estar ACTIVA para publicar en la Pizarra.' });
    }

    const codigoSticker = `STK-${new Date().getFullYear()}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const [resInsert] = await conn.query(
      `INSERT INTO pizarra_solicitudes (
        codigo_sticker, actor_solicitante_id, tipo_requerimiento,
        categoria_id, subespecialidad_id, producto_id,
        titulo_sticker, descripcion_solicitud, cantidad_condiciones,
        color_sticker_ui, pais_id, estado_id, municipio_id, estatus
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'CREADA')`,
      [
        codigoSticker, d.actor_solicitante_id, d.tipo_requerimiento,
        d.categoria_id, d.subespecialidad_id, d.producto_id,
        d.titulo_sticker, d.descripcion_solicitud, d.cantidad_condiciones,
        d.color_sticker_ui, d.pais_id, d.estado_id, d.municipio_id,
      ]
    );

    const solicitudId = resInsert.insertId;
    await conn.query(
      `INSERT INTO pizarra_solicitudes_historial_estados
        (solicitud_id, estado_anterior, estado_nuevo, actor_cambio_id, observacion, disparar_alertas_proveedores)
       VALUES (?, NULL, 'CREADA', ?, 'Sticker creado en estado CREADA por el usuario', 0)`,
      [solicitudId, d.actor_solicitante_id]
    );

    await conn.commit();
    return res.status(201).json({
      ok: true,
      id: solicitudId,
      codigo_sticker: codigoSticker,
      mensaje: `Sticker ${codigoSticker} creado en estado CREADA. Ahora puedes activarlo para notificar proveedores.`,
    });
  } catch (err) {
    await conn.rollback();
    if (err.errno === 1644) return res.status(400).json({ ok: false, error: err.sqlMessage });
    console.error('Error crearSticker:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo crear el sticker.' });
  } finally {
    conn.release();
  }
}

async function actualizarSticker(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ ok: false, error: 'ID inválido.' });

  const d = validarSticker(req.body || {});
  if (d.error) return res.status(400).json({ ok: false, error: d.error });

  try {
    const [[actual]] = await pool.query(`SELECT estatus FROM pizarra_solicitudes WHERE solicitud_id = ? LIMIT 1`, [id]);
    if (!actual) return res.status(404).json({ ok: false, error: 'Sticker no encontrado.' });
    if (actual.estatus === 'CERRADA') {
      return res.status(400).json({ ok: false, error: 'Un sticker CERRADO es definitivo y no puede modificarse.' });
    }

    await pool.query(
      `UPDATE pizarra_solicitudes
       SET actor_solicitante_id = ?, tipo_requerimiento = ?, categoria_id = ?,
           subespecialidad_id = ?, producto_id = ?, titulo_sticker = ?,
           descripcion_solicitud = ?, cantidad_condiciones = ?, color_sticker_ui = ?,
           pais_id = ?, estado_id = ?, municipio_id = ?
       WHERE solicitud_id = ?`,
      [
        d.actor_solicitante_id, d.tipo_requerimiento, d.categoria_id,
        d.subespecialidad_id, d.producto_id, d.titulo_sticker,
        d.descripcion_solicitud, d.cantidad_condiciones, d.color_sticker_ui,
        d.pais_id, d.estado_id, d.municipio_id, id,
      ]
    );
    return res.json({ ok: true, mensaje: 'Sticker actualizado correctamente.' });
  } catch (err) {
    console.error('Error actualizarSticker:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo actualizar el sticker.' });
  }
}

async function cambiarEstadoSticker(req, res) {
  const id = Number(req.params.id);
  const b = req.body || {};
  const nuevoEstado = String(b.estatus || '').toUpperCase();
  const motivoCierre = b.motivo_cierre ? String(b.motivo_cierre).toUpperCase() : null;
  const proveedorElegido = Number(b.actor_proveedor_elegido_id) > 0 ? Number(b.actor_proveedor_elegido_id) : null;
  const observacion = String(b.observacion || '').trim().slice(0, 255);

  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ ok: false, error: 'ID inválido.' });
  if (!ESTADOS_PIZARRA.includes(nuevoEstado) || nuevoEstado === 'CREADA') {
    return res.status(400).json({ ok: false, error: 'Solo puedes transicionar hacia ACTIVA, INACTIVA o CERRADA.' });
  }
  if (motivoCierre && !MOTIVOS_CIERRE.includes(motivoCierre)) {
    return res.status(400).json({ ok: false, error: 'Motivo de cierre inválido.' });
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [[actual]] = await conn.query(
      `SELECT solicitud_id, estatus, actor_solicitante_id, fecha_primera_activacion
       FROM pizarra_solicitudes WHERE solicitud_id = ? LIMIT 1`,
      [id]
    );
    if (!actual) {
      await conn.rollback();
      return res.status(404).json({ ok: false, error: 'Sticker no encontrado.' });
    }
    if (actual.estatus === 'CERRADA') {
      await conn.rollback();
      return res.status(400).json({ ok: false, error: 'Una solicitud CERRADA es irreversible y no puede cambiar de estado.' });
    }
    if (actual.estatus === nuevoEstado) {
      await conn.rollback();
      return res.status(400).json({ ok: false, error: `El sticker ya se encuentra en estado ${nuevoEstado}.` });
    }

    const sets = ['estatus = ?'];
    const vals = [nuevoEstado];

    if (nuevoEstado === 'ACTIVA') {
      if (!actual.fecha_primera_activacion) sets.push('fecha_primera_activacion = NOW()');
      sets.push('fecha_ultima_activacion = NOW()');
    } else if (nuevoEstado === 'INACTIVA') {
      sets.push('fecha_inactivacion = NOW()');
    } else if (nuevoEstado === 'CERRADA') {
      sets.push('fecha_cierre = NOW()', 'motivo_cierre = ?', 'actor_proveedor_elegido_id = ?');
      vals.push(motivoCierre || 'ATENDIDA_PROVEEDOR', proveedorElegido);
    }

    vals.push(id);
    await conn.query(`UPDATE pizarra_solicitudes SET ${sets.join(', ')} WHERE solicitud_id = ?`, vals);

    await conn.query(
      `INSERT INTO pizarra_solicitudes_historial_estados
        (solicitud_id, estado_anterior, estado_nuevo, actor_cambio_id, observacion, disparar_alertas_proveedores, alertas_procesadas)
       VALUES (?, ?, ?, ?, ?, 1, 1)`,
      [
        id,
        actual.estatus,
        nuevoEstado,
        actual.actor_solicitante_id,
        observacion || `Cambio de estatus: ${actual.estatus} -> ${nuevoEstado}`,
      ]
    );

    await procesarEventoEstadoPizarra(conn, id);
    await conn.commit();

    return res.json({
      ok: true,
      mensaje: `Sticker pasado a ${nuevoEstado} con matching y notificaciones procesadas.`,
    });
  } catch (err) {
    await conn.rollback();
    if (err.errno === 1644) return res.status(400).json({ ok: false, error: err.sqlMessage });
    console.error('Error cambiarEstadoSticker:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo cambiar el estado del sticker.' });
  } finally {
    conn.release();
  }
}

async function obtenerDetalleSticker(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ ok: false, error: 'ID inválido.' });

  try {
    const [[matches], [respuestas], [historial]] = await Promise.all([
      pool.query(
        `SELECT m.*,
                COALESCE(
                  cj.nombre_comercial, cj.razon_social,
                  CONCAT(cn.nombres, ' ', cn.apellidos),
                  CONCAT('Actor #', m.actor_proveedor_id)
                ) AS proveedor_nombre,
                COALESCE(
                  CONCAT(cj.tipo_identificacion, '-', cj.numero_identificacion),
                  cn.profesion_oficio,
                  ''
                ) AS proveedor_identificador,
                COALESCE(cj.verificado_kyb, 0) AS verificado_kyb
         FROM pizarra_solicitudes_proveedores_match m
         LEFT JOIN clientes_juridicos cj ON cj.actor_id = m.actor_proveedor_id
         LEFT JOIN clientes_naturales cn ON cn.actor_id = m.actor_proveedor_id
         WHERE m.solicitud_id = ?
         ORDER BY m.score_relevancia DESC, m.match_id ASC`,
        [id]
      ),
      pool.query(
        `SELECT r.*,
                COALESCE(
                  cj.nombre_comercial, cj.razon_social,
                  CONCAT(cn.nombres, ' ', cn.apellidos),
                  CONCAT('Actor #', r.actor_proveedor_id)
                ) AS proveedor_nombre
         FROM pizarra_solicitudes_respuestas r
         LEFT JOIN clientes_juridicos cj ON cj.actor_id = r.actor_proveedor_id
         LEFT JOIN clientes_naturales cn ON cn.actor_id = r.actor_proveedor_id
         WHERE r.solicitud_id = ?
         ORDER BY r.creado_en DESC`,
        [id]
      ),
      pool.query(
        `SELECT h.*
         FROM pizarra_solicitudes_historial_estados h
         WHERE h.solicitud_id = ?
         ORDER BY h.creado_en DESC, h.historial_id DESC`,
        [id]
      ),
    ]);

    return res.json({
      ok: true,
      matches: matches.map((m) => ({ ...m, verificado_bool: Boolean(m.verificado_kyb) })),
      respuestas: respuestas.map((r) => ({
        ...r,
        precio_fmt: r.precio_referencial_dolar ? Number(r.precio_referencial_dolar).toFixed(2) : '',
        creado_fmt: formatDateTime(r.creado_en),
      })),
      historial: historial.map((h) => ({ ...h, creado_fmt: formatDateTime(h.creado_en) })),
    });
  } catch (err) {
    console.error('Error obtenerDetalleSticker:', err);
    return res.status(500).json({ ok: false, error: 'Error consultando detalle del sticker.' });
  }
}

async function crearRespuestaSticker(req, res) {
  const id = Number(req.params.id);
  const b = req.body || {};
  const actor_proveedor_id = Number(b.actor_proveedor_id);
  const mensaje_respuesta = String(b.mensaje_respuesta || '').trim();
  const precioRaw = b.precio_referencial_dolar !== '' && b.precio_referencial_dolar !== null && b.precio_referencial_dolar !== undefined
    ? Number(b.precio_referencial_dolar)
    : null;
  const tiempo_entrega = String(b.tiempo_entrega || '').trim().slice(0, 80) || null;

  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ ok: false, error: 'ID inválido.' });
  if (!Number.isInteger(actor_proveedor_id) || actor_proveedor_id <= 0) return { error: 'Selecciona el proveedor.' };
  if (!mensaje_respuesta) return res.status(400).json({ ok: false, error: 'Escribe el detalle de la cotización o respuesta.' });
  if (precioRaw !== null && (!Number.isFinite(precioRaw) || precioRaw < 0)) {
    return res.status(400).json({ ok: false, error: 'El precio referencial debe ser un número válido.' });
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [[sol]] = await conn.query(
      `SELECT actor_solicitante_id, titulo_sticker, estatus FROM pizarra_solicitudes WHERE solicitud_id = ? LIMIT 1`,
      [id]
    );
    if (!sol) {
      await conn.rollback();
      return res.status(404).json({ ok: false, error: 'Sticker no encontrado.' });
    }
    if (sol.estatus === 'CERRADA') {
      await conn.rollback();
      return res.status(400).json({ ok: false, error: 'No se pueden enviar respuestas a un sticker cerrado.' });
    }

    let notifId = null;
    const [[ev]] = await conn.query(
      `SELECT tipo_evento_id, dias_vigencia_default
       FROM notificaciones_tipos_evento
       WHERE codigo_evento = 'SALA_RESPUESTA_PROVEEDOR' AND estatus = 'ACTIVO'
       LIMIT 1`
    );
    if (ev?.tipo_evento_id) {
      const [nRes] = await conn.query(
        `INSERT INTO notificaciones_bandeja (
          codigo_notificacion, tipo_evento_id, actor_receptor_id, actor_emisor_id,
          titulo, mensaje, entidad_origen_tipo, entidad_origen_id,
          url_accion_interna, fecha_inicio_vigencia, fecha_expiracion, estatus_bandeja
        ) VALUES (?, ?, ?, ?, ?, ?, 'SALA_OFERTA', ?, ?, NOW(), DATE_ADD(NOW(), INTERVAL ? DAY), 'ACTIVA')`,
        [
          crypto.randomUUID(),
          ev.tipo_evento_id,
          sol.actor_solicitante_id,
          actor_proveedor_id,
          'Un proveedor respondió tu solicitud',
          `Tienes una nueva respuesta en la Pizarra Interactiva para "${sol.titulo_sticker}".`,
          id,
          `/cruds/pizarra-solicitudes?id=${id}`,
          Number(ev.dias_vigencia_default) || 15,
        ]
      );
      notifId = nRes.insertId;
    }

    await conn.query(
      `INSERT INTO pizarra_solicitudes_respuestas (
        solicitud_id, actor_proveedor_id, mensaje_respuesta,
        precio_referencial_dolar, tiempo_entrega, notificacion_solicitante_id
      ) VALUES (?, ?, ?, ?, ?, ?)`,
      [id, actor_proveedor_id, mensaje_respuesta, precioRaw, tiempo_entrega, notifId]
    );

    await conn.query(
      `UPDATE pizarra_solicitudes
       SET total_respuestas_recibidas = (
         SELECT COUNT(*) FROM pizarra_solicitudes_respuestas WHERE solicitud_id = ?
       )
       WHERE solicitud_id = ?`,
      [id, id]
    );

    await conn.query(
      `UPDATE pizarra_solicitudes_proveedores_match
       SET estado_atencion = 'RESPONDIDO'
       WHERE solicitud_id = ? AND actor_proveedor_id = ?`,
      [id, actor_proveedor_id]
    );

    await conn.commit();
    return res.status(201).json({ ok: true, mensaje: 'Respuesta / cotización registrada y notificada al solicitante.' });
  } catch (err) {
    await conn.rollback();
    console.error('Error crearRespuestaSticker:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo registrar la respuesta.' });
  } finally {
    conn.release();
  }
}

/* ============================================================================
   2. TIPOS DE SOLICITUD DE CONTACTO (contacto_tipos_solicitud)
   ============================================================================ */
async function queryTiposContacto() {
  const [rows] = await pool.query(
    `SELECT * FROM contacto_tipos_solicitud ORDER BY orden_visualizacion ASC, tipo_solicitud_id ASC`
  );
  return rows.map((r) => ({
    ...r,
    es_activo: r.estatus === 'ACTIVO',
    estado_slug: toSlug(r.estatus),
    creado_fmt: formatDateTime(r.creado_en),
    actualizado_fmt: formatDateTime(r.actualizado_en),
  }));
}

async function renderTiposContacto(req, res) {
  try {
    const tipos = await queryTiposContacto();
    return res.render('cruds/contacto-tipos', {
      title: 'Tipos de Solicitud de Contacto | ConstruGuía',
      navItems: buildNav('contacto-tipos'),
      tipos,
    });
  } catch (err) {
    console.error('Error renderTiposContacto:', err);
    return res.status(500).send('Error cargando Tipos de Solicitud de Contacto.');
  }
}

async function listarTiposContacto(req, res) {
  try {
    return res.json({ ok: true, registros: await queryTiposContacto() });
  } catch (err) {
    console.error('Error listarTiposContacto:', err);
    return res.status(500).json({ ok: false, error: 'Error consultando tipos de contacto.' });
  }
}

function validarTipoContacto(b) {
  const codigo_tipo = String(b.codigo_tipo || '').trim().toUpperCase().replace(/\s+/g, '_');
  const descripcion = String(b.descripcion || '').trim();
  const area_responsable = String(b.area_responsable || '').toUpperCase();
  const email_destino_area = String(b.email_destino_area || '').trim().toLowerCase();
  const sla_respuesta_horas = parseInt(b.sla_respuesta_horas, 10);
  const orden_visualizacion = parseInt(b.orden_visualizacion, 10);
  const estatus = String(b.estatus || 'ACTIVO').toUpperCase();

  if (!codigo_tipo || codigo_tipo.length > 40) return { error: 'El código es obligatorio (máx. 40 caracteres).' };
  if (!descripcion || descripcion.length > 80) return { error: 'La descripción es obligatoria (máx. 80 caracteres).' };
  if (!AREAS_CONTACTO.includes(area_responsable)) return { error: 'Área responsable inválida.' };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email_destino_area)) return { error: 'Ingresa un correo destino válido.' };
  if (!Number.isInteger(sla_respuesta_horas) || sla_respuesta_horas < 1) return { error: 'El SLA debe ser de al menos 1 hora.' };
  if (!Number.isInteger(orden_visualizacion) || orden_visualizacion < 1 || orden_visualizacion > 255) {
    return { error: 'El orden debe estar entre 1 y 255.' };
  }
  if (!['ACTIVO', 'INACTIVO'].includes(estatus)) return { error: 'Estatus inválido.' };

  return {
    codigo_tipo,
    descripcion,
    area_responsable,
    email_destino_area,
    sla_respuesta_horas,
    orden_visualizacion,
    estatus,
  };
}

async function crearTipoContacto(req, res) {
  const d = validarTipoContacto(req.body || {});
  if (d.error) return res.status(400).json({ ok: false, error: d.error });

  try {
    const [result] = await pool.query(
      `INSERT INTO contacto_tipos_solicitud (
        codigo_tipo, descripcion, area_responsable, email_destino_area,
        sla_respuesta_horas, orden_visualizacion, estatus
      ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        d.codigo_tipo, d.descripcion, d.area_responsable, d.email_destino_area,
        d.sla_respuesta_horas, d.orden_visualizacion, d.estatus,
      ]
    );
    return res.status(201).json({ ok: true, id: result.insertId, mensaje: 'Tipo de solicitud creado correctamente.' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ ok: false, error: 'Ya existe un tipo de solicitud con ese código.' });
    }
    console.error('Error crearTipoContacto:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo crear el tipo de solicitud.' });
  }
}

async function actualizarTipoContacto(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ ok: false, error: 'ID inválido.' });

  const d = validarTipoContacto(req.body || {});
  if (d.error) return res.status(400).json({ ok: false, error: d.error });

  try {
    const [result] = await pool.query(
      `UPDATE contacto_tipos_solicitud
       SET codigo_tipo = ?, descripcion = ?, area_responsable = ?,
           email_destino_area = ?, sla_respuesta_horas = ?,
           orden_visualizacion = ?, estatus = ?
       WHERE tipo_solicitud_id = ?`,
      [
        d.codigo_tipo, d.descripcion, d.area_responsable,
        d.email_destino_area, d.sla_respuesta_horas,
        d.orden_visualizacion, d.estatus, id,
      ]
    );
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Tipo de solicitud no encontrado.' });
    return res.json({ ok: true, mensaje: 'Tipo de solicitud actualizado correctamente.' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ ok: false, error: 'Ya existe otro tipo de solicitud con ese código.' });
    }
    console.error('Error actualizarTipoContacto:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo actualizar.' });
  }
}

async function cambiarEstadoTipoContacto(req, res) {
  const id = Number(req.params.id);
  const estatus = String(req.body?.estatus || '').toUpperCase();
  if (!Number.isInteger(id) || !['ACTIVO', 'INACTIVO'].includes(estatus)) {
    return res.status(400).json({ ok: false, error: 'Parámetros inválidos.' });
  }

  try {
    const [result] = await pool.query(
      `UPDATE contacto_tipos_solicitud SET estatus = ? WHERE tipo_solicitud_id = ?`,
      [estatus, id]
    );
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Registro no encontrado.' });
    return res.json({ ok: true, mensaje: `Tipo de solicitud marcado como ${estatus}.` });
  } catch (err) {
    console.error('Error cambiarEstadoTipoContacto:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo cambiar el estatus.' });
  }
}

async function eliminarTipoContacto(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ ok: false, error: 'ID inválido.' });

  try {
    const [result] = await pool.query(`DELETE FROM contacto_tipos_solicitud WHERE tipo_solicitud_id = ?`, [id]);
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Registro no encontrado.' });
    return res.json({ ok: true, mensaje: 'Tipo de solicitud eliminado.' });
  } catch (err) {
    if (err.code === 'ER_ROW_IS_REFERENCED_2') {
      return res.status(409).json({ ok: false, error: 'Existen tickets asociados a este tipo. Inactívalo en su lugar.' });
    }
    console.error('Error eliminarTipoContacto:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo eliminar.' });
  }
}

module.exports = {
  renderPizarra, listarStickers, crearSticker, actualizarSticker, cambiarEstadoSticker,
  obtenerDetalleSticker, crearRespuestaSticker,
  renderTiposContacto, listarTiposContacto, crearTipoContacto, actualizarTipoContacto, cambiarEstadoTipoContacto, eliminarTipoContacto,
};
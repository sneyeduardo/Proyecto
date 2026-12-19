const crypto = require('crypto');
const { pool } = require('../../config/db');

const FAV_NAV = Object.freeze([
  { slug: 'hub', label: '← Hub CRUDs', href: '/cruds' },
  { slug: 'fav-reglas', label: 'Reglas del Sistema', href: '/cruds/fav-reglas' },
  { slug: 'fav-config-actor', label: 'Configuración por Actor', href: '/cruds/fav-config-actor' },
  { slug: 'fav-listas', label: 'Listas de Favoritos', href: '/cruds/fav-listas' },
  { slug: 'fav-items', label: 'Ítems Favoritos', href: '/cruds/fav-items' },
  { slug: 'fav-panel', label: 'Panel Vertical', href: '/cruds/fav-panel' },
]);

const buildNav = (activoSlug) =>
  FAV_NAV.map((item) => ({ ...item, activo: item.slug === activoSlug }));

const pad2 = (n) => String(n).padStart(2, '0');
const toSlug = (v) => String(v || '').toLowerCase().trim().replace(/\s+/g, '_');

const formatDateTime = (val) => {
  if (!val) return '-';
  if (val instanceof Date) {
    return `${val.getFullYear()}-${pad2(val.getMonth() + 1)}-${pad2(val.getDate())} ${pad2(val.getHours())}:${pad2(val.getMinutes())}`;
  }
  return String(val).replace('T', ' ').slice(0, 16);
};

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

async function queryProductosActivos() {
  const [rows] = await pool.query(
    `SELECT producto_id, nombre_producto, sku_interno,
            COALESCE(precio_oferta_dolar, precio_dolar) AS precio_vigente
     FROM productos_inventario
     ORDER BY producto_id DESC`
  );
  return rows.map((r) => ({
    ...r,
    precio_vigente_fmt: Number(r.precio_vigente || 0).toFixed(4),
  }));
}

async function recalcularTotalItemsLista(conn, listaId) {
  if (!listaId) return;
  await conn.query(
    `UPDATE favoritos_listas
     SET total_items_activos = (
       SELECT COUNT(*)
       FROM favoritos_items
       WHERE lista_id = ? AND estatus = 'ACTIVO'
     )
     WHERE lista_id = ?`,
    [listaId, listaId]
  );
}

/* ============================================================================
   1. REGLAS DEL SISTEMA DE FAVORITOS (favoritos_reglas_sistema)
   ============================================================================ */
async function queryReglas() {
  const [rows] = await pool.query(
    `SELECT * FROM favoritos_reglas_sistema ORDER BY regla_id ASC`
  );
  return rows.map((r) => ({
    ...r,
    porcentaje_fmt: Number(r.porcentaje_min_bajada_precio || 0).toFixed(2),
    compartidas_bool: Boolean(r.permitir_listas_compartidas),
    es_activo: r.estatus === 'ACTIVO',
    estado_slug: toSlug(r.estatus),
    actualizado_fmt: formatDateTime(r.actualizado_en),
  }));
}

async function renderReglas(req, res) {
  try {
    const reglas = await queryReglas();
    return res.render('cruds/fav-reglas', {
      title: 'Reglas de Favoritos | ConstruGuía',
      navItems: buildNav('fav-reglas'),
      reglas,
    });
  } catch (err) {
    console.error('Error renderReglas:', err);
    return res.status(500).send('Error cargando Reglas de Favoritos.');
  }
}

async function listarReglas(req, res) {
  try {
    return res.json({ ok: true, registros: await queryReglas() });
  } catch (err) {
    console.error('Error listarReglas:', err);
    return res.status(500).json({ ok: false, error: 'Error consultando reglas.' });
  }
}

function validarRegla(b) {
  const max_listas_plan_gratis = parseInt(b.max_listas_plan_gratis, 10);
  const max_listas_plan_pago = parseInt(b.max_listas_plan_pago, 10);
  const max_items_por_lista = parseInt(b.max_items_por_lista, 10);
  const porcentaje_min_bajada_precio = Number(b.porcentaje_min_bajada_precio);
  const dias_retencion_inactivos = parseInt(b.dias_retencion_inactivos, 10);
  const permitir_listas_compartidas = b.permitir_listas_compartidas ? 1 : 0;
  const estatus = String(b.estatus || 'ACTIVO').toUpperCase();

  if (!Number.isInteger(max_listas_plan_gratis) || max_listas_plan_gratis < 0) {
    return { error: 'El límite de listas para plan gratuito debe ser 0 o mayor.' };
  }
  if (!Number.isInteger(max_listas_plan_pago) || max_listas_plan_pago < 0) {
    return { error: 'El límite de listas para plan pago debe ser 0 o mayor.' };
  }
  if (!Number.isInteger(max_items_por_lista) || max_items_por_lista < 1) {
    return { error: 'El máximo de ítems por lista debe ser al menos 1.' };
  }
  if (!Number.isFinite(porcentaje_min_bajada_precio) || porcentaje_min_bajada_precio < 0.01 || porcentaje_min_bajada_precio > 99.99) {
    return { error: 'El % mínimo de bajada de precio debe estar entre 0.01 y 99.99.' };
  }
  if (!Number.isInteger(dias_retencion_inactivos) || dias_retencion_inactivos < 0) {
    return { error: 'Los días de retención de inactivos deben ser 0 o mayor.' };
  }
  if (!['ACTIVO', 'INACTIVO'].includes(estatus)) return { error: 'Estatus inválido.' };

  return {
    max_listas_plan_gratis,
    max_listas_plan_pago,
    max_items_por_lista,
    porcentaje_min_bajada_precio,
    dias_retencion_inactivos,
    permitir_listas_compartidas,
    estatus,
  };
}

async function crearRegla(req, res) {
  const d = validarRegla(req.body || {});
  if (d.error) return res.status(400).json({ ok: false, error: d.error });

  try {
    const [result] = await pool.query(
      `INSERT INTO favoritos_reglas_sistema (
        max_listas_plan_gratis, max_listas_plan_pago, max_items_por_lista,
        porcentaje_min_bajada_precio, dias_retencion_inactivos,
        permitir_listas_compartidas, estatus
      ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        d.max_listas_plan_gratis, d.max_listas_plan_pago, d.max_items_por_lista,
        d.porcentaje_min_bajada_precio, d.dias_retencion_inactivos,
        d.permitir_listas_compartidas, d.estatus,
      ]
    );
    return res.status(201).json({ ok: true, id: result.insertId, mensaje: 'Regla registrada correctamente.' });
  } catch (err) {
    console.error('Error crearRegla:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo registrar la regla.' });
  }
}

async function actualizarRegla(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ ok: false, error: 'ID inválido.' });

  const d = validarRegla(req.body || {});
  if (d.error) return res.status(400).json({ ok: false, error: d.error });

  try {
    const [result] = await pool.query(
      `UPDATE favoritos_reglas_sistema
       SET max_listas_plan_gratis = ?, max_listas_plan_pago = ?, max_items_por_lista = ?,
           porcentaje_min_bajada_precio = ?, dias_retencion_inactivos = ?,
           permitir_listas_compartidas = ?, estatus = ?
       WHERE regla_id = ?`,
      [
        d.max_listas_plan_gratis, d.max_listas_plan_pago, d.max_items_por_lista,
        d.porcentaje_min_bajada_precio, d.dias_retencion_inactivos,
        d.permitir_listas_compartidas, d.estatus, id,
      ]
    );
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Regla no encontrada.' });
    return res.json({ ok: true, mensaje: 'Regla actualizada correctamente.' });
  } catch (err) {
    console.error('Error actualizarRegla:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo actualizar la regla.' });
  }
}

async function cambiarEstadoRegla(req, res) {
  const id = Number(req.params.id);
  const estatus = String(req.body?.estatus || '').toUpperCase();
  if (!Number.isInteger(id) || !['ACTIVO', 'INACTIVO'].includes(estatus)) {
    return res.status(400).json({ ok: false, error: 'Parámetros inválidos.' });
  }

  try {
    const [result] = await pool.query(
      `UPDATE favoritos_reglas_sistema SET estatus = ? WHERE regla_id = ?`,
      [estatus, id]
    );
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Regla no encontrada.' });
    return res.json({ ok: true, mensaje: `Regla marcada como ${estatus}.` });
  } catch (err) {
    console.error('Error cambiarEstadoRegla:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo cambiar el estatus.' });
  }
}

async function eliminarRegla(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ ok: false, error: 'ID inválido.' });

  try {
    const [result] = await pool.query(`DELETE FROM favoritos_reglas_sistema WHERE regla_id = ?`, [id]);
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Regla no encontrada.' });
    return res.json({ ok: true, mensaje: 'Regla eliminada.' });
  } catch (err) {
    console.error('Error eliminarRegla:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo eliminar la regla.' });
  }
}

/* ============================================================================
   2. CONFIGURACIÓN POR ACTOR (favoritos_configuracion_actor)
   ============================================================================ */
async function queryConfigActores() {
  const [rows] = await pool.query(
    `SELECT fca.*,
            ac.tipo_actor,
            COALESCE(
              cj.razon_social,
              CONCAT(cn.nombres, ' ', cn.apellidos),
              u.nombre_mostrar,
              CONCAT('Actor #', fca.actor_id)
            ) AS actor_nombre
     FROM favoritos_configuracion_actor fca
     INNER JOIN actores_comerciales ac ON ac.actor_id = fca.actor_id
     LEFT JOIN clientes_juridicos cj ON cj.actor_id = fca.actor_id
     LEFT JOIN clientes_naturales cn ON cn.actor_id = fca.actor_id
     LEFT JOIN usuarios u ON u.actor_id = fca.actor_id
     GROUP BY fca.actor_id, ac.tipo_actor, cj.razon_social, cn.nombres, cn.apellidos, u.nombre_mostrar
     ORDER BY fca.actualizado_en DESC`
  );
  return rows.map((r) => ({
    ...r,
    alerta_precio_bool: Boolean(r.alertar_bajada_precio),
    reposicion_bool: Boolean(r.alertar_reposicion_stock),
    pocas_bool: Boolean(r.alertar_pocas_unidades),
    privada_bool: Boolean(r.lista_defecto_privada),
    porcentaje_fmt: Number(r.porcentaje_descuento_alerta || 0).toFixed(2),
    actualizado_fmt: formatDateTime(r.actualizado_en),
  }));
}

async function renderConfigActor(req, res) {
  try {
    const [configuraciones, actores] = await Promise.all([
      queryConfigActores(),
      queryActoresLegibles(),
    ]);
    return res.render('cruds/fav-config-actor', {
      title: 'Configuración de Favoritos por Actor | ConstruGuía',
      navItems: buildNav('fav-config-actor'),
      configuraciones,
      actores,
    });
  } catch (err) {
    console.error('Error renderConfigActor:', err);
    return res.status(500).send('Error cargando Configuración de Favoritos por Actor.');
  }
}

async function listarConfigActor(req, res) {
  try {
    return res.json({ ok: true, registros: await queryConfigActores() });
  } catch (err) {
    console.error('Error listarConfigActor:', err);
    return res.status(500).json({ ok: false, error: 'Error consultando configuraciones.' });
  }
}

async function guardarConfigActor(req, res) {
  const b = req.body || {};
  const actor_id = Number(b.actor_id);
  const alertar_bajada_precio = b.alertar_bajada_precio ? 1 : 0;
  const porcentaje_descuento_alerta = Number(b.porcentaje_descuento_alerta);
  const alertar_reposicion_stock = b.alertar_reposicion_stock ? 1 : 0;
  const alertar_pocas_unidades = b.alertar_pocas_unidades ? 1 : 0;
  const lista_defecto_privada = b.lista_defecto_privada ? 1 : 0;

  if (!Number.isInteger(actor_id) || actor_id <= 0) {
    return res.status(400).json({ ok: false, error: 'Debes seleccionar un usuario / actor.' });
  }
  if (!Number.isFinite(porcentaje_descuento_alerta) || porcentaje_descuento_alerta < 1 || porcentaje_descuento_alerta > 90) {
    return res.status(400).json({ ok: false, error: 'El porcentaje de alerta debe estar entre 1.00% y 90.00%.' });
  }

  try {
    await pool.query(
      `INSERT INTO favoritos_configuracion_actor (
        actor_id, alertar_bajada_precio, porcentaje_descuento_alerta,
        alertar_reposicion_stock, alertar_pocas_unidades, lista_defecto_privada
      ) VALUES (?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        alertar_bajada_precio = VALUES(alertar_bajada_precio),
        porcentaje_descuento_alerta = VALUES(porcentaje_descuento_alerta),
        alertar_reposicion_stock = VALUES(alertar_reposicion_stock),
        alertar_pocas_unidades = VALUES(alertar_pocas_unidades),
        lista_defecto_privada = VALUES(lista_defecto_privada)`,
      [
        actor_id, alertar_bajada_precio, porcentaje_descuento_alerta,
        alertar_reposicion_stock, alertar_pocas_unidades, lista_defecto_privada,
      ]
    );
    return res.status(201).json({ ok: true, mensaje: 'Configuración por actor guardada correctamente.' });
  } catch (err) {
    console.error('Error guardarConfigActor:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo guardar la configuración.' });
  }
}

async function restablecerConfigActor(req, res) {
  const actorId = Number(req.params.actorId);
  if (!Number.isInteger(actorId) || actorId <= 0) {
    return res.status(400).json({ ok: false, error: 'ID inválido.' });
  }

  try {
    const [result] = await pool.query(
      `UPDATE favoritos_configuracion_actor
       SET alertar_bajada_precio = 1,
           porcentaje_descuento_alerta = 5.00,
           alertar_reposicion_stock = 1,
           alertar_pocas_unidades = 1,
           lista_defecto_privada = 1
       WHERE actor_id = ?`,
      [actorId]
    );
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Configuración no encontrada.' });
    return res.json({ ok: true, mensaje: 'Configuración restablecida a los valores predeterminados.' });
  } catch (err) {
    console.error('Error restablecerConfigActor:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo restablecer la configuración.' });
  }
}

async function eliminarConfigActor(req, res) {
  const actorId = Number(req.params.actorId);
  if (!Number.isInteger(actorId) || actorId <= 0) {
    return res.status(400).json({ ok: false, error: 'ID inválido.' });
  }

  try {
    const [result] = await pool.query(`DELETE FROM favoritos_configuracion_actor WHERE actor_id = ?`, [actorId]);
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Configuración no encontrada.' });
    return res.json({ ok: true, mensaje: 'Configuración eliminada.' });
  } catch (err) {
    console.error('Error eliminarConfigActor:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo eliminar la configuración.' });
  }
}

/* ============================================================================
   3. LISTAS DE FAVORITOS (favoritos_listas)
   ============================================================================ */
async function queryListas() {
  const [rows] = await pool.query(
    `SELECT fl.*,
            ac.tipo_actor,
            COALESCE(
              cj.razon_social,
              CONCAT(cn.nombres, ' ', cn.apellidos),
              u.nombre_mostrar,
              CONCAT('Actor #', fl.actor_id)
            ) AS propietario_nombre
     FROM favoritos_listas fl
     INNER JOIN actores_comerciales ac ON ac.actor_id = fl.actor_id
     LEFT JOIN clientes_juridicos cj ON cj.actor_id = fl.actor_id
     LEFT JOIN clientes_naturales cn ON cn.actor_id = fl.actor_id
     LEFT JOIN usuarios u ON u.actor_id = fl.actor_id
     GROUP BY fl.lista_id, ac.tipo_actor, cj.razon_social, cn.nombres, cn.apellidos, u.nombre_mostrar
     ORDER BY fl.lista_id DESC`
  );
  return rows.map((r) => ({
    ...r,
    default_bool: Boolean(r.es_lista_default),
    es_compartida: r.visibilidad === 'COMPARTIDA_ENLACE',
    es_activo: r.estatus === 'ACTIVO',
    estado_slug: toSlug(r.estatus),
    actualizado_fmt: formatDateTime(r.actualizado_en),
  }));
}

async function renderListas(req, res) {
  try {
    const [listas, actores] = await Promise.all([queryListas(), queryActoresLegibles()]);
    return res.render('cruds/fav-listas', {
      title: 'Listas de Favoritos | ConstruGuía',
      navItems: buildNav('fav-listas'),
      listas,
      actores,
    });
  } catch (err) {
    console.error('Error renderListas:', err);
    return res.status(500).send('Error cargando Listas de Favoritos.');
  }
}

async function listarListas(req, res) {
  try {
    return res.json({ ok: true, registros: await queryListas() });
  } catch (err) {
    console.error('Error listarListas:', err);
    return res.status(500).json({ ok: false, error: 'Error consultando listas.' });
  }
}

function validarLista(b) {
  const actor_id = Number(b.actor_id);
  const nombre_lista = String(b.nombre_lista || '').trim();
  const descripcion_lista = String(b.descripcion_lista || '').trim() || null;
  const es_lista_default = b.es_lista_default ? 1 : 0;
  const visibilidad = String(b.visibilidad || 'PRIVADA').toUpperCase();
  const estatus = String(b.estatus || 'ACTIVO').toUpperCase();
  const rawCode = String(b.codigo_compartir || '').trim();

  if (!Number.isInteger(actor_id) || actor_id <= 0) return { error: 'Debes seleccionar el propietario.' };
  if (!nombre_lista || nombre_lista.length > 100) return { error: 'Nombre de lista obligatorio (máx. 100 caracteres).' };
  if (!['PRIVADA', 'COMPARTIDA_ENLACE'].includes(visibilidad)) return { error: 'Visibilidad inválida.' };
  if (!['ACTIVO', 'ARCHIVADO'].includes(estatus)) return { error: 'Estatus inválido.' };

  const codigo_compartir = visibilidad === 'COMPARTIDA_ENLACE'
    ? (rawCode.length === 36 ? rawCode : crypto.randomUUID())
    : null;

  return {
    actor_id,
    nombre_lista,
    descripcion_lista: descripcion_lista ? descripcion_lista.slice(0, 255) : null,
    es_lista_default,
    visibilidad,
    codigo_compartir,
    estatus,
  };
}

async function crearLista(req, res) {
  const d = validarLista(req.body || {});
  if (d.error) return res.status(400).json({ ok: false, error: d.error });

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    if (d.es_lista_default) {
      await conn.query(`UPDATE favoritos_listas SET es_lista_default = 0 WHERE actor_id = ?`, [d.actor_id]);
    }
    const [result] = await conn.query(
      `INSERT INTO favoritos_listas (
        actor_id, nombre_lista, descripcion_lista, es_lista_default,
        visibilidad, codigo_compartir, estatus
      ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [d.actor_id, d.nombre_lista, d.descripcion_lista, d.es_lista_default, d.visibilidad, d.codigo_compartir, d.estatus]
    );
    await conn.commit();
    return res.status(201).json({ ok: true, id: result.insertId, mensaje: 'Lista creada correctamente.' });
  } catch (err) {
    await conn.rollback();
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ ok: false, error: 'Este usuario ya tiene una lista con ese mismo nombre.' });
    }
    console.error('Error crearLista:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo crear la lista.' });
  } finally {
    conn.release();
  }
}

async function actualizarLista(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ ok: false, error: 'ID inválido.' });

  const d = validarLista(req.body || {});
  if (d.error) return res.status(400).json({ ok: false, error: d.error });

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    if (d.es_lista_default) {
      await conn.query(
        `UPDATE favoritos_listas SET es_lista_default = 0 WHERE actor_id = ? AND lista_id <> ?`,
        [d.actor_id, id]
      );
    }
    const [result] = await conn.query(
      `UPDATE favoritos_listas
       SET actor_id = ?, nombre_lista = ?, descripcion_lista = ?, es_lista_default = ?,
           visibilidad = ?, codigo_compartir = ?, estatus = ?
       WHERE lista_id = ?`,
      [d.actor_id, d.nombre_lista, d.descripcion_lista, d.es_lista_default, d.visibilidad, d.codigo_compartir, d.estatus, id]
    );
    if (!result.affectedRows) {
      await conn.rollback();
      return res.status(404).json({ ok: false, error: 'Lista no encontrada.' });
    }
    await conn.commit();
    return res.json({ ok: true, mensaje: 'Lista actualizada correctamente.' });
  } catch (err) {
    await conn.rollback();
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ ok: false, error: 'Ya existe otra lista con ese nombre para el mismo usuario.' });
    }
    console.error('Error actualizarLista:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo actualizar la lista.' });
  } finally {
    conn.release();
  }
}

async function cambiarEstadoLista(req, res) {
  const id = Number(req.params.id);
  const estatus = String(req.body?.estatus || '').toUpperCase();
  if (!Number.isInteger(id) || !['ACTIVO', 'ARCHIVADO'].includes(estatus)) {
    return res.status(400).json({ ok: false, error: 'Parámetros inválidos.' });
  }

  try {
    const [result] = await pool.query(`UPDATE favoritos_listas SET estatus = ? WHERE lista_id = ?`, [estatus, id]);
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Lista no encontrada.' });
    return res.json({ ok: true, mensaje: `Lista marcada como ${estatus}.` });
  } catch (err) {
    console.error('Error cambiarEstadoLista:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo cambiar el estatus.' });
  }
}

async function eliminarLista(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ ok: false, error: 'ID inválido.' });

  try {
    const [result] = await pool.query(`DELETE FROM favoritos_listas WHERE lista_id = ?`, [id]);
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Lista no encontrada.' });
    return res.json({ ok: true, mensaje: 'Lista eliminada.' });
  } catch (err) {
    if (err.code === 'ER_ROW_IS_REFERENCED_2') {
      return res.status(409).json({ ok: false, error: 'La lista tiene productos guardados. Archívala en lugar de eliminarla.' });
    }
    console.error('Error eliminarLista:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo eliminar la lista.' });
  }
}

/* ============================================================================
   4. ÍTEMS DE FAVORITOS (favoritos_items)
   ============================================================================ */
async function queryItems() {
  const [rows] = await pool.query(
    `SELECT fi.*,
            fl.nombre_lista,
            p.nombre_producto, p.sku_interno,
            COALESCE(
              cj.razon_social,
              CONCAT(cn.nombres, ' ', cn.apellidos),
              u.nombre_mostrar,
              CONCAT('Actor #', fi.actor_id)
            ) AS actor_nombre
     FROM favoritos_items fi
     INNER JOIN favoritos_listas fl ON fl.lista_id = fi.lista_id
     INNER JOIN productos_inventario p ON p.producto_id = fi.producto_id
     LEFT JOIN clientes_juridicos cj ON cj.actor_id = fi.actor_id
     LEFT JOIN clientes_naturales cn ON cn.actor_id = fi.actor_id
     LEFT JOIN usuarios u ON u.actor_id = fi.actor_id
     GROUP BY fi.favorito_id, fl.nombre_lista, p.nombre_producto, p.sku_interno,
              cj.razon_social, cn.nombres, cn.apellidos, u.nombre_mostrar
     ORDER BY fi.favorito_id DESC`
  );
  return rows.map((r) => ({
    ...r,
    precio_fmt: Number(r.precio_guardado_dolar || 0).toFixed(2),
    es_activo: r.estatus === 'ACTIVO',
    es_alta: r.prioridad === 'ALTA',
    estado_slug: toSlug(r.estatus),
    creado_fmt: formatDateTime(r.creado_en),
  }));
}

async function renderItems(req, res) {
  try {
    const [items, listas, actores, productos] = await Promise.all([
      queryItems(),
      queryListas(),
      queryActoresLegibles(),
      queryProductosActivos(),
    ]);
    return res.render('cruds/fav-items', {
      title: 'Ítems de Favoritos | ConstruGuía',
      navItems: buildNav('fav-items'),
      items,
      listas,
      actores,
      productos,
    });
  } catch (err) {
    console.error('Error renderItems:', err);
    return res.status(500).send('Error cargando Ítems de Favoritos.');
  }
}

async function listarItems(req, res) {
  try {
    return res.json({ ok: true, registros: await queryItems() });
  } catch (err) {
    console.error('Error listarItems:', err);
    return res.status(500).json({ ok: false, error: 'Error consultando ítems.' });
  }
}

function validarItem(b) {
  const actor_id = Number(b.actor_id);
  const lista_id = Number(b.lista_id);
  const producto_id = Number(b.producto_id);
  const precioRaw = b.precio_guardado_dolar !== '' && b.precio_guardado_dolar !== null && b.precio_guardado_dolar !== undefined
    ? Number(b.precio_guardado_dolar)
    : 0;
  const cantidad_deseada = parseInt(b.cantidad_deseada, 10);
  const nota_personal = String(b.nota_personal || '').trim() || null;
  const prioridad = String(b.prioridad || 'MEDIA').toUpperCase();
  const estatus = String(b.estatus || 'ACTIVO').toUpperCase();

  if (!Number.isInteger(actor_id) || actor_id <= 0) return { error: 'Debes seleccionar un usuario / actor.' };
  if (!Number.isInteger(lista_id) || lista_id <= 0) return { error: 'Debes seleccionar una lista de favoritos.' };
  if (!Number.isInteger(producto_id) || producto_id <= 0) return { error: 'Debes seleccionar un producto.' };
  if (!Number.isFinite(precioRaw) || precioRaw < 0) return { error: 'El precio guardado debe ser válido.' };
  if (!Number.isInteger(cantidad_deseada) || cantidad_deseada < 1) return { error: 'La cantidad deseada debe ser al menos 1.' };
  if (!['BAJA', 'MEDIA', 'ALTA'].includes(prioridad)) return { error: 'Prioridad inválida.' };
  if (!['ACTIVO', 'REMOVIDO'].includes(estatus)) return { error: 'Estatus inválido.' };

  return {
    actor_id,
    lista_id,
    producto_id,
    precio_guardado_dolar: precioRaw,
    cantidad_deseada,
    nota_personal: nota_personal ? nota_personal.slice(0, 250) : null,
    prioridad,
    estatus,
  };
}

async function crearItem(req, res) {
  const d = validarItem(req.body || {});
  if (d.error) return res.status(400).json({ ok: false, error: d.error });

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [[lista]] = await conn.query(`SELECT actor_id FROM favoritos_listas WHERE lista_id = ? LIMIT 1`, [d.lista_id]);
    if (!lista || Number(lista.actor_id) !== d.actor_id) {
      await conn.rollback();
      return res.status(400).json({ ok: false, error: 'La lista seleccionada no pertenece a ese usuario.' });
    }

    let precioFinal = d.precio_guardado_dolar;
    if (!precioFinal || precioFinal <= 0) {
      const [[prod]] = await conn.query(
        `SELECT COALESCE(precio_oferta_dolar, precio_dolar) AS precio FROM productos_inventario WHERE producto_id = ? LIMIT 1`,
        [d.producto_id]
      );
      if (!prod) {
        await conn.rollback();
        return res.status(404).json({ ok: false, error: 'Producto no encontrado.' });
      }
      precioFinal = Number(prod.precio);
    }

    const [result] = await conn.query(
      `INSERT INTO favoritos_items (
        lista_id, actor_id, producto_id, precio_guardado_dolar,
        cantidad_deseada, nota_personal, prioridad, estatus, fecha_remocion
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        d.lista_id, d.actor_id, d.producto_id, precioFinal,
        d.cantidad_deseada, d.nota_personal, d.prioridad, d.estatus,
        d.estatus === 'REMOVIDO' ? new Date() : null,
      ]
    );

    await recalcularTotalItemsLista(conn, d.lista_id);
    await conn.commit();
    return res.status(201).json({ ok: true, id: result.insertId, mensaje: 'Ítem agregado a favoritos correctamente.' });
  } catch (err) {
    await conn.rollback();
    if (err.errno === 1644) return res.status(400).json({ ok: false, error: err.sqlMessage });
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ ok: false, error: 'Este usuario ya tiene guardado ese mismo producto en favoritos.' });
    }
    console.error('Error crearItem:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo guardar el ítem favorito.' });
  } finally {
    conn.release();
  }
}

async function actualizarItem(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ ok: false, error: 'ID inválido.' });

  const d = validarItem(req.body || {});
  if (d.error) return res.status(400).json({ ok: false, error: d.error });

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [[prev]] = await conn.query(
      `SELECT lista_id, estatus, veces_guardado FROM favoritos_items WHERE favorito_id = ? LIMIT 1`,
      [id]
    );
    if (!prev) {
      await conn.rollback();
      return res.status(404).json({ ok: false, error: 'Ítem favorito no encontrado.' });
    }

    const [[lista]] = await conn.query(`SELECT actor_id FROM favoritos_listas WHERE lista_id = ? LIMIT 1`, [d.lista_id]);
    if (!lista || Number(lista.actor_id) !== d.actor_id) {
      await conn.rollback();
      return res.status(400).json({ ok: false, error: 'La lista seleccionada no pertenece a ese usuario.' });
    }

    const reactivado = prev.estatus === 'REMOVIDO' && d.estatus === 'ACTIVO';
    const veces = reactivado ? Number(prev.veces_guardado || 1) + 1 : Number(prev.veces_guardado || 1);

    await conn.query(
      `UPDATE favoritos_items
       SET lista_id = ?, actor_id = ?, producto_id = ?, precio_guardado_dolar = ?,
           cantidad_deseada = ?, nota_personal = ?, prioridad = ?, estatus = ?,
           veces_guardado = ?,
           fecha_remocion = IF(? = 'REMOVIDO', COALESCE(fecha_remocion, NOW()), NULL)
       WHERE favorito_id = ?`,
      [
        d.lista_id, d.actor_id, d.producto_id, d.precio_guardado_dolar,
        d.cantidad_deseada, d.nota_personal, d.prioridad, d.estatus,
        veces, d.estatus, id,
      ]
    );

    await recalcularTotalItemsLista(conn, d.lista_id);
    if (Number(prev.lista_id) !== d.lista_id) {
      await recalcularTotalItemsLista(conn, prev.lista_id);
    }

    await conn.commit();
    return res.json({ ok: true, mensaje: 'Ítem favorito actualizado correctamente.' });
  } catch (err) {
    await conn.rollback();
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ ok: false, error: 'Ya existe otro registro con ese producto para el mismo actor.' });
    }
    console.error('Error actualizarItem:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo actualizar el ítem.' });
  } finally {
    conn.release();
  }
}

async function cambiarEstadoItem(req, res) {
  const id = Number(req.params.id);
  const estatus = String(req.body?.estatus || '').toUpperCase();
  if (!Number.isInteger(id) || !['ACTIVO', 'REMOVIDO'].includes(estatus)) {
    return res.status(400).json({ ok: false, error: 'Parámetros inválidos.' });
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [[prev]] = await conn.query(
      `SELECT lista_id, estatus, veces_guardado FROM favoritos_items WHERE favorito_id = ? LIMIT 1`,
      [id]
    );
    if (!prev) {
      await conn.rollback();
      return res.status(404).json({ ok: false, error: 'Ítem no encontrado.' });
    }

    const reactivado = prev.estatus === 'REMOVIDO' && estatus === 'ACTIVO';
    const veces = reactivado ? Number(prev.veces_guardado || 1) + 1 : Number(prev.veces_guardado || 1);

    await conn.query(
      `UPDATE favoritos_items
       SET estatus = ?, veces_guardado = ?,
           fecha_remocion = IF(? = 'REMOVIDO', NOW(), NULL)
       WHERE favorito_id = ?`,
      [estatus, veces, estatus, id]
    );
    await recalcularTotalItemsLista(conn, prev.lista_id);
    await conn.commit();
    return res.json({ ok: true, mensaje: `Ítem marcado como ${estatus}.` });
  } catch (err) {
    await conn.rollback();
    console.error('Error cambiarEstadoItem:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo cambiar el estatus.' });
  } finally {
    conn.release();
  }
}

async function eliminarItem(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ ok: false, error: 'ID inválido.' });

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [[prev]] = await conn.query(`SELECT lista_id FROM favoritos_items WHERE favorito_id = ? LIMIT 1`, [id]);
    if (!prev) {
      await conn.rollback();
      return res.status(404).json({ ok: false, error: 'Ítem no encontrado.' });
    }
    await conn.query(`DELETE FROM favoritos_items WHERE favorito_id = ?`, [id]);
    await recalcularTotalItemsLista(conn, prev.lista_id);
    await conn.commit();
    return res.json({ ok: true, mensaje: 'Ítem eliminado.' });
  } catch (err) {
    await conn.rollback();
    console.error('Error eliminarItem:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo eliminar el ítem.' });
  } finally {
    conn.release();
  }
}

/* ============================================================================
   5. PANEL VERTICAL DE FAVORITOS (vw_favoritos_panel_actor)
   ============================================================================ */
async function queryPanelFavoritos() {
  const [rows] = await pool.query(
    `SELECT * FROM vw_favoritos_panel_actor ORDER BY guardado_en DESC`
  );
  return rows.map((r) => {
    const ahorro = Number(r.porcentaje_ahorro || 0);
    return {
      ...r,
      precio_guardado_fmt: Number(r.precio_guardado_dolar || 0).toFixed(2),
      precio_actual_fmt: Number(r.precio_actual_dolar || 0).toFixed(2),
      ahorro_num: ahorro,
      tiene_ahorro: ahorro > 0,
      ahorro_texto: ahorro > 0 ? `+${ahorro.toFixed(2)}% ahorro` : ahorro < 0 ? `${ahorro.toFixed(2)}% variación` : 'Sin cambio',
      estrellas_fmt: Number(r.estrellas || 0).toFixed(2),
      guardado_fmt: formatDateTime(r.guardado_en),
    };
  });
}

async function renderPanelFavoritos(req, res) {
  try {
    const registros = await queryPanelFavoritos();
    return res.render('cruds/fav-panel', {
      title: 'Panel Vertical de Favoritos | ConstruGuía',
      navItems: buildNav('fav-panel'),
      registros,
    });
  } catch (err) {
    console.error('Error renderPanelFavoritos:', err);
    return res.status(500).send('Error cargando Panel Vertical de Favoritos.');
  }
}

async function listarPanelFavoritos(req, res) {
  try {
    return res.json({ ok: true, registros: await queryPanelFavoritos() });
  } catch (err) {
    console.error('Error listarPanelFavoritos:', err);
    return res.status(500).json({ ok: false, error: 'Error consultando el panel de favoritos.' });
  }
}

module.exports = {
  renderReglas, listarReglas, crearRegla, actualizarRegla, cambiarEstadoRegla, eliminarRegla,
  renderConfigActor, listarConfigActor, guardarConfigActor, restablecerConfigActor, eliminarConfigActor,
  renderListas, listarListas, crearLista, actualizarLista, cambiarEstadoLista, eliminarLista,
  renderItems, listarItems, crearItem, actualizarItem, cambiarEstadoItem, eliminarItem,
  renderPanelFavoritos, listarPanelFavoritos,
};
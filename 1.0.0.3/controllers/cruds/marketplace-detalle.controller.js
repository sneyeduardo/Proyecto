const { pool } = require('../../config/db');
const { buildNav } = require('./marketplace.controller');

const toBadgeSlug = (val) => String(val || '').toLowerCase().trim().replace(/\s+/g, '_');

async function queryProductosSelect() {
  const [rows] = await pool.query(
    `SELECT p.producto_id, p.actor_id, p.categoria_id, p.subespecialidad_id,
            p.nombre_producto, p.sku_interno,
            c.descripcion AS categoria_nombre,
            s.descripcion AS subespecialidad_nombre
     FROM productos_inventario p
     INNER JOIN categoria c ON c.categoria_id = p.categoria_id
     INNER JOIN subespecialidad s ON s.subespecialidad_id = p.subespecialidad_id
     ORDER BY p.producto_id DESC`
  );
  return rows;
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

async function recalcularEstrellasProducto(productoId) {
  await pool.query(
    `UPDATE productos_inventario
     SET estrellas = (
           SELECT COALESCE(ROUND(AVG(calificacion_estrellas), 2), 0.00)
           FROM productos_comentarios
           WHERE producto_id = ? AND estatus = 'VISIBLE'
         ),
         total_resenas = (
           SELECT COUNT(*)
           FROM productos_comentarios
           WHERE producto_id = ? AND estatus = 'VISIBLE'
         )
     WHERE producto_id = ?`,
    [productoId, productoId, productoId]
  );
}

/* ============================================================================
   1. COMENTARIOS Y RESEÑAS (productos_comentarios)
   ============================================================================ */
async function queryComentarios() {
  const [rows] = await pool.query(
    `SELECT pc.*,
            p.nombre_producto,
            c.descripcion AS categoria_nombre,
            s.descripcion AS subespecialidad_nombre,
            ac.tipo_actor,
            COALESCE(
              cj.razon_social,
              CONCAT(cn.nombres, ' ', cn.apellidos),
              u.nombre_mostrar,
              CONCAT('Actor #', pc.actor_id)
            ) AS autor_nombre
     FROM productos_comentarios pc
     INNER JOIN productos_inventario p ON p.producto_id = pc.producto_id
     INNER JOIN categoria c ON c.categoria_id = pc.categoria_id
     INNER JOIN subespecialidad s ON s.subespecialidad_id = pc.subespecialidad_id
     INNER JOIN actores_comerciales ac ON ac.actor_id = pc.actor_id
     LEFT JOIN clientes_juridicos cj ON cj.actor_id = pc.actor_id
     LEFT JOIN clientes_naturales cn ON cn.actor_id = pc.actor_id
     LEFT JOIN usuarios u ON u.actor_id = pc.actor_id
     GROUP BY pc.comentario_id, pc.producto_id, p.nombre_producto, c.descripcion, s.descripcion,
              ac.tipo_actor, cj.razon_social, cn.nombres, cn.apellidos, u.nombre_mostrar
     ORDER BY pc.comentario_id DESC`
  );

  return rows.map((r) => {
    const score = Math.max(1, Math.min(5, Number(r.calificacion_estrellas) || 5));
    return {
      ...r,
      estrellas_visuales: '★'.repeat(score) + '☆'.repeat(5 - score),
      es_verificada: Boolean(r.compra_verificada),
      es_visible: r.estatus === 'VISIBLE',
      estado_slug: toBadgeSlug(r.estatus),
      extracto: String(r.comentario || '').slice(0, 65),
    };
  });
}

async function renderComentarios(req, res) {
  try {
    const [comentarios, productos, autores] = await Promise.all([
      queryComentarios(),
      queryProductosSelect(),
      queryActoresLegibles(),
    ]);
    return res.render('cruds/productos-comentarios', {
      title: 'Comentarios y Reseñas | ConstruGuía',
      navItems: buildNav('productos-comentarios'),
      comentarios,
      productos,
      autores,
    });
  } catch (err) {
    console.error('Error renderComentarios:', err);
    return res.status(500).send('Error cargando Comentarios y Reseñas.');
  }
}

async function listarComentarios(req, res) {
  try {
    return res.json({ ok: true, registros: await queryComentarios() });
  } catch (err) {
    console.error('Error listarComentarios:', err);
    return res.status(500).json({ ok: false, error: 'Error consultando comentarios.' });
  }
}

function validarComentario(b) {
  const producto_id = Number(b.producto_id);
  const actor_id = Number(b.actor_id);
  const calificacion_estrellas = parseInt(b.calificacion_estrellas, 10);
  const titulo_comentario = String(b.titulo_comentario || '').trim() || null;
  const comentario = String(b.comentario || '').trim();
  const respuesta_vendedor = String(b.respuesta_vendedor || '').trim() || null;
  const compra_verificada = b.compra_verificada ? 1 : 0;
  const estatus = String(b.estatus || 'VISIBLE').toUpperCase();

  if (!Number.isInteger(producto_id) || producto_id <= 0) return { error: 'Debes seleccionar un producto.' };
  if (!Number.isInteger(actor_id) || actor_id <= 0) return { error: 'Debes seleccionar un autor.' };
  if (!Number.isInteger(calificacion_estrellas) || calificacion_estrellas < 1 || calificacion_estrellas > 5) {
    return { error: 'La calificación debe estar entre 1 y 5 estrellas.' };
  }
  if (!comentario) return { error: 'El texto del comentario es obligatorio.' };
  if (!['VISIBLE', 'OCULTO_MODERACION', 'REPORTADO'].includes(estatus)) return { error: 'Estatus inválido.' };

  return {
    producto_id,
    actor_id,
    calificacion_estrellas,
    titulo_comentario: titulo_comentario ? titulo_comentario.slice(0, 120) : null,
    comentario,
    respuesta_vendedor,
    compra_verificada,
    estatus,
  };
}

async function crearComentario(req, res) {
  const d = validarComentario(req.body || {});
  if (d.error) return res.status(400).json({ ok: false, error: d.error });

  try {
    const [[prod]] = await pool.query(
      `SELECT categoria_id, subespecialidad_id FROM productos_inventario WHERE producto_id = ? LIMIT 1`,
      [d.producto_id]
    );
    if (!prod) return res.status(404).json({ ok: false, error: 'El producto seleccionado no existe.' });

    const [result] = await pool.query(
      `INSERT INTO productos_comentarios (
        producto_id, actor_id, categoria_id, subespecialidad_id,
        calificacion_estrellas, titulo_comentario, comentario,
        compra_verificada, respuesta_vendedor, fecha_respuesta, estatus
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        d.producto_id, d.actor_id, prod.categoria_id, prod.subespecialidad_id,
        d.calificacion_estrellas, d.titulo_comentario, d.comentario,
        d.compra_verificada, d.respuesta_vendedor,
        d.respuesta_vendedor ? new Date() : null,
        d.estatus,
      ]
    );
    await recalcularEstrellasProducto(d.producto_id);
    return res.status(201).json({ ok: true, id: result.insertId, mensaje: 'Reseña registrada correctamente.' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ ok: false, error: 'Este usuario ya dejó una reseña para ese mismo producto.' });
    }
    console.error('Error crearComentario:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo registrar la reseña.' });
  }
}

async function actualizarComentario(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ ok: false, error: 'ID inválido.' });

  const d = validarComentario(req.body || {});
  if (d.error) return res.status(400).json({ ok: false, error: d.error });

  try {
    const [[prev]] = await pool.query(
      `SELECT producto_id, respuesta_vendedor, fecha_respuesta FROM productos_comentarios WHERE comentario_id = ? LIMIT 1`,
      [id]
    );
    if (!prev) return res.status(404).json({ ok: false, error: 'Reseña no encontrada.' });

    const [[prod]] = await pool.query(
      `SELECT categoria_id, subespecialidad_id FROM productos_inventario WHERE producto_id = ? LIMIT 1`,
      [d.producto_id]
    );
    if (!prod) return res.status(404).json({ ok: false, error: 'El producto seleccionado no existe.' });

    const fechaResp = d.respuesta_vendedor
      ? (prev.respuesta_vendedor === d.respuesta_vendedor && prev.fecha_respuesta ? prev.fecha_respuesta : new Date())
      : null;

    await pool.query(
      `UPDATE productos_comentarios
       SET producto_id = ?, actor_id = ?, categoria_id = ?, subespecialidad_id = ?,
           calificacion_estrellas = ?, titulo_comentario = ?, comentario = ?,
           compra_verificada = ?, respuesta_vendedor = ?, fecha_respuesta = ?, estatus = ?
       WHERE comentario_id = ?`,
      [
        d.producto_id, d.actor_id, prod.categoria_id, prod.subespecialidad_id,
        d.calificacion_estrellas, d.titulo_comentario, d.comentario,
        d.compra_verificada, d.respuesta_vendedor, fechaResp, d.estatus, id,
      ]
    );

    await recalcularEstrellasProducto(d.producto_id);
    if (Number(prev.producto_id) !== d.producto_id) {
      await recalcularEstrellasProducto(prev.producto_id);
    }

    return res.json({ ok: true, mensaje: 'Reseña actualizada correctamente.' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ ok: false, error: 'Ya existe otra reseña de ese mismo autor para este producto.' });
    }
    console.error('Error actualizarComentario:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo actualizar la reseña.' });
  }
}

async function cambiarEstadoComentario(req, res) {
  const id = Number(req.params.id);
  const estatus = String(req.body?.estatus || '').toUpperCase();
  if (!Number.isInteger(id) || !['VISIBLE', 'OCULTO_MODERACION', 'REPORTADO'].includes(estatus)) {
    return res.status(400).json({ ok: false, error: 'Parámetros inválidos.' });
  }

  try {
    const [[row]] = await pool.query(`SELECT producto_id FROM productos_comentarios WHERE comentario_id = ? LIMIT 1`, [id]);
    if (!row) return res.status(404).json({ ok: false, error: 'Reseña no encontrada.' });

    await pool.query(`UPDATE productos_comentarios SET estatus = ? WHERE comentario_id = ?`, [estatus, id]);
    await recalcularEstrellasProducto(row.producto_id);
    return res.json({ ok: true, mensaje: `Reseña marcada como ${estatus}.` });
  } catch (err) {
    console.error('Error cambiarEstadoComentario:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo actualizar el estatus.' });
  }
}

async function eliminarComentario(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ ok: false, error: 'ID inválido.' });

  try {
    const [[row]] = await pool.query(`SELECT producto_id FROM productos_comentarios WHERE comentario_id = ? LIMIT 1`, [id]);
    if (!row) return res.status(404).json({ ok: false, error: 'Reseña no encontrada.' });

    await pool.query(`DELETE FROM productos_comentarios WHERE comentario_id = ?`, [id]);
    await recalcularEstrellasProducto(row.producto_id);
    return res.json({ ok: true, mensaje: 'Reseña eliminada.' });
  } catch (err) {
    console.error('Error eliminarComentario:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo eliminar la reseña.' });
  }
}

/* ============================================================================
   2. IMÁGENES DE PRODUCTOS (productos_imagenes)
   ============================================================================ */
async function queryImagenes() {
  const [rows] = await pool.query(
    `SELECT pi.*, p.nombre_producto, p.sku_interno
     FROM productos_imagenes pi
     INNER JOIN productos_inventario p ON p.producto_id = pi.producto_id
     ORDER BY pi.producto_id DESC, pi.es_principal DESC, pi.orden_visualizacion ASC`
  );
  return rows.map((r) => ({
    ...r,
    es_principal_bool: Boolean(r.es_principal),
    es_activo: r.estatus === 'ACTIVO',
    estado_slug: toBadgeSlug(r.estatus),
  }));
}

async function renderImagenes(req, res) {
  try {
    const [imagenes, productos] = await Promise.all([queryImagenes(), queryProductosSelect()]);
    return res.render('cruds/productos-imagenes', {
      title: 'Imágenes de Productos | ConstruGuía',
      navItems: buildNav('productos-imagenes'),
      imagenes,
      productos,
    });
  } catch (err) {
    console.error('Error renderImagenes:', err);
    return res.status(500).send('Error cargando Imágenes de Productos.');
  }
}

async function listarImagenes(req, res) {
  try {
    return res.json({ ok: true, registros: await queryImagenes() });
  } catch (err) {
    console.error('Error listarImagenes:', err);
    return res.status(500).json({ ok: false, error: 'Error consultando imágenes.' });
  }
}

function validarImagen(b) {
  const producto_id = Number(b.producto_id);
  const url_imagen = String(b.url_imagen || '').trim();
  const es_principal = b.es_principal ? 1 : 0;
  const orden_visualizacion = Math.min(255, Math.max(1, parseInt(b.orden_visualizacion, 10) || 1));
  const texto_alt_seo = String(b.texto_alt_seo || '').trim() || null;
  const estatus = String(b.estatus || 'ACTIVO').toUpperCase();

  if (!Number.isInteger(producto_id) || producto_id <= 0) return { error: 'Debes seleccionar un producto.' };
  if (!url_imagen || url_imagen.length > 500) return { error: 'La URL o ruta de la imagen es obligatoria (máx. 500 caracteres).' };
  if (!['ACTIVO', 'INACTIVO'].includes(estatus)) return { error: 'Estatus inválido.' };

  return {
    producto_id,
    url_imagen,
    es_principal,
    orden_visualizacion,
    texto_alt_seo: texto_alt_seo ? texto_alt_seo.slice(0, 150) : null,
    estatus,
  };
}

async function crearImagen(req, res) {
  const d = validarImagen(req.body || {});
  if (d.error) return res.status(400).json({ ok: false, error: d.error });

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    if (d.es_principal) {
      await conn.query(`UPDATE productos_imagenes SET es_principal = 0 WHERE producto_id = ?`, [d.producto_id]);
    }
    const [result] = await conn.query(
      `INSERT INTO productos_imagenes
        (producto_id, url_imagen, es_principal, orden_visualizacion, texto_alt_seo, estatus)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [d.producto_id, d.url_imagen, d.es_principal, d.orden_visualizacion, d.texto_alt_seo, d.estatus]
    );
    await conn.commit();
    return res.status(201).json({ ok: true, id: result.insertId, mensaje: 'Imagen registrada correctamente.' });
  } catch (err) {
    await conn.rollback();
    console.error('Error crearImagen:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo registrar la imagen.' });
  } finally {
    conn.release();
  }
}

async function actualizarImagen(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ ok: false, error: 'ID inválido.' });

  const d = validarImagen(req.body || {});
  if (d.error) return res.status(400).json({ ok: false, error: d.error });

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    if (d.es_principal) {
      await conn.query(
        `UPDATE productos_imagenes SET es_principal = 0 WHERE producto_id = ? AND imagen_id <> ?`,
        [d.producto_id, id]
      );
    }
    const [result] = await conn.query(
      `UPDATE productos_imagenes
       SET producto_id = ?, url_imagen = ?, es_principal = ?,
           orden_visualizacion = ?, texto_alt_seo = ?, estatus = ?
       WHERE imagen_id = ?`,
      [d.producto_id, d.url_imagen, d.es_principal, d.orden_visualizacion, d.texto_alt_seo, d.estatus, id]
    );
    if (!result.affectedRows) {
      await conn.rollback();
      return res.status(404).json({ ok: false, error: 'Imagen no encontrada.' });
    }
    await conn.commit();
    return res.json({ ok: true, mensaje: 'Imagen actualizada correctamente.' });
  } catch (err) {
    await conn.rollback();
    console.error('Error actualizarImagen:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo actualizar la imagen.' });
  } finally {
    conn.release();
  }
}

async function cambiarEstadoImagen(req, res) {
  const id = Number(req.params.id);
  const estatus = String(req.body?.estatus || '').toUpperCase();
  if (!Number.isInteger(id) || !['ACTIVO', 'INACTIVO'].includes(estatus)) {
    return res.status(400).json({ ok: false, error: 'Parámetros inválidos.' });
  }

  try {
    const [result] = await pool.query(`UPDATE productos_imagenes SET estatus = ? WHERE imagen_id = ?`, [estatus, id]);
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Imagen no encontrada.' });
    return res.json({ ok: true, mensaje: `Imagen marcada como ${estatus}.` });
  } catch (err) {
    console.error('Error cambiarEstadoImagen:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo actualizar el estatus.' });
  }
}

async function eliminarImagen(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ ok: false, error: 'ID inválido.' });

  try {
    const [result] = await pool.query(`DELETE FROM productos_imagenes WHERE imagen_id = ?`, [id]);
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Imagen no encontrada.' });
    return res.json({ ok: true, mensaje: 'Imagen eliminada.' });
  } catch (err) {
    console.error('Error eliminarImagen:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo eliminar la imagen.' });
  }
}

/* ============================================================================
   3. STOCK POR SUCURSAL (productos_stock_sucursal)
   ============================================================================ */
let stockTieneActorIdCache = null;

async function stockTieneActorId() {
  if (stockTieneActorIdCache !== null) return stockTieneActorIdCache;
  const [[col]] = await pool.query(
    `SELECT COUNT(*) AS cnt
     FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE()
       AND TABLE_NAME = 'productos_stock_sucursal'
       AND COLUMN_NAME = 'actor_id'`
  );
  stockTieneActorIdCache = Number(col?.cnt || 0) > 0;
  return stockTieneActorIdCache;
}

async function querySucursalesDisponibles() {
  const [rows] = await pool.query(
    `SELECT s.tipo_identificacion, s.numero_identificacion, s.sucursal_id, s.descripcion,
            cj.actor_id, cj.razon_social
     FROM sucursales_jur s
     INNER JOIN clientes_juridicos cj
       ON cj.tipo_identificacion = s.tipo_identificacion
      AND cj.numero_identificacion = s.numero_identificacion
     ORDER BY cj.razon_social ASC, s.sucursal_id ASC`
  );
  return rows.map((r) => ({
    ...r,
    sucursal_key: `${r.tipo_identificacion}|${r.numero_identificacion}|${r.sucursal_id}`,
  }));
}

async function queryStockSucursales() {
  const [rows] = await pool.query(
    `SELECT pss.producto_id, pss.tipo_identificacion, pss.numero_identificacion, pss.sucursal_id,
            pss.cantidad_sucursal, pss.disponible_retiro_tienda, pss.actualizado_en,
            p.nombre_producto, p.sku_interno,
            s.descripcion AS sucursal_nombre,
            cj.actor_id, cj.razon_social
     FROM productos_stock_sucursal pss
     INNER JOIN productos_inventario p ON p.producto_id = pss.producto_id
     INNER JOIN sucursales_jur s
       ON s.tipo_identificacion = pss.tipo_identificacion
      AND s.numero_identificacion = pss.numero_identificacion
      AND s.sucursal_id = pss.sucursal_id
     INNER JOIN clientes_juridicos cj
       ON cj.tipo_identificacion = pss.tipo_identificacion
      AND cj.numero_identificacion = pss.numero_identificacion
     ORDER BY pss.actualizado_en DESC`
  );

  return rows.map((r) => {
    const fechaIso = r.actualizado_en instanceof Date
      ? r.actualizado_en.toISOString().slice(0, 16).replace('T', ' ')
      : String(r.actualizado_en || '').slice(0, 16);
    return {
      ...r,
      retiro_bool: Boolean(r.disponible_retiro_tienda),
      tiene_stock: Number(r.cantidad_sucursal) > 0,
      actualizado_fmt: fechaIso,
      sucursal_key: `${r.tipo_identificacion}|${r.numero_identificacion}|${r.sucursal_id}`,
      clave_compuesta: `${r.producto_id}|${r.tipo_identificacion}|${r.numero_identificacion}|${r.sucursal_id}`,
    };
  });
}

async function renderStockSucursal(req, res) {
  try {
    const [registros, productos, sucursales] = await Promise.all([
      queryStockSucursales(),
      queryProductosSelect(),
      querySucursalesDisponibles(),
    ]);
    return res.render('cruds/productos-stock-sucursal', {
      title: 'Stock por Sucursal | ConstruGuía',
      navItems: buildNav('productos-stock-sucursal'),
      registros,
      productos,
      sucursales,
    });
  } catch (err) {
    console.error('Error renderStockSucursal:', err);
    return res.status(500).send('Error cargando Stock por Sucursal.');
  }
}

async function listarStockSucursal(req, res) {
  try {
    return res.json({ ok: true, registros: await queryStockSucursales() });
  } catch (err) {
    console.error('Error listarStockSucursal:', err);
    return res.status(500).json({ ok: false, error: 'Error consultando stock por sucursal.' });
  }
}

async function guardarStockSucursal(req, res) {
  const b = req.body || {};
  const producto_id = Number(b.producto_id);
  const [tipo_identificacion, numero_identificacion, sucRaw] = String(b.sucursal_key || '').split('|');
  const sucursal_id = Number(sucRaw);
  const cantidad_sucursal = Math.max(0, parseInt(b.cantidad_sucursal, 10) || 0);
  const disponible_retiro_tienda = b.disponible_retiro_tienda ? 1 : 0;

  if (!Number.isInteger(producto_id) || producto_id <= 0) {
    return res.status(400).json({ ok: false, error: 'Debes seleccionar un producto.' });
  }
  if (!tipo_identificacion || !numero_identificacion || !Number.isInteger(sucursal_id) || sucursal_id <= 0) {
    return res.status(400).json({ ok: false, error: 'Debes seleccionar una sucursal válida.' });
  }

  try {
    const conActor = await stockTieneActorId();

    if (conActor) {
      const [[cj]] = await pool.query(
        `SELECT actor_id FROM clientes_juridicos WHERE tipo_identificacion = ? AND numero_identificacion = ? LIMIT 1`,
        [tipo_identificacion, numero_identificacion]
      );
      if (!cj) return res.status(404).json({ ok: false, error: 'La empresa dueña de la sucursal no existe.' });

      await pool.query(
        `INSERT INTO productos_stock_sucursal
          (producto_id, tipo_identificacion, numero_identificacion, actor_id, sucursal_id, cantidad_sucursal, disponible_retiro_tienda)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           cantidad_sucursal = VALUES(cantidad_sucursal),
           disponible_retiro_tienda = VALUES(disponible_retiro_tienda)`,
        [producto_id, tipo_identificacion, numero_identificacion, cj.actor_id, sucursal_id, cantidad_sucursal, disponible_retiro_tienda]
      );
    } else {
      await pool.query(
        `INSERT INTO productos_stock_sucursal
          (producto_id, tipo_identificacion, numero_identificacion, sucursal_id, cantidad_sucursal, disponible_retiro_tienda)
         VALUES (?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           cantidad_sucursal = VALUES(cantidad_sucursal),
           disponible_retiro_tienda = VALUES(disponible_retiro_tienda)`,
        [producto_id, tipo_identificacion, numero_identificacion, sucursal_id, cantidad_sucursal, disponible_retiro_tienda]
      );
    }

    return res.status(201).json({ ok: true, mensaje: 'Stock por sucursal guardado correctamente.' });
  } catch (err) {
    console.error('Error guardarStockSucursal:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo guardar el stock por sucursal.' });
  }
}

async function cambiarRetiroStockSucursal(req, res) {
  const { productoId, tipo, numero, sucursalId } = req.params;
  const retiro = req.body?.disponible_retiro_tienda ? 1 : 0;

  try {
    const [result] = await pool.query(
      `UPDATE productos_stock_sucursal
       SET disponible_retiro_tienda = ?
       WHERE producto_id = ? AND tipo_identificacion = ? AND numero_identificacion = ? AND sucursal_id = ?`,
      [retiro, Number(productoId), tipo, numero, Number(sucursalId)]
    );
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Registro no encontrado.' });
    return res.json({ ok: true, mensaje: `Retiro en tienda ${retiro ? 'habilitado' : 'deshabilitado'}.` });
  } catch (err) {
    console.error('Error cambiarRetiroStockSucursal:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo actualizar la disponibilidad de retiro.' });
  }
}

async function eliminarStockSucursal(req, res) {
  const { productoId, tipo, numero, sucursalId } = req.params;
  try {
    const [result] = await pool.query(
      `DELETE FROM productos_stock_sucursal
       WHERE producto_id = ? AND tipo_identificacion = ? AND numero_identificacion = ? AND sucursal_id = ?`,
      [Number(productoId), tipo, numero, Number(sucursalId)]
    );
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Registro no encontrado.' });
    return res.json({ ok: true, mensaje: 'Registro de stock eliminado.' });
  } catch (err) {
    console.error('Error eliminarStockSucursal:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo eliminar el registro.' });
  }
}

/* ============================================================================
   4. ATRIBUTOS TÉCNICOS (productos_atributos_tecnicos)
   ============================================================================ */
async function queryAtributos() {
  const [rows] = await pool.query(
    `SELECT pa.*, p.nombre_producto, p.sku_interno
     FROM productos_atributos_tecnicos pa
     INNER JOIN productos_inventario p ON p.producto_id = pa.producto_id
     ORDER BY pa.producto_id DESC, pa.orden_visualizacion ASC, pa.atributo_id ASC`
  );
  return rows.map((r) => ({
    ...r,
    es_activo: r.estatus === 'ACTIVO',
    estado_slug: toBadgeSlug(r.estatus),
  }));
}

async function renderAtributos(req, res) {
  try {
    const [atributos, productos] = await Promise.all([queryAtributos(), queryProductosSelect()]);
    return res.render('cruds/productos-atributos', {
      title: 'Atributos Técnicos | ConstruGuía',
      navItems: buildNav('productos-atributos'),
      atributos,
      productos,
    });
  } catch (err) {
    console.error('Error renderAtributos:', err);
    return res.status(500).send('Error cargando Atributos Técnicos.');
  }
}

async function listarAtributos(req, res) {
  try {
    return res.json({ ok: true, registros: await queryAtributos() });
  } catch (err) {
    console.error('Error listarAtributos:', err);
    return res.status(500).json({ ok: false, error: 'Error consultando atributos técnicos.' });
  }
}

function validarAtributo(b) {
  const producto_id = Number(b.producto_id);
  const nombre_atributo = String(b.nombre_atributo || '').trim();
  const valor_atributo = String(b.valor_atributo || '').trim();
  const orden_visualizacion = Math.min(255, Math.max(0, parseInt(b.orden_visualizacion, 10) || 1));
  const estatus = String(b.estatus || 'ACTIVO').toUpperCase();

  if (!Number.isInteger(producto_id) || producto_id <= 0) return { error: 'Debes seleccionar un producto.' };
  if (!nombre_atributo || nombre_atributo.length > 80) return { error: 'Nombre del atributo obligatorio (máx. 80 caracteres).' };
  if (!valor_atributo || valor_atributo.length > 150) return { error: 'Valor del atributo obligatorio (máx. 150 caracteres).' };
  if (!['ACTIVO', 'INACTIVO'].includes(estatus)) return { error: 'Estatus inválido.' };

  return { producto_id, nombre_atributo, valor_atributo, orden_visualizacion, estatus };
}

async function crearAtributo(req, res) {
  const d = validarAtributo(req.body || {});
  if (d.error) return res.status(400).json({ ok: false, error: d.error });

  try {
    const [result] = await pool.query(
      `INSERT INTO productos_atributos_tecnicos
        (producto_id, nombre_atributo, valor_atributo, orden_visualizacion, estatus)
       VALUES (?, ?, ?, ?, ?)`,
      [d.producto_id, d.nombre_atributo, d.valor_atributo, d.orden_visualizacion, d.estatus]
    );
    return res.status(201).json({ ok: true, id: result.insertId, mensaje: 'Atributo técnico creado correctamente.' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ ok: false, error: 'Ese producto ya tiene un atributo con ese mismo nombre.' });
    }
    console.error('Error crearAtributo:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo crear el atributo técnico.' });
  }
}

async function actualizarAtributo(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ ok: false, error: 'ID inválido.' });

  const d = validarAtributo(req.body || {});
  if (d.error) return res.status(400).json({ ok: false, error: d.error });

  try {
    const [result] = await pool.query(
      `UPDATE productos_atributos_tecnicos
       SET producto_id = ?, nombre_atributo = ?, valor_atributo = ?, orden_visualizacion = ?, estatus = ?
       WHERE atributo_id = ?`,
      [d.producto_id, d.nombre_atributo, d.valor_atributo, d.orden_visualizacion, d.estatus, id]
    );
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Atributo no encontrado.' });
    return res.json({ ok: true, mensaje: 'Atributo técnico actualizado correctamente.' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ ok: false, error: 'Ya existe otro atributo con ese nombre para el mismo producto.' });
    }
    console.error('Error actualizarAtributo:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo actualizar el atributo.' });
  }
}

async function cambiarEstadoAtributo(req, res) {
  const id = Number(req.params.id);
  const estatus = String(req.body?.estatus || '').toUpperCase();
  if (!Number.isInteger(id) || !['ACTIVO', 'INACTIVO'].includes(estatus)) {
    return res.status(400).json({ ok: false, error: 'Parámetros inválidos.' });
  }

  try {
    const [result] = await pool.query(`UPDATE productos_atributos_tecnicos SET estatus = ? WHERE atributo_id = ?`, [estatus, id]);
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Atributo no encontrado.' });
    return res.json({ ok: true, mensaje: `Atributo marcado como ${estatus}.` });
  } catch (err) {
    console.error('Error cambiarEstadoAtributo:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo actualizar el estatus.' });
  }
}

async function eliminarAtributo(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ ok: false, error: 'ID inválido.' });

  try {
    const [result] = await pool.query(`DELETE FROM productos_atributos_tecnicos WHERE atributo_id = ?`, [id]);
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Atributo no encontrado.' });
    return res.json({ ok: true, mensaje: 'Atributo eliminado.' });
  } catch (err) {
    console.error('Error eliminarAtributo:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo eliminar el atributo.' });
  }
}

module.exports = {
  renderComentarios, listarComentarios, crearComentario, actualizarComentario, cambiarEstadoComentario, eliminarComentario,
  renderImagenes, listarImagenes, crearImagen, actualizarImagen, cambiarEstadoImagen, eliminarImagen,
  renderStockSucursal, listarStockSucursal, guardarStockSucursal, cambiarRetiroStockSucursal, eliminarStockSucursal,
  renderAtributos, listarAtributos, crearAtributo, actualizarAtributo, cambiarEstadoAtributo, eliminarAtributo,
};
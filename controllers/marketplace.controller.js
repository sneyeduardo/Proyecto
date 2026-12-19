const { pool } = require('../config/db');

const TASA_REF = Number(process.env.TASA_BCV) || 45;

const ICONOS_CATEGORIA = Object.freeze({
  1: 'fa-cubes',
  2: 'fa-bars',
  3: 'fa-clone',
  4: 'fa-paint-brush',
  5: 'fa-tint',
  6: 'fa-bolt',
  7: 'fa-snowflake-o',
  8: 'fa-wrench',
  9: 'fa-building-o',
  10: 'fa-compass',
});

function buildEstrellas(score) {
  const val = Math.max(0, Math.min(5, Number(score) || 0));
  const full = Math.floor(val);
  const half = val - full >= 0.35 && val - full < 0.85 ? 1 : 0;
  const extraFull = val - full >= 0.85 ? 1 : 0;
  const totalFull = full + extraFull;
  const empty = Math.max(0, 5 - totalFull - half);

  return (
    '<i class="fa fa-star"></i>'.repeat(totalFull) +
    '<i class="fa fa-star-half-o"></i>'.repeat(half) +
    '<i class="fa fa-star-o"></i>'.repeat(empty)
  );
}

function mapProductoCard(r) {
  const precioActivo = r.precio_oferta_dolar ? Number(r.precio_oferta_dolar) : Number(r.precio_dolar);
  const precioBs = (precioActivo * TASA_REF).toLocaleString('es-VE', { maximumFractionDigits: 0 });
  const estrellasNum = Number(r.estrellas || 0).toFixed(1);

  return {
    producto_id: r.producto_id,
    slug_producto: r.slug_producto,
    nombre_producto: r.nombre_producto,
    marca: r.marca || '',
    categoria_id: r.categoria_id,
    categoria_nombre: r.categoria_nombre,
    subespecialidad_id: r.subespecialidad_id,
    subespecialidad_nombre: r.subespecialidad_nombre,
    estado_id: r.estado_id,
    estado_nombre: r.estado_nombre,
    municipio_id: r.municipio_id,
    municipio_nombre: r.municipio_nombre,
    precio_num: precioActivo,
    precio_usd_fmt: `$${precioActivo.toFixed(2)}`,
    precio_bs_fmt: `Bs. ${precioBs}`,
    unidad_codigo: r.codigo_unidad,
    tienda_nombre: r.nombre_tienda,
    tienda_slug: r.slug_url,
    verificado: Boolean(r.verificado_kyb),
    estrellas_fmt: estrellasNum,
    estrellas_html: buildEstrellas(r.estrellas),
    envio_texto: r.requiere_flete_pesado
      ? 'Envío a obra / disponible al mayor'
      : 'Retiro en tienda / despacho local',
    imagen_url: r.imagen_url || '',
    icono_fallback: ICONOS_CATEGORIA[r.categoria_id] || 'fa-cubes',
  };
}

async function buscarProductos(filtros = {}) {
  const where = [
    `p.estatus = 'DISPONIBLE'`,
    `mp.estatus_publicacion = 'PUBLICADO'`,
    `mm.estatus = 'ACTIVO'`,
  ];
  const params = [];

  if (filtros.q) {
    const like = `%${String(filtros.q).trim()}%`;
    where.push(`(p.nombre_producto LIKE ? OR p.marca LIKE ? OR mm.nombre_tienda LIKE ? OR c.descripcion LIKE ?)`);
    params.push(like, like, like, like);
  }
  if (Number(filtros.categoria_id) > 0) {
    where.push(`p.categoria_id = ?`);
    params.push(Number(filtros.categoria_id));
  }
  if (Number(filtros.subespecialidad_id) > 0) {
    where.push(`p.subespecialidad_id = ?`);
    params.push(Number(filtros.subespecialidad_id));
  }
  if (Number(filtros.estado_id) > 0) {
    where.push(`cj.estado_id = ?`);
    params.push(Number(filtros.estado_id));
  }
  if (Number(filtros.municipio_id) > 0) {
    where.push(`cj.municipio_id = ?`);
    params.push(Number(filtros.municipio_id));
  }
  if (Number(filtros.precio_max) > 0) {
    where.push(`COALESCE(p.precio_oferta_dolar, p.precio_dolar) <= ?`);
    params.push(Number(filtros.precio_max));
  }

  const limit = Math.min(48, Math.max(1, Number(filtros.limit) || 12));

  const [rows] = await pool.query(
    `SELECT p.producto_id, p.slug_producto, p.nombre_producto, p.marca,
            p.categoria_id, p.subespecialidad_id, p.precio_dolar, p.precio_oferta_dolar,
            p.requiere_flete_pesado, p.estrellas, p.total_vendidos,
            u.codigo_unidad,
            c.descripcion AS categoria_nombre,
            s.descripcion AS subespecialidad_nombre,
            mm.nombre_tienda, mm.slug_url,
            cj.verificado_kyb, cj.estado_id, cj.municipio_id,
            e.descripcion AS estado_nombre,
            m.descripcion AS municipio_nombre,
            (
              SELECT pi.url_imagen
              FROM productos_imagenes pi
              WHERE pi.producto_id = p.producto_id AND pi.estatus = 'ACTIVO'
              ORDER BY pi.es_principal DESC, pi.orden_visualizacion ASC
              LIMIT 1
            ) AS imagen_url
     FROM productos_inventario p
     INNER JOIN marketplace_productos mp ON mp.producto_id = p.producto_id
     INNER JOIN marketplace_master mm ON mm.marketplace_id = mp.marketplace_id
     INNER JOIN clientes_juridicos cj ON cj.actor_id = p.actor_id
     INNER JOIN unidades_medida u ON u.unidad_medida_id = p.unidad_medida_id
     INNER JOIN categoria c ON c.categoria_id = p.categoria_id
     INNER JOIN subespecialidad s ON s.subespecialidad_id = p.subespecialidad_id
     INNER JOIN estado e ON e.estado_id = cj.estado_id
     INNER JOIN municipio m ON m.municipio_id = cj.municipio_id
     WHERE ${where.join(' AND ')}
     ORDER BY mp.destacado_tienda DESC, p.estrellas DESC, p.total_vendidos DESC
     LIMIT ?`,
    [...params, limit]
  );

  return rows.map(mapProductoCard);
}

// GET / (Portada principal con datos en vivo desde Aiven)
async function renderHome(req, res) {
  try {
    const [productos, [categorias], [estados], [municipios]] = await Promise.all([
      buscarProductos(req.query),
      pool.query(`SELECT categoria_id AS id, descripcion FROM categoria WHERE status = 'ACTIVO' ORDER BY descripcion`),
      pool.query(`SELECT estado_id AS id, descripcion FROM estado WHERE status = 'ACTIVO' ORDER BY descripcion`),
      pool.query(`SELECT municipio_id AS id, estado_id, descripcion FROM municipio WHERE status = 'ACTIVO' ORDER BY descripcion`),
    ]);

    return res.render('home', {
      title: 'ConstruGuía | La Guía de la Construcción en Venezuela',
      productos,
      hayProductos: productos.length > 0,
      filtrosCatalogo: { categorias, estados, municipios },
    });
  } catch (err) {
    console.error('Error cargando portada del Marketplace:', err);
    return res.render('home', {
      title: 'ConstruGuía | La Guía de la Construcción en Venezuela',
      productos: [],
      hayProductos: false,
    });
  }
}

// GET /api/marketplace/productos (Filtros y búsqueda en tiempo real)
async function apiListarProductos(req, res) {
  try {
    const productos = await buscarProductos(req.query);
    return res.json({ ok: true, total: productos.length, productos });
  } catch (err) {
    console.error('Error en apiListarProductos:', err);
    return res.status(500).json({ ok: false, error: 'Error consultando productos del Marketplace.' });
  }
}

// GET /api/marketplace/productos/:slug (Detalle de ficha + imágenes + atributos)
async function apiDetalleProducto(req, res) {
  const slug = String(req.params.slug || '').trim();
  if (!slug) return res.status(400).json({ ok: false, error: 'Slug inválido.' });

  try {
    const [[prod]] = await pool.query(
      `SELECT p.*, u.codigo_unidad, u.descripcion AS unidad_desc,
              mm.nombre_tienda, mm.slug_url, mm.calificacion_promedio, mm.nivel_reputacion,
              cj.verificado_kyb, cj.telefono_corporativo,
              c.descripcion AS categoria_nombre, s.descripcion AS subespecialidad_nombre
       FROM productos_inventario p
       INNER JOIN marketplace_productos mp ON mp.producto_id = p.producto_id
       INNER JOIN marketplace_master mm ON mm.marketplace_id = mp.marketplace_id
       INNER JOIN clientes_juridicos cj ON cj.actor_id = p.actor_id
       INNER JOIN unidades_medida u ON u.unidad_medida_id = p.unidad_medida_id
       INNER JOIN categoria c ON c.categoria_id = p.categoria_id
       INNER JOIN subespecialidad s ON s.subespecialidad_id = p.subespecialidad_id
       WHERE p.slug_producto = ?
       LIMIT 1`,
      [slug]
    );

    if (!prod) return res.status(404).json({ ok: false, error: 'Producto no encontrado.' });

    const [[imagenes], [atributos], [comentarios]] = await Promise.all([
      pool.query(`SELECT * FROM productos_imagenes WHERE producto_id = ? AND estatus = 'ACTIVO' ORDER BY es_principal DESC, orden_visualizacion ASC`, [prod.producto_id]),
      pool.query(`SELECT nombre_atributo, valor_atributo FROM productos_atributos_tecnicos WHERE producto_id = ? AND estatus = 'ACTIVO' ORDER BY orden_visualizacion ASC`, [prod.producto_id]),
      pool.query(`SELECT comentario_id, calificacion_estrellas, titulo_comentario, comentario, compra_verificada, respuesta_vendedor, creado_en FROM productos_comentarios WHERE producto_id = ? AND estatus = 'VISIBLE' ORDER BY creado_en DESC LIMIT 20`, [prod.producto_id]),
    ]);

    return res.json({ ok: true, producto: prod, imagenes, atributos, comentarios });
  } catch (err) {
    console.error('Error en apiDetalleProducto:', err);
    return res.status(500).json({ ok: false, error: 'Error cargando detalle del producto.' });
  }
}

module.exports = {
  renderHome,
  apiListarProductos,
  apiDetalleProducto,
};
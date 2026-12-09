const { pool } = require('../../config/db');

const MARKETPLACE_NAV = Object.freeze([
  { slug: 'hub', label: '← Hub CRUDs', href: '/cruds' },
  { slug: 'marketplace', label: 'Tiendas Marketplace', href: '/cruds/marketplace' },
  { slug: 'productos', label: 'Productos e Inventario', href: '/cruds/productos' },
  { slug: 'productos-marketplace', label: 'Vitrina Marketplace', href: '/cruds/productos-marketplace' },
  { slug: 'productos-comentarios', label: 'Comentarios y Reseñas', href: '/cruds/productos-comentarios' },
  { slug: 'productos-imagenes', label: 'Imágenes', href: '/cruds/productos-imagenes' },
  { slug: 'productos-stock-sucursal', label: 'Stock por Sucursal', href: '/cruds/productos-stock-sucursal' },
  { slug: 'productos-atributos', label: 'Atributos Técnicos', href: '/cruds/productos-atributos' },
]);

const buildNav = (activoSlug) =>
  MARKETPLACE_NAV.map((item) => ({ ...item, activo: item.slug === activoSlug }));

const toSlug = (val) =>
  String(val || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

const toBadgeSlug = (val) => String(val || '').toLowerCase().trim().replace(/\s+/g, '_');

async function queryClientesJuridicosActivos() {
  const [rows] = await pool.query(
    `SELECT cj.actor_id, cj.tipo_identificacion, cj.numero_identificacion,
            cj.razon_social, cj.nombre_comercial, ac.estado_comercial
     FROM clientes_juridicos cj
     INNER JOIN actores_comerciales ac ON ac.actor_id = cj.actor_id
     ORDER BY cj.razon_social ASC`
  );
  return rows;
}

/* ============================================================================
   1. TIENDAS MARKETPLACE (marketplace_master)
   ============================================================================ */
async function queryMarketplaces() {
  const [rows] = await pool.query(
    `SELECT mm.*,
            cj.razon_social,
            cj.nombre_comercial,
            cj.tipo_identificacion,
            cj.numero_identificacion
     FROM marketplace_master mm
     INNER JOIN clientes_juridicos cj ON cj.actor_id = mm.actor_id
     ORDER BY mm.marketplace_id DESC`
  );
  return rows.map((r) => ({
    ...r,
    calificacion_fmt: Number(r.calificacion_promedio || 0).toFixed(2),
    estado_slug: toBadgeSlug(r.estatus),
    es_activo: r.estatus === 'ACTIVO',
  }));
}

async function renderMarketplaces(req, res) {
  try {
    const [tiendas, clientesJuridicos] = await Promise.all([
      queryMarketplaces(),
      queryClientesJuridicosActivos(),
    ]);
    return res.render('cruds/marketplace', {
      title: 'Tiendas Marketplace | ConstruGuía',
      navItems: buildNav('marketplace'),
      tiendas,
      clientesJuridicos,
    });
  } catch (err) {
    console.error('Error renderMarketplaces:', err);
    return res.status(500).send('Error cargando Tiendas Marketplace.');
  }
}

async function listarMarketplaces(req, res) {
  try {
    return res.json({ ok: true, registros: await queryMarketplaces() });
  } catch (err) {
    console.error('Error listarMarketplaces:', err);
    return res.status(500).json({ ok: false, error: 'Error consultando tiendas.' });
  }
}

function validarMarketplace(b) {
  const actor_id = Number(b.actor_id);
  const nombre_tienda = String(b.nombre_tienda || '').trim();
  const rawSlug = String(b.slug_url || '').trim().replace(/^\/?tienda\//i, '');
  const slug_url = toSlug(rawSlug || nombre_tienda);
  const eslogan = String(b.eslogan || '').trim() || null;
  const politicas_devolucion = String(b.politicas_devolucion || '').trim() || null;
  const politicas_despacho = String(b.politicas_despacho || '').trim() || null;
  const nivel_reputacion = String(b.nivel_reputacion || 'NUEVO').toUpperCase();
  const estatus = String(b.estatus || 'EN_REVISION').toUpperCase();

  const nivelesValidos = ['NUEVO', 'BRONCE', 'PLATA', 'ORO', 'PLATINO_LIDER'];
  const estatusValidos = ['ACTIVO', 'INACTIVO', 'EN_REVISION', 'SUSPENDIDO'];

  if (!Number.isInteger(actor_id) || actor_id <= 0) return { error: 'Debes seleccionar un cliente jurídico.' };
  if (!nombre_tienda || nombre_tienda.length > 150) return { error: 'Nombre de tienda obligatorio (máx. 150 caracteres).' };
  if (!slug_url || slug_url.length > 160) return { error: 'El slug URL es obligatorio y debe ser válido.' };
  if (!nivelesValidos.includes(nivel_reputacion)) return { error: 'Nivel de reputación inválido.' };
  if (!estatusValidos.includes(estatus)) return { error: 'Estatus de tienda inválido.' };

  return {
    actor_id,
    nombre_tienda,
    slug_url,
    eslogan: eslogan ? eslogan.slice(0, 180) : null,
    politicas_devolucion,
    politicas_despacho,
    nivel_reputacion,
    estatus,
  };
}

async function crearMarketplace(req, res) {
  const d = validarMarketplace(req.body || {});
  if (d.error) return res.status(400).json({ ok: false, error: d.error });

  try {
    const [result] = await pool.query(
      `INSERT INTO marketplace_master (
        actor_id, nombre_tienda, slug_url, eslogan,
        politicas_devolucion, politicas_despacho, nivel_reputacion, estatus
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        d.actor_id, d.nombre_tienda, d.slug_url, d.eslogan,
        d.politicas_devolucion, d.politicas_despacho, d.nivel_reputacion, d.estatus,
      ]
    );
    return res.status(201).json({ ok: true, id: result.insertId, mensaje: 'Tienda Marketplace creada correctamente.' });
  } catch (err) {
    if (err.errno === 1644) return res.status(400).json({ ok: false, error: err.sqlMessage });
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ ok: false, error: 'Esa empresa ya posee una tienda o el slug URL ya está en uso.' });
    }
    console.error('Error crearMarketplace:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo crear la tienda.' });
  }
}

async function actualizarMarketplace(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ ok: false, error: 'ID inválido.' });

  const d = validarMarketplace(req.body || {});
  if (d.error) return res.status(400).json({ ok: false, error: d.error });

  try {
    const [result] = await pool.query(
      `UPDATE marketplace_master
       SET actor_id = ?, nombre_tienda = ?, slug_url = ?, eslogan = ?,
           politicas_devolucion = ?, politicas_despacho = ?, nivel_reputacion = ?, estatus = ?
       WHERE marketplace_id = ?`,
      [
        d.actor_id, d.nombre_tienda, d.slug_url, d.eslogan,
        d.politicas_devolucion, d.politicas_despacho, d.nivel_reputacion, d.estatus, id,
      ]
    );
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Tienda no encontrada.' });
    return res.json({ ok: true, mensaje: 'Tienda Marketplace actualizada correctamente.' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ ok: false, error: 'Esa empresa o ese slug URL ya pertenecen a otra tienda.' });
    }
    console.error('Error actualizarMarketplace:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo actualizar la tienda.' });
  }
}

async function cambiarEstadoMarketplace(req, res) {
  const id = Number(req.params.id);
  const estatus = String(req.body?.estatus || '').toUpperCase();
  if (!Number.isInteger(id) || !['ACTIVO', 'INACTIVO', 'EN_REVISION', 'SUSPENDIDO'].includes(estatus)) {
    return res.status(400).json({ ok: false, error: 'Parámetros inválidos.' });
  }

  try {
    const [result] = await pool.query(`UPDATE marketplace_master SET estatus = ? WHERE marketplace_id = ?`, [estatus, id]);
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Tienda no encontrada.' });
    return res.json({ ok: true, mensaje: `Tienda marcada como ${estatus}.` });
  } catch (err) {
    console.error('Error cambiarEstadoMarketplace:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo cambiar el estatus.' });
  }
}

async function eliminarMarketplace(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ ok: false, error: 'ID inválido.' });

  try {
    const [result] = await pool.query('DELETE FROM marketplace_master WHERE marketplace_id = ?', [id]);
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Tienda no encontrada.' });
    return res.json({ ok: true, mensaje: 'Tienda eliminada.' });
  } catch (err) {
    if (err.code === 'ER_ROW_IS_REFERENCED_2') {
      return res.status(409).json({ ok: false, error: 'Tiene publicaciones asociadas. Cámbiala a INACTIVO en su lugar.' });
    }
    console.error('Error eliminarMarketplace:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo eliminar la tienda.' });
  }
}

/* ============================================================================
   2. PRODUCTOS E INVENTARIO (productos_inventario)
   ============================================================================ */
async function queryProductos() {
  const [rows] = await pool.query(
    `SELECT p.*,
            cj.razon_social AS actor_nombre,
            c.descripcion AS categoria_nombre,
            s.descripcion AS subespecialidad_nombre,
            u.codigo_unidad
     FROM productos_inventario p
     INNER JOIN clientes_juridicos cj ON cj.actor_id = p.actor_id
     INNER JOIN categoria c ON c.categoria_id = p.categoria_id
     INNER JOIN subespecialidad s ON s.subespecialidad_id = p.subespecialidad_id
     INNER JOIN unidades_medida u ON u.unidad_medida_id = p.unidad_medida_id
     ORDER BY p.producto_id DESC`
  );
  return rows.map((r) => ({
    ...r,
    precio_fmt: Number(r.precio_dolar || 0).toFixed(2),
    oferta_fmt: r.precio_oferta_dolar ? Number(r.precio_oferta_dolar).toFixed(2) : '',
    tiene_oferta: Boolean(r.precio_oferta_dolar),
    es_flete: Boolean(r.requiere_flete_pesado),
    aplica_iva_bool: Boolean(r.aplica_iva),
    estado_slug: toBadgeSlug(r.estatus),
    es_disponible: r.estatus === 'DISPONIBLE',
  }));
}

async function renderProductos(req, res) {
  try {
    const [productos, clientesJuridicos, [categorias], [subespecialidades], [unidades]] = await Promise.all([
      queryProductos(),
      queryClientesJuridicosActivos(),
      pool.query(`SELECT categoria_id, descripcion FROM categoria ORDER BY descripcion ASC`),
      pool.query(`SELECT subespecialidad_id, categoria_id, descripcion FROM subespecialidad ORDER BY descripcion ASC`),
      pool.query(`SELECT unidad_medida_id, codigo_unidad, descripcion FROM unidades_medida ORDER BY codigo_unidad ASC`),
    ]);

    return res.render('cruds/productos', {
      title: 'Productos e Inventario | ConstruGuía',
      navItems: buildNav('productos'),
      productos,
      clientesJuridicos,
      categorias,
      subespecialidades,
      unidades,
    });
  } catch (err) {
    console.error('Error renderProductos:', err);
    return res.status(500).send('Error cargando Productos e Inventario.');
  }
}

async function listarProductos(req, res) {
  try {
    return res.json({ ok: true, registros: await queryProductos() });
  } catch (err) {
    console.error('Error listarProductos:', err);
    return res.status(500).json({ ok: false, error: 'Error consultando productos.' });
  }
}

function validarProducto(b) {
  const actor_id = Number(b.actor_id);
  const categoria_id = Number(b.categoria_id);
  const subespecialidad_id = Number(b.subespecialidad_id);
  const unidad_medida_id = Number(b.unidad_medida_id);
  const tipo_producto = String(b.tipo_producto || 'PRODUCTO').toUpperCase();
  const tipo_oferta = String(b.tipo_oferta || 'PRODUCTO_FISICO').toUpperCase();
  const condicion_producto = String(b.condicion_producto || 'NUEVO').toUpperCase();
  const estatus = String(b.estatus || 'DISPONIBLE').toUpperCase();

  const sku_interno = String(b.sku_interno || '').trim().toUpperCase();
  const codigo_ean_upc = String(b.codigo_ean_upc || '').trim() || null;
  const nombre_producto = String(b.nombre_producto || '').trim();
  const rawSlug = String(b.slug_producto || '').trim().replace(/^\/?producto\//i, '');
  const slug_producto = toSlug(rawSlug || nombre_producto);
  const desc_producto = String(b.desc_producto || '').trim();
  const marca = String(b.marca || '').trim() || null;
  const modelo_referencia = String(b.modelo_referencia || '').trim() || null;

  const precio_dolar = Number(b.precio_dolar);
  const ofertaRaw = b.precio_oferta_dolar !== '' && b.precio_oferta_dolar !== null && b.precio_oferta_dolar !== undefined
    ? Number(b.precio_oferta_dolar)
    : null;
  const cantidad_disp = Math.max(0, parseInt(b.cantidad_disp, 10) || 0);
  const stock_minimo_alerta = Math.max(0, parseInt(b.stock_minimo_alerta, 10) || 0);
  const pedido_minimo = Math.max(1, parseInt(b.pedido_minimo, 10) || 1);
  const peso_kg = b.peso_kg !== '' && b.peso_kg !== null && b.peso_kg !== undefined ? Number(b.peso_kg) : null;
  const tiempo_despacho_horas = Math.max(0, parseInt(b.tiempo_despacho_horas, 10) || 24);

  if (!Number.isInteger(actor_id) || actor_id <= 0) return { error: 'Debes seleccionar la empresa propietaria.' };
  if (!Number.isInteger(categoria_id) || categoria_id <= 0) return { error: 'Debes seleccionar una categoría.' };
  if (!Number.isInteger(subespecialidad_id) || subespecialidad_id <= 0) return { error: 'Debes seleccionar una subespecialidad.' };
  if (!Number.isInteger(unidad_medida_id) || unidad_medida_id <= 0) return { error: 'Debes seleccionar una unidad de medida.' };
  if (!sku_interno || sku_interno.length > 60) return { error: 'El SKU interno es obligatorio (máx. 60 caracteres).' };
  if (!nombre_producto || nombre_producto.length > 180) return { error: 'El nombre del producto es obligatorio (máx. 180 caracteres).' };
  if (!slug_producto || slug_producto.length > 200) return { error: 'El slug URL es obligatorio.' };
  if (!desc_producto) return { error: 'La descripción del producto es obligatoria.' };
  if (!['PRODUCTO', 'SERVICIO'].includes(tipo_producto)) return { error: 'Tipo de producto inválido.' };
  if (!['PRODUCTO_FISICO', 'SERVICIO_TECNICO', 'ALQUILER_MAQUINARIA'].includes(tipo_oferta)) return { error: 'Tipo de oferta inválido.' };
  if (!['NUEVO', 'REACONDICIONADO', 'USADO_CERTIFICADO'].includes(condicion_producto)) return { error: 'Condición inválida.' };
  if (!['DISPONIBLE', 'AGOTADO', 'INACTIVO', 'PAUSADO_MODERACION'].includes(estatus)) return { error: 'Estatus inválido.' };
  if (!Number.isFinite(precio_dolar) || precio_dolar <= 0) return { error: 'El precio en USD debe ser mayor a 0.' };
  if (ofertaRaw !== null) {
    if (!Number.isFinite(ofertaRaw) || ofertaRaw <= 0 || ofertaRaw >= precio_dolar) {
      return { error: 'El precio de oferta debe ser mayor a 0 y menor al precio regular.' };
    }
  }
  if (peso_kg !== null && (!Number.isFinite(peso_kg) || peso_kg < 0)) {
    return { error: 'El peso en kg debe ser un número positivo.' };
  }

  return {
    tipo_producto,
    actor_id,
    categoria_id,
    subespecialidad_id,
    unidad_medida_id,
    sku_interno,
    codigo_ean_upc: codigo_ean_upc ? codigo_ean_upc.slice(0, 30) : null,
    nombre_producto,
    slug_producto,
    desc_producto,
    marca: marca ? marca.slice(0, 80) : null,
    modelo_referencia: modelo_referencia ? modelo_referencia.slice(0, 80) : null,
    condicion_producto,
    tipo_oferta,
    precio_dolar,
    precio_oferta_dolar: ofertaRaw,
    aplica_iva: b.aplica_iva ? 1 : 0,
    cantidad_disp,
    stock_minimo_alerta,
    pedido_minimo,
    peso_kg,
    requiere_flete_pesado: b.requiere_flete_pesado ? 1 : 0,
    tiempo_despacho_horas,
    estatus,
  };
}

async function crearProducto(req, res) {
  const d = validarProducto(req.body || {});
  if (d.error) return res.status(400).json({ ok: false, error: d.error });

  try {
    const [result] = await pool.query(
      `INSERT INTO productos_inventario (
        tipo_producto, actor_id, categoria_id, subespecialidad_id, unidad_medida_id,
        sku_interno, codigo_ean_upc, nombre_producto, slug_producto, desc_producto,
        marca, modelo_referencia, condicion_producto, tipo_oferta,
        precio_dolar, precio_oferta_dolar, aplica_iva,
        cantidad_disp, stock_minimo_alerta, pedido_minimo,
        peso_kg, requiere_flete_pesado, tiempo_despacho_horas, estatus
      ) VALUES (?,?,?,?,?, ?,?,?,?,?, ?,?,?,?, ?,?,?, ?,?,?, ?,?,?,?)`,
      [
        d.tipo_producto, d.actor_id, d.categoria_id, d.subespecialidad_id, d.unidad_medida_id,
        d.sku_interno, d.codigo_ean_upc, d.nombre_producto, d.slug_producto, d.desc_producto,
        d.marca, d.modelo_referencia, d.condicion_producto, d.tipo_oferta,
        d.precio_dolar, d.precio_oferta_dolar, d.aplica_iva,
        d.cantidad_disp, d.stock_minimo_alerta, d.pedido_minimo,
        d.peso_kg, d.requiere_flete_pesado, d.tiempo_despacho_horas, d.estatus,
      ]
    );
    return res.status(201).json({ ok: true, id: result.insertId, mensaje: 'Producto registrado correctamente.' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ ok: false, error: 'Ya existe un producto con ese SKU para esa empresa o con ese slug URL.' });
    }
    console.error('Error crearProducto:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo registrar el producto.' });
  }
}

async function actualizarProducto(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ ok: false, error: 'ID inválido.' });

  const d = validarProducto(req.body || {});
  if (d.error) return res.status(400).json({ ok: false, error: d.error });

  try {
    const [result] = await pool.query(
      `UPDATE productos_inventario
       SET tipo_producto = ?, actor_id = ?, categoria_id = ?, subespecialidad_id = ?, unidad_medida_id = ?,
           sku_interno = ?, codigo_ean_upc = ?, nombre_producto = ?, slug_producto = ?, desc_producto = ?,
           marca = ?, modelo_referencia = ?, condicion_producto = ?, tipo_oferta = ?,
           precio_dolar = ?, precio_oferta_dolar = ?, aplica_iva = ?,
           cantidad_disp = ?, stock_minimo_alerta = ?, pedido_minimo = ?,
           peso_kg = ?, requiere_flete_pesado = ?, tiempo_despacho_horas = ?, estatus = ?
       WHERE producto_id = ?`,
      [
        d.tipo_producto, d.actor_id, d.categoria_id, d.subespecialidad_id, d.unidad_medida_id,
        d.sku_interno, d.codigo_ean_upc, d.nombre_producto, d.slug_producto, d.desc_producto,
        d.marca, d.modelo_referencia, d.condicion_producto, d.tipo_oferta,
        d.precio_dolar, d.precio_oferta_dolar, d.aplica_iva,
        d.cantidad_disp, d.stock_minimo_alerta, d.pedido_minimo,
        d.peso_kg, d.requiere_flete_pesado, d.tiempo_despacho_horas, d.estatus, id,
      ]
    );
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Producto no encontrado.' });
    return res.json({ ok: true, mensaje: 'Producto actualizado correctamente.' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ ok: false, error: 'Ese SKU o slug URL ya está asignado a otro producto.' });
    }
    console.error('Error actualizarProducto:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo actualizar el producto.' });
  }
}

async function cambiarEstadoProducto(req, res) {
  const id = Number(req.params.id);
  const estatus = String(req.body?.estatus || '').toUpperCase();
  if (!Number.isInteger(id) || !['DISPONIBLE', 'AGOTADO', 'INACTIVO', 'PAUSADO_MODERACION'].includes(estatus)) {
    return res.status(400).json({ ok: false, error: 'Parámetros inválidos.' });
  }

  try {
    const [result] = await pool.query(`UPDATE productos_inventario SET estatus = ? WHERE producto_id = ?`, [estatus, id]);
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Producto no encontrado.' });
    return res.json({ ok: true, mensaje: `Producto marcado como ${estatus}.` });
  } catch (err) {
    console.error('Error cambiarEstadoProducto:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo cambiar el estatus.' });
  }
}

async function eliminarProducto(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ ok: false, error: 'ID inválido.' });

  try {
    const [result] = await pool.query('DELETE FROM productos_inventario WHERE producto_id = ?', [id]);
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Producto no encontrado.' });
    return res.json({ ok: true, mensaje: 'Producto eliminado.' });
  } catch (err) {
    if (err.code === 'ER_ROW_IS_REFERENCED_2') {
      return res.status(409).json({ ok: false, error: 'El producto tiene imágenes, vitrina o reseñas asociadas. Márcalo como INACTIVO.' });
    }
    console.error('Error eliminarProducto:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo eliminar el producto.' });
  }
}

/* ============================================================================
   3. VITRINA / PRODUCTOS EN MARKETPLACE (marketplace_productos)
   ============================================================================ */
async function queryPublicaciones() {
  const [rows] = await pool.query(
    `SELECT mp.*,
            mm.nombre_tienda,
            cj.razon_social AS actor_nombre,
            p.nombre_producto,
            p.sku_interno
     FROM marketplace_productos mp
     INNER JOIN marketplace_master mm ON mm.marketplace_id = mp.marketplace_id
     INNER JOIN clientes_juridicos cj ON cj.actor_id = mp.actor_id
     INNER JOIN productos_inventario p ON p.producto_id = mp.producto_id
     ORDER BY mp.destacado_tienda DESC, mp.orden_vitrina ASC, mp.creado_en DESC`
  );
  return rows.map((r) => ({
    ...r,
    es_destacado: Boolean(r.destacado_tienda),
    es_publicado: r.estatus_publicacion === 'PUBLICADO',
    estado_slug: toBadgeSlug(r.estatus_publicacion),
    clave_compuesta: `${r.marketplace_id}|${r.actor_id}|${r.producto_id}`,
  }));
}

async function renderPublicaciones(req, res) {
  try {
    const [publicaciones, tiendas, productos] = await Promise.all([
      queryPublicaciones(),
      queryMarketplaces(),
      queryProductos(),
    ]);
    return res.render('cruds/productos-marketplace', {
      title: 'Productos en Marketplace | ConstruGuía',
      navItems: buildNav('productos-marketplace'),
      publicaciones,
      tiendas,
      productos,
    });
  } catch (err) {
    console.error('Error renderPublicaciones:', err);
    return res.status(500).send('Error cargando Vitrina Marketplace.');
  }
}

async function listarPublicaciones(req, res) {
  try {
    return res.json({ ok: true, registros: await queryPublicaciones() });
  } catch (err) {
    console.error('Error listarPublicaciones:', err);
    return res.status(500).json({ ok: false, error: 'Error consultando publicaciones.' });
  }
}

async function guardarPublicacion(req, res) {
  const b = req.body || {};
  const marketplace_id = Number(b.marketplace_id);
  const producto_id = Number(b.producto_id);
  const destacado_tienda = b.destacado_tienda ? 1 : 0;
  const orden_vitrina = Math.min(65535, Math.max(0, parseInt(b.orden_vitrina, 10) || 0));
  const estatus_publicacion = String(b.estatus_publicacion || 'PUBLICADO').toUpperCase();

  if (!Number.isInteger(marketplace_id) || marketplace_id <= 0) {
    return res.status(400).json({ ok: false, error: 'Debes seleccionar una tienda Marketplace.' });
  }
  if (!Number.isInteger(producto_id) || producto_id <= 0) {
    return res.status(400).json({ ok: false, error: 'Debes seleccionar un producto de inventario.' });
  }
  if (!['PUBLICADO', 'OCULTO', 'REVISION_PENDIENTE'].includes(estatus_publicacion)) {
    return res.status(400).json({ ok: false, error: 'Estatus de publicación inválido.' });
  }

  try {
    const [[tienda]] = await pool.query(
      `SELECT actor_id FROM marketplace_master WHERE marketplace_id = ? LIMIT 1`,
      [marketplace_id]
    );
    const [[prod]] = await pool.query(
      `SELECT actor_id FROM productos_inventario WHERE producto_id = ? LIMIT 1`,
      [producto_id]
    );
    if (!tienda || !prod) {
      return res.status(404).json({ ok: false, error: 'Tienda o producto no encontrado.' });
    }
    if (Number(tienda.actor_id) !== Number(prod.actor_id)) {
      return res.status(400).json({
        ok: false,
        error: 'El producto seleccionado pertenece a otra empresa. Solo puedes publicar productos del dueño de esta tienda.',
      });
    }

    await pool.query(
      `INSERT INTO marketplace_productos
        (marketplace_id, actor_id, producto_id, destacado_tienda, orden_vitrina, estatus_publicacion)
       VALUES (?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         destacado_tienda = VALUES(destacado_tienda),
         orden_vitrina = VALUES(orden_vitrina),
         estatus_publicacion = VALUES(estatus_publicacion)`,
      [marketplace_id, tienda.actor_id, producto_id, destacado_tienda, orden_vitrina, estatus_publicacion]
    );
    return res.status(201).json({ ok: true, mensaje: 'Publicación en vitrina guardada correctamente.' });
  } catch (err) {
    if (err.errno === 1644) return res.status(400).json({ ok: false, error: err.sqlMessage });
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ ok: false, error: 'Ese producto ya está publicado en una vitrina.' });
    }
    console.error('Error guardarPublicacion:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo guardar la publicación.' });
  }
}

async function cambiarEstadoPublicacion(req, res) {
  const marketplaceId = Number(req.params.marketplaceId);
  const actorId = Number(req.params.actorId);
  const productoId = Number(req.params.productoId);
  const estatus = String(req.body?.estatus_publicacion || '').toUpperCase();

  if (!['PUBLICADO', 'OCULTO', 'REVISION_PENDIENTE'].includes(estatus)) {
    return res.status(400).json({ ok: false, error: 'Estatus inválido.' });
  }

  try {
    const [result] = await pool.query(
      `UPDATE marketplace_productos
       SET estatus_publicacion = ?
       WHERE marketplace_id = ? AND actor_id = ? AND producto_id = ?`,
      [estatus, marketplaceId, actorId, productoId]
    );
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Publicación no encontrada.' });
    return res.json({ ok: true, mensaje: `Publicación actualizada a ${estatus}.` });
  } catch (err) {
    console.error('Error cambiarEstadoPublicacion:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo cambiar el estatus.' });
  }
}

async function eliminarPublicacion(req, res) {
  const marketplaceId = Number(req.params.marketplaceId);
  const actorId = Number(req.params.actorId);
  const productoId = Number(req.params.productoId);

  try {
    const [result] = await pool.query(
      `DELETE FROM marketplace_productos
       WHERE marketplace_id = ? AND actor_id = ? AND producto_id = ?`,
      [marketplaceId, actorId, productoId]
    );
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Publicación no encontrada.' });
    return res.json({ ok: true, mensaje: 'Publicación eliminada de la vitrina.' });
  } catch (err) {
    console.error('Error eliminarPublicacion:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo eliminar la publicación.' });
  }
}

module.exports = {
  MARKETPLACE_NAV,
  buildNav,
  renderMarketplaces, listarMarketplaces, crearMarketplace, actualizarMarketplace, cambiarEstadoMarketplace, eliminarMarketplace,
  renderProductos, listarProductos, crearProducto, actualizarProducto, cambiarEstadoProducto, eliminarProducto,
  renderPublicaciones, listarPublicaciones, guardarPublicacion, cambiarEstadoPublicacion, eliminarPublicacion,
};
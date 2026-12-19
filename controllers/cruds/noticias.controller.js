const crypto = require('crypto');
const { pool } = require('../../config/db');

const NOTICIAS_NAV = Object.freeze([
  { slug: 'hub', label: '← Hub CRUDs', href: '/cruds' },
  { slug: 'noticias-categorias', label: 'Categorías', href: '/cruds/noticias-categorias' },
  { slug: 'noticias-autores', label: 'Autores / Editoriales', href: '/cruds/noticias-autores' },
  { slug: 'noticias-etiquetas', label: 'Etiquetas', href: '/cruds/noticias-etiquetas' },
  { slug: 'noticias-articulos', label: 'Artículos', href: '/cruds/noticias-articulos' },
  { slug: 'noticias-publico', label: 'Ver Portal Público ↗', href: '/noticias' },
]);

const buildNav = (activoSlug) =>
  NOTICIAS_NAV.map((item) => ({ ...item, activo: item.slug === activoSlug }));

const TIPOS_CONTENIDO = [
  'NOTICIA',
  'REPORTAJE',
  'VIDEO_REPORTAJE',
  'ENTREVISTA',
  'NOVEDAD_PORTAL',
  'GUIA_TECNICA',
];
const PLATAFORMAS_VIDEO = ['NINGUNO', 'YOUTUBE', 'VIMEO', 'MP4_CDN'];
const ESTADOS_ARTICULO = ['BORRADOR', 'EN_REVISION', 'PROGRAMADO', 'PUBLICADO', 'ARCHIVADO'];

const pad2 = (n) => String(n).padStart(2, '0');
const toSlugClass = (v) => String(v || '').toLowerCase().trim().replace(/\s+/g, '_');

const slugify = (text = '', maxLen = 100) =>
  String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, maxLen);

const formatDateTime = (val) => {
  if (!val) return '-';
  if (val instanceof Date) {
    return `${val.getFullYear()}-${pad2(val.getMonth() + 1)}-${pad2(val.getDate())} ${pad2(val.getHours())}:${pad2(val.getMinutes())}`;
  }
  return String(val).replace('T', ' ').slice(0, 16);
};

const toDateTimeLocal = (val) => {
  if (!val) return '';
  if (val instanceof Date) {
    return `${val.getFullYear()}-${pad2(val.getMonth() + 1)}-${pad2(val.getDate())}T${pad2(val.getHours())}:${pad2(val.getMinutes())}`;
  }
  const s = String(val).trim().replace(' ', 'T');
  return s.length >= 16 ? s.slice(0, 16) : '';
};

const toSqlDateTime = (val) => {
  const s = String(val || '').trim();
  if (!s) return null;
  const clean = s.replace('T', ' ');
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(clean)) return `${clean}:00`;
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(clean)) return clean;
  return null;
};

const calcularTiempoLectura = (html = '') => {
  const plano = String(html || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  return Math.max(1, Math.ceil(plano.length / 1000));
};

const formatDuracion = (seg) => {
  const n = Number(seg) || 0;
  if (n <= 0) return '';
  const m = Math.floor(n / 60);
  const s = n % 60;
  return `${pad2(m)}:${pad2(s)}`;
};

const getAdminIdentificador = (req, res) => {
  const u = req.usuario || res.locals.usuario || null;
  return String(u?.nombre_mostrar || u?.correo_e || u?.usuario_id || 'ADMIN_SISTEMA').slice(0, 100);
};

/* ============================================================================
   1. CATEGORÍAS EDITORIALES (noticias_categorias)
   ============================================================================ */
async function queryCategorias() {
  const [rows] = await pool.query(
    `SELECT c.*,
            (SELECT COUNT(*) FROM noticias_articulos a WHERE a.categoria_noticia_id = c.categoria_noticia_id) AS total_articulos
     FROM noticias_categorias c
     ORDER BY c.orden_visualizacion ASC, c.categoria_noticia_id ASC`
  );
  return rows.map((r) => ({
    ...r,
    es_activo: r.estatus === 'ACTIVO',
    estado_slug: toSlugClass(r.estatus),
    creado_fmt: formatDateTime(r.creado_en),
  }));
}

async function renderCategorias(req, res) {
  try {
    return res.render('cruds/noticias-categorias', {
      title: 'Categorías de Noticias | ConstruGuía',
      navItems: buildNav('noticias-categorias'),
      categorias: await queryCategorias(),
    });
  } catch (err) {
    console.error('Error renderCategorias:', err);
    return res.status(500).send('Error cargando Categorías de Noticias.');
  }
}

async function listarCategorias(req, res) {
  try {
    return res.json({ ok: true, registros: await queryCategorias() });
  } catch (err) {
    console.error('Error listarCategorias:', err);
    return res.status(500).json({ ok: false, error: 'Error consultando categorías.' });
  }
}

function validarCategoria(b) {
  const nombre_categoria = String(b.nombre_categoria || '').trim();
  const slug_categoria = slugify(b.slug_categoria || nombre_categoria, 100);
  const descripcion = String(b.descripcion || '').trim().slice(0, 255) || null;
  const color_badge_hex = /^#[0-9A-Fa-f]{6}$/.test(String(b.color_badge_hex || '').trim())
    ? String(b.color_badge_hex).trim().toUpperCase()
    : '#1E3A8A';
  const icono_ui = String(b.icono_ui || '').trim().slice(0, 40) || null;
  const orden_visualizacion = parseInt(b.orden_visualizacion, 10) || 1;
  const estatus = String(b.estatus || 'ACTIVO').toUpperCase();

  if (!nombre_categoria || nombre_categoria.length > 80) return { error: 'El nombre es obligatorio (máx. 80 caracteres).' };
  if (!slug_categoria) return { error: 'No se pudo generar un slug válido.' };
  if (orden_visualizacion < 1) return { error: 'El orden debe ser mayor o igual a 1.' };
  if (!['ACTIVO', 'INACTIVO'].includes(estatus)) return { error: 'Estatus inválido.' };

  return { nombre_categoria, slug_categoria, descripcion, color_badge_hex, icono_ui, orden_visualizacion, estatus };
}

async function crearCategoria(req, res) {
  const d = validarCategoria(req.body || {});
  if (d.error) return res.status(400).json({ ok: false, error: d.error });
  try {
    const [result] = await pool.query(
      `INSERT INTO noticias_categorias
        (nombre_categoria, slug_categoria, descripcion, color_badge_hex, icono_ui, orden_visualizacion, estatus)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [d.nombre_categoria, d.slug_categoria, d.descripcion, d.color_badge_hex, d.icono_ui, d.orden_visualizacion, d.estatus]
    );
    return res.status(201).json({ ok: true, id: result.insertId, mensaje: 'Categoría editorial creada.' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ ok: false, error: 'Ya existe una categoría con ese nombre o slug.' });
    console.error('Error crearCategoria:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo crear la categoría.' });
  }
}

async function actualizarCategoria(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ ok: false, error: 'ID inválido.' });
  const d = validarCategoria(req.body || {});
  if (d.error) return res.status(400).json({ ok: false, error: d.error });

  try {
    const [result] = await pool.query(
      `UPDATE noticias_categorias
       SET nombre_categoria = ?, slug_categoria = ?, descripcion = ?,
           color_badge_hex = ?, icono_ui = ?, orden_visualizacion = ?, estatus = ?
       WHERE categoria_noticia_id = ?`,
      [d.nombre_categoria, d.slug_categoria, d.descripcion, d.color_badge_hex, d.icono_ui, d.orden_visualizacion, d.estatus, id]
    );
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Categoría no encontrada.' });
    return res.json({ ok: true, mensaje: 'Categoría actualizada correctamente.' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ ok: false, error: 'Ya existe otra categoría con ese nombre o slug.' });
    console.error('Error actualizarCategoria:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo actualizar la categoría.' });
  }
}

async function cambiarEstadoCategoria(req, res) {
  const id = Number(req.params.id);
  const estatus = String(req.body?.estatus || '').toUpperCase();
  if (!Number.isInteger(id) || !['ACTIVO', 'INACTIVO'].includes(estatus)) {
    return res.status(400).json({ ok: false, error: 'Parámetros inválidos.' });
  }
  try {
    const [result] = await pool.query(`UPDATE noticias_categorias SET estatus = ? WHERE categoria_noticia_id = ?`, [estatus, id]);
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Categoría no encontrada.' });
    return res.json({ ok: true, mensaje: `Categoría marcada como ${estatus}.` });
  } catch (err) {
    console.error('Error cambiarEstadoCategoria:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo cambiar el estatus.' });
  }
}

async function eliminarCategoria(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ ok: false, error: 'ID inválido.' });
  try {
    const [result] = await pool.query(`DELETE FROM noticias_categorias WHERE categoria_noticia_id = ?`, [id]);
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Categoría no encontrada.' });
    return res.json({ ok: true, mensaje: 'Categoría eliminada.' });
  } catch (err) {
    if (err.code === 'ER_ROW_IS_REFERENCED_2') {
      return res.status(409).json({ ok: false, error: 'Tiene artículos asociados. Inactívala en lugar de eliminarla.' });
    }
    console.error('Error eliminarCategoria:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo eliminar.' });
  }
}

/* ============================================================================
   2. AUTORES / EDITORIALES (noticias_autores_editoriales)
   ============================================================================ */
async function queryAutores() {
  const [rows] = await pool.query(
    `SELECT au.*,
            (SELECT COUNT(*) FROM noticias_articulos a WHERE a.autor_editorial_id = au.autor_editorial_id) AS total_articulos
     FROM noticias_autores_editoriales au
     ORDER BY au.autor_editorial_id DESC`
  );
  return rows.map((r) => ({
    ...r,
    es_activo: r.estatus === 'ACTIVO',
    estado_slug: toSlugClass(r.estatus),
    creado_fmt: formatDateTime(r.creado_en),
  }));
}

async function renderAutores(req, res) {
  try {
    return res.render('cruds/noticias-autores', {
      title: 'Autores y Editoriales | ConstruGuía',
      navItems: buildNav('noticias-autores'),
      autores: await queryAutores(),
    });
  } catch (err) {
    console.error('Error renderAutores:', err);
    return res.status(500).send('Error cargando Autores Editoriales.');
  }
}

async function listarAutores(req, res) {
  try {
    return res.json({ ok: true, registros: await queryAutores() });
  } catch (err) {
    console.error('Error listarAutores:', err);
    return res.status(500).json({ ok: false, error: 'Error consultando autores.' });
  }
}

function validarAutor(b) {
  const nombre_completo = String(b.nombre_completo || '').trim();
  const cargo_editorial = String(b.cargo_editorial || 'Redacción Editorial').trim();
  const biografia_corta = String(b.biografia_corta || '').trim().slice(0, 300) || null;
  const avatar_url = String(b.avatar_url || '').trim().slice(0, 500) || null;
  const email_editorial = String(b.email_editorial || '').trim().toLowerCase().slice(0, 180) || null;
  const red_linkedin_url = String(b.red_linkedin_url || '').trim().slice(0, 255) || null;
  const estatus = String(b.estatus || 'ACTIVO').toUpperCase();

  if (!nombre_completo || nombre_completo.length > 120) return { error: 'El nombre completo es obligatorio (máx. 120 caracteres).' };
  if (!cargo_editorial || cargo_editorial.length > 100) return { error: 'El cargo editorial es obligatorio (máx. 100 caracteres).' };
  if (email_editorial && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email_editorial)) return { error: 'Correo editorial inválido.' };
  if (!['ACTIVO', 'INACTIVO'].includes(estatus)) return { error: 'Estatus inválido.' };

  return { nombre_completo, cargo_editorial, biografia_corta, avatar_url, email_editorial, red_linkedin_url, estatus };
}

async function crearAutor(req, res) {
  const d = validarAutor(req.body || {});
  if (d.error) return res.status(400).json({ ok: false, error: d.error });
  try {
    const [result] = await pool.query(
      `INSERT INTO noticias_autores_editoriales
        (nombre_completo, cargo_editorial, biografia_corta, avatar_url, email_editorial, red_linkedin_url, estatus)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [d.nombre_completo, d.cargo_editorial, d.biografia_corta, d.avatar_url, d.email_editorial, d.red_linkedin_url, d.estatus]
    );
    return res.status(201).json({ ok: true, id: result.insertId, mensaje: 'Autor / Editorial registrado.' });
  } catch (err) {
    console.error('Error crearAutor:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo registrar el autor.' });
  }
}

async function actualizarAutor(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ ok: false, error: 'ID inválido.' });
  const d = validarAutor(req.body || {});
  if (d.error) return res.status(400).json({ ok: false, error: d.error });

  try {
    const [result] = await pool.query(
      `UPDATE noticias_autores_editoriales
       SET nombre_completo = ?, cargo_editorial = ?, biografia_corta = ?,
           avatar_url = ?, email_editorial = ?, red_linkedin_url = ?, estatus = ?
       WHERE autor_editorial_id = ?`,
      [d.nombre_completo, d.cargo_editorial, d.biografia_corta, d.avatar_url, d.email_editorial, d.red_linkedin_url, d.estatus, id]
    );
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Autor no encontrado.' });
    return res.json({ ok: true, mensaje: 'Autor / Editorial actualizado.' });
  } catch (err) {
    console.error('Error actualizarAutor:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo actualizar.' });
  }
}

async function cambiarEstadoAutor(req, res) {
  const id = Number(req.params.id);
  const estatus = String(req.body?.estatus || '').toUpperCase();
  if (!Number.isInteger(id) || !['ACTIVO', 'INACTIVO'].includes(estatus)) {
    return res.status(400).json({ ok: false, error: 'Parámetros inválidos.' });
  }
  try {
    const [result] = await pool.query(`UPDATE noticias_autores_editoriales SET estatus = ? WHERE autor_editorial_id = ?`, [estatus, id]);
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Autor no encontrado.' });
    return res.json({ ok: true, mensaje: `Autor marcado como ${estatus}.` });
  } catch (err) {
    console.error('Error cambiarEstadoAutor:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo cambiar el estatus.' });
  }
}

async function eliminarAutor(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ ok: false, error: 'ID inválido.' });
  try {
    const [result] = await pool.query(`DELETE FROM noticias_autores_editoriales WHERE autor_editorial_id = ?`, [id]);
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Autor no encontrado.' });
    return res.json({ ok: true, mensaje: 'Autor eliminado.' });
  } catch (err) {
    if (err.code === 'ER_ROW_IS_REFERENCED_2') {
      return res.status(409).json({ ok: false, error: 'Tiene artículos publicados. Inactívalo en su lugar.' });
    }
    console.error('Error eliminarAutor:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo eliminar.' });
  }
}

/* ============================================================================
   3. ETIQUETAS / TAGS (noticias_etiquetas)
   ============================================================================ */
async function queryEtiquetas() {
  const [rows] = await pool.query(
    `SELECT e.*,
            (SELECT COUNT(*) FROM noticias_articulos_etiquetas ae WHERE ae.etiqueta_id = e.etiqueta_id) AS total_usos
     FROM noticias_etiquetas e
     ORDER BY e.nombre_etiqueta ASC`
  );
  return rows.map((r) => ({
    ...r,
    es_activo: r.estatus === 'ACTIVO',
    estado_slug: toSlugClass(r.estatus),
    creado_fmt: formatDateTime(r.creado_en),
  }));
}

async function renderEtiquetas(req, res) {
  try {
    return res.render('cruds/noticias-etiquetas', {
      title: 'Etiquetas de Noticias y Blogs | ConstruGuía',
      navItems: buildNav('noticias-etiquetas'),
      etiquetas: await queryEtiquetas(),
    });
  } catch (err) {
    console.error('Error renderEtiquetas:', err);
    return res.status(500).send('Error cargando Etiquetas.');
  }
}

async function listarEtiquetas(req, res) {
  try {
    return res.json({ ok: true, registros: await queryEtiquetas() });
  } catch (err) {
    console.error('Error listarEtiquetas:', err);
    return res.status(500).json({ ok: false, error: 'Error consultando etiquetas.' });
  }
}

function validarEtiqueta(b) {
  const nombre_etiqueta = String(b.nombre_etiqueta || '').trim();
  const slug_etiqueta = slugify(b.slug_etiqueta || nombre_etiqueta, 80);
  const estatus = String(b.estatus || 'ACTIVO').toUpperCase();

  if (!nombre_etiqueta || nombre_etiqueta.length > 60) return { error: 'El nombre es obligatorio (máx. 60 caracteres).' };
  if (!slug_etiqueta) return { error: 'No se pudo generar un slug válido.' };
  if (!['ACTIVO', 'INACTIVO'].includes(estatus)) return { error: 'Estatus inválido.' };

  return { nombre_etiqueta, slug_etiqueta, estatus };
}

async function crearEtiqueta(req, res) {
  const d = validarEtiqueta(req.body || {});
  if (d.error) return res.status(400).json({ ok: false, error: d.error });
  try {
    const [result] = await pool.query(
      `INSERT INTO noticias_etiquetas (nombre_etiqueta, slug_etiqueta, estatus) VALUES (?, ?, ?)`,
      [d.nombre_etiqueta, d.slug_etiqueta, d.estatus]
    );
    return res.status(201).json({ ok: true, id: result.insertId, mensaje: 'Etiqueta creada.' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ ok: false, error: 'Ya existe una etiqueta con ese nombre o slug.' });
    console.error('Error crearEtiqueta:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo crear la etiqueta.' });
  }
}

async function actualizarEtiqueta(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ ok: false, error: 'ID inválido.' });
  const d = validarEtiqueta(req.body || {});
  if (d.error) return res.status(400).json({ ok: false, error: d.error });

  try {
    const [result] = await pool.query(
      `UPDATE noticias_etiquetas SET nombre_etiqueta = ?, slug_etiqueta = ?, estatus = ? WHERE etiqueta_id = ?`,
      [d.nombre_etiqueta, d.slug_etiqueta, d.estatus, id]
    );
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Etiqueta no encontrada.' });
    return res.json({ ok: true, mensaje: 'Etiqueta actualizada.' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ ok: false, error: 'Ese nombre o slug ya pertenecen a otra etiqueta.' });
    console.error('Error actualizarEtiqueta:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo actualizar.' });
  }
}

async function cambiarEstadoEtiqueta(req, res) {
  const id = Number(req.params.id);
  const estatus = String(req.body?.estatus || '').toUpperCase();
  if (!Number.isInteger(id) || !['ACTIVO', 'INACTIVO'].includes(estatus)) {
    return res.status(400).json({ ok: false, error: 'Parámetros inválidos.' });
  }
  try {
    const [result] = await pool.query(`UPDATE noticias_etiquetas SET estatus = ? WHERE etiqueta_id = ?`, [estatus, id]);
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Etiqueta no encontrada.' });
    return res.json({ ok: true, mensaje: `Etiqueta marcada como ${estatus}.` });
  } catch (err) {
    console.error('Error cambiarEstadoEtiqueta:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo cambiar el estatus.' });
  }
}

async function eliminarEtiqueta(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ ok: false, error: 'ID inválido.' });
  try {
    const [result] = await pool.query(`DELETE FROM noticias_etiquetas WHERE etiqueta_id = ?`, [id]);
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Etiqueta no encontrada.' });
    return res.json({ ok: true, mensaje: 'Etiqueta eliminada.' });
  } catch (err) {
    if (err.code === 'ER_ROW_IS_REFERENCED_2') {
      return res.status(409).json({ ok: false, error: 'Está asignada a artículos. Inactívala en su lugar.' });
    }
    console.error('Error eliminarEtiqueta:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo eliminar.' });
  }
}

/* ============================================================================
   4. ARTÍCULOS, REPORTAJES Y BLOGS (noticias_articulos + etiquetas)
   ============================================================================ */
async function autopublicarProgramados() {
  try {
    await pool.query(
      `UPDATE noticias_articulos
       SET estatus = 'PUBLICADO'
       WHERE estatus = 'PROGRAMADO' AND fecha_publicacion IS NOT NULL AND fecha_publicacion <= NOW()`
    );
  } catch (err) {
    console.error('Aviso autopublicarProgramados:', err.message);
  }
}

async function queryArticulos() {
  await autopublicarProgramados();
  const [rows] = await pool.query(
    `SELECT a.*,
            c.nombre_categoria, c.color_badge_hex,
            au.nombre_completo AS autor_nombre,
            (SELECT GROUP_CONCAT(ae.etiqueta_id ORDER BY ae.etiqueta_id SEPARATOR ',')
               FROM noticias_articulos_etiquetas ae
              WHERE ae.articulo_id = a.articulo_id) AS etiquetas_ids,
            (SELECT GROUP_CONCAT(e.nombre_etiqueta ORDER BY e.nombre_etiqueta SEPARATOR ', ')
               FROM noticias_articulos_etiquetas ae
               INNER JOIN noticias_etiquetas e ON e.etiqueta_id = ae.etiqueta_id
              WHERE ae.articulo_id = a.articulo_id) AS etiquetas_nombres
     FROM noticias_articulos a
     INNER JOIN noticias_categorias c ON c.categoria_noticia_id = a.categoria_noticia_id
     INNER JOIN noticias_autores_editoriales au ON au.autor_editorial_id = a.autor_editorial_id
     ORDER BY a.articulo_id DESC`
  );

  return rows.map((r) => ({
    ...r,
    es_destacado_bool: Boolean(r.es_destacado_portada),
    es_ultima_hora_bool: Boolean(r.es_ultima_hora),
    permite_compartir_bool: Boolean(r.permite_compartir),
    es_publicado: r.estatus === 'PUBLICADO',
    estado_slug: toSlugClass(r.estatus),
    fecha_pub_fmt: formatDateTime(r.fecha_publicacion),
    fecha_pub_input: toDateTimeLocal(r.fecha_publicacion),
    etiquetas_array: r.etiquetas_ids ? String(r.etiquetas_ids).split(',').map(Number) : [],
  }));
}

async function renderArticulos(req, res) {
  try {
    const [articulos, [categorias], [autores], [etiquetas]] = await Promise.all([
      queryArticulos(),
      pool.query(`SELECT categoria_noticia_id, nombre_categoria FROM noticias_categorias ORDER BY orden_visualizacion ASC`),
      pool.query(`SELECT autor_editorial_id, nombre_completo, cargo_editorial FROM noticias_autores_editoriales ORDER BY nombre_completo ASC`),
      pool.query(`SELECT etiqueta_id, nombre_etiqueta FROM noticias_etiquetas WHERE estatus = 'ACTIVO' ORDER BY nombre_etiqueta ASC`),
    ]);

    return res.render('cruds/noticias-articulos', {
      title: 'Artículos de Noticias y Blogs | ConstruGuía',
      navItems: buildNav('noticias-articulos'),
      articulos,
      categorias,
      autores,
      etiquetas,
    });
  } catch (err) {
    console.error('Error renderArticulos:', err);
    return res.status(500).send('Error cargando Artículos.');
  }
}

async function listarArticulos(req, res) {
  try {
    return res.json({ ok: true, registros: await queryArticulos() });
  } catch (err) {
    console.error('Error listarArticulos:', err);
    return res.status(500).json({ ok: false, error: 'Error consultando artículos.' });
  }
}

function validarArticulo(b) {
  const categoria_noticia_id = Number(b.categoria_noticia_id);
  const autor_editorial_id = Number(b.autor_editorial_id);
  const tipo_contenido = String(b.tipo_contenido || 'NOTICIA').toUpperCase();
  const titulo = String(b.titulo || '').trim();
  const subtitulo_bajada = String(b.subtitulo_bajada || '').trim().slice(0, 320) || null;
  const slug_url = slugify(b.slug_url || titulo, 220);
  const resumen_extracto = String(b.resumen_extracto || '').trim();
  const contenido_html = String(b.contenido_html || '').trim();
  const imagen_portada_url = String(b.imagen_portada_url || '').trim();
  const imagen_portada_alt = String(b.imagen_portada_alt || '').trim().slice(0, 160) || null;
  const pie_foto_portada = String(b.pie_foto_portada || '').trim().slice(0, 200) || null;

  const video_plataforma = String(b.video_plataforma || 'NINGUNO').toUpperCase();
  const video_principal_url = video_plataforma === 'NINGUNO' ? null : (String(b.video_principal_url || '').trim().slice(0, 500) || null);
  const video_duracion_segundos = video_plataforma === 'NINGUNO'
    ? null
    : (Number(b.video_duracion_segundos) > 0 ? parseInt(b.video_duracion_segundos, 10) : null);

  const es_destacado_portada = b.es_destacado_portada ? 1 : 0;
  const orden_destacado = Math.min(255, Math.max(1, parseInt(b.orden_destacado, 10) || 99));
  const es_ultima_hora = b.es_ultima_hora ? 1 : 0;
  const permite_compartir = b.permite_compartir === false ? 0 : 1;

  const meta_titulo_seo = String(b.meta_titulo_seo || '').trim().slice(0, 160) || null;
  const meta_descripcion_seo = String(b.meta_descripcion_seo || '').trim().slice(0, 300) || null;
  const fuente_externa_nombre = String(b.fuente_externa_nombre || '').trim().slice(0, 120) || null;
  const fuente_externa_url = String(b.fuente_externa_url || '').trim().slice(0, 500) || null;

  const estatus = String(b.estatus || 'BORRADOR').toUpperCase();
  const fecha_publicacion = toSqlDateTime(b.fecha_publicacion);
  const etiquetas_ids = Array.isArray(b.etiquetas_ids)
    ? [...new Set(b.etiquetas_ids.map(Number).filter((n) => Number.isInteger(n) && n > 0))]
    : [];

  if (!Number.isInteger(categoria_noticia_id) || categoria_noticia_id <= 0) return { error: 'Selecciona una categoría editorial.' };
  if (!Number.isInteger(autor_editorial_id) || autor_editorial_id <= 0) return { error: 'Selecciona un autor / editorial.' };
  if (!TIPOS_CONTENIDO.includes(tipo_contenido)) return { error: 'Tipo de contenido inválido.' };
  if (!titulo || titulo.length > 200) return { error: 'El titular es obligatorio (máx. 200 caracteres).' };
  if (!slug_url) return { error: 'No se pudo generar un slug URL válido.' };
  if (!resumen_extracto || resumen_extracto.length > 500) return { error: 'El resumen / extracto es obligatorio (máx. 500 caracteres).' };
  if (!contenido_html) return { error: 'El contenido del artículo es obligatorio.' };
  if (!imagen_portada_url || imagen_portada_url.length > 500) return { error: 'La URL de la imagen de portada es obligatoria.' };
  if (!PLATAFORMAS_VIDEO.includes(video_plataforma)) return { error: 'Plataforma de video inválida.' };
  if (video_plataforma !== 'NINGUNO' && !video_principal_url) {
    return { error: 'Si seleccionas una plataforma de video debes indicar la URL del video.' };
  }
  if (!ESTADOS_ARTICULO.includes(estatus)) return { error: 'Estatus editorial inválido.' };
  if (estatus === 'PROGRAMADO' && !fecha_publicacion) {
    return { error: 'Para un artículo PROGRAMADO debes definir la fecha y hora de publicación.' };
  }

  return {
    categoria_noticia_id,
    autor_editorial_id,
    tipo_contenido,
    titulo,
    subtitulo_bajada,
    slug_url,
    resumen_extracto,
    contenido_html,
    imagen_portada_url,
    imagen_portada_alt,
    pie_foto_portada,
    video_principal_url,
    video_plataforma,
    video_duracion_segundos,
    es_destacado_portada,
    orden_destacado,
    es_ultima_hora,
    permite_compartir,
    tiempo_lectura_min: calcularTiempoLectura(contenido_html),
    meta_titulo_seo,
    meta_descripcion_seo,
    fuente_externa_nombre,
    fuente_externa_url,
    estatus,
    fecha_publicacion,
    etiquetas_ids,
  };
}

async function crearArticulo(req, res) {
  const d = validarArticulo(req.body || {});
  if (d.error) return res.status(400).json({ ok: false, error: d.error });

  const codigo_articulo = `ART-${new Date().getFullYear()}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
  const adminId = getAdminIdentificador(req, res);
  const conn = await pool.getConnection();

  try {
    await conn.beginTransaction();

    const [result] = await conn.query(
      `INSERT INTO noticias_articulos (
        codigo_articulo, categoria_noticia_id, autor_editorial_id, tipo_contenido,
        titulo, subtitulo_bajada, slug_url, resumen_extracto, contenido_html,
        imagen_portada_url, imagen_portada_alt, pie_foto_portada,
        video_principal_url, video_plataforma, video_duracion_segundos,
        es_destacado_portada, orden_destacado, es_ultima_hora, permite_compartir,
        tiempo_lectura_min, meta_titulo_seo, meta_descripcion_seo,
        fuente_externa_nombre, fuente_externa_url, estatus, fecha_publicacion,
        admin_creador_identificador
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
                IF(? = 'PUBLICADO' AND ? IS NULL, NOW(), ?), ?)`,
      [
        codigo_articulo, d.categoria_noticia_id, d.autor_editorial_id, d.tipo_contenido,
        d.titulo, d.subtitulo_bajada, d.slug_url, d.resumen_extracto, d.contenido_html,
        d.imagen_portada_url, d.imagen_portada_alt, d.pie_foto_portada,
        d.video_principal_url, d.video_plataforma, d.video_duracion_segundos,
        d.es_destacado_portada, d.orden_destacado, d.es_ultima_hora, d.permite_compartir,
        d.tiempo_lectura_min, d.meta_titulo_seo, d.meta_descripcion_seo,
        d.fuente_externa_nombre, d.fuente_externa_url, d.estatus,
        d.estatus, d.fecha_publicacion, d.fecha_publicacion, adminId,
      ]
    );

    const articuloId = result.insertId;
    for (const etId of d.etiquetas_ids) {
      await conn.query(
        `INSERT IGNORE INTO noticias_articulos_etiquetas (articulo_id, etiqueta_id) VALUES (?, ?)`,
        [articuloId, etId]
      );
    }

    await conn.commit();
    return res.status(201).json({
      ok: true,
      id: articuloId,
      mensaje: `Artículo ${codigo_articulo} registrado correctamente.`,
    });
  } catch (err) {
    await conn.rollback();
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ ok: false, error: 'Ya existe un artículo con ese slug URL.' });
    }
    console.error('Error crearArticulo:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo crear el artículo.' });
  } finally {
    conn.release();
  }
}

async function actualizarArticulo(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ ok: false, error: 'ID inválido.' });

  const d = validarArticulo(req.body || {});
  if (d.error) return res.status(400).json({ ok: false, error: d.error });

  const adminId = getAdminIdentificador(req, res);
  const conn = await pool.getConnection();

  try {
    await conn.beginTransaction();

    const [result] = await conn.query(
      `UPDATE noticias_articulos
       SET categoria_noticia_id = ?, autor_editorial_id = ?, tipo_contenido = ?,
           titulo = ?, subtitulo_bajada = ?, slug_url = ?, resumen_extracto = ?, contenido_html = ?,
           imagen_portada_url = ?, imagen_portada_alt = ?, pie_foto_portada = ?,
           video_principal_url = ?, video_plataforma = ?, video_duracion_segundos = ?,
           es_destacado_portada = ?, orden_destacado = ?, es_ultima_hora = ?, permite_compartir = ?,
           tiempo_lectura_min = ?, meta_titulo_seo = ?, meta_descripcion_seo = ?,
           fuente_externa_nombre = ?, fuente_externa_url = ?, estatus = ?,
           fecha_publicacion = IF(? = 'PUBLICADO' AND ? IS NULL, COALESCE(fecha_publicacion, NOW()), ?),
           admin_editor_identificador = ?
       WHERE articulo_id = ?`,
      [
        d.categoria_noticia_id, d.autor_editorial_id, d.tipo_contenido,
        d.titulo, d.subtitulo_bajada, d.slug_url, d.resumen_extracto, d.contenido_html,
        d.imagen_portada_url, d.imagen_portada_alt, d.pie_foto_portada,
        d.video_principal_url, d.video_plataforma, d.video_duracion_segundos,
        d.es_destacado_portada, d.orden_destacado, d.es_ultima_hora, d.permite_compartir,
        d.tiempo_lectura_min, d.meta_titulo_seo, d.meta_descripcion_seo,
        d.fuente_externa_nombre, d.fuente_externa_url, d.estatus,
        d.estatus, d.fecha_publicacion, d.fecha_publicacion, adminId, id,
      ]
    );

    if (!result.affectedRows) {
      await conn.rollback();
      return res.status(404).json({ ok: false, error: 'Artículo no encontrado.' });
    }

    await conn.query(`DELETE FROM noticias_articulos_etiquetas WHERE articulo_id = ?`, [id]);
    for (const etId of d.etiquetas_ids) {
      await conn.query(
        `INSERT IGNORE INTO noticias_articulos_etiquetas (articulo_id, etiqueta_id) VALUES (?, ?)`,
        [id, etId]
      );
    }

    await conn.commit();
    return res.json({ ok: true, mensaje: 'Artículo actualizado correctamente.' });
  } catch (err) {
    await conn.rollback();
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ ok: false, error: 'Ese slug URL ya pertenece a otro artículo.' });
    }
    console.error('Error actualizarArticulo:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo actualizar el artículo.' });
  } finally {
    conn.release();
  }
}

async function cambiarEstadoArticulo(req, res) {
  const id = Number(req.params.id);
  const estatus = String(req.body?.estatus || '').toUpperCase();
  if (!Number.isInteger(id) || !ESTADOS_ARTICULO.includes(estatus)) {
    return res.status(400).json({ ok: false, error: 'Parámetros inválidos.' });
  }

  try {
    const [result] = await pool.query(
      `UPDATE noticias_articulos
       SET estatus = ?,
           fecha_publicacion = IF(? = 'PUBLICADO', COALESCE(fecha_publicacion, NOW()), fecha_publicacion),
           admin_editor_identificador = ?
       WHERE articulo_id = ?`,
      [estatus, estatus, getAdminIdentificador(req, res), id]
    );
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Artículo no encontrado.' });
    return res.json({ ok: true, mensaje: `Artículo cambiado a ${estatus}.` });
  } catch (err) {
    console.error('Error cambiarEstadoArticulo:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo actualizar el estatus.' });
  }
}

/* ============================================================================
   5. PORTAL PÚBLICO DE NOTICIAS Y BLOGS (/noticias, /blog, /noticias/:slug)
   ============================================================================ */
async function renderPortalNoticias(req, res) {
  try {
    await autopublicarProgramados();

    const q = String(req.query.q || '').trim();
    const categoriaSlug = String(req.query.categoria || '').trim();
    const etiquetaSlug = String(req.query.etiqueta || '').trim();
    const tipoFiltro = String(req.query.tipo || '').trim().toUpperCase();

    const where = ['1 = 1'];
    const params = [];

    if (q) {
      where.push('(v.titulo LIKE ? OR v.resumen_extracto LIKE ? OR v.nombre_categoria LIKE ?)');
      const like = `%${q}%`;
      params.push(like, like, like);
    }
    if (categoriaSlug) {
      where.push('v.slug_categoria = ?');
      params.push(categoriaSlug);
    }
    if (TIPOS_CONTENIDO.includes(tipoFiltro)) {
      where.push('v.tipo_contenido = ?');
      params.push(tipoFiltro);
    }
    if (etiquetaSlug) {
      where.push(
        `EXISTS (
           SELECT 1 FROM noticias_articulos_etiquetas ae
           INNER JOIN noticias_etiquetas e ON e.etiqueta_id = ae.etiqueta_id
           WHERE ae.articulo_id = v.articulo_id AND e.slug_etiqueta = ?
         )`
      );
      params.push(etiquetaSlug);
    }

    const [[articulos], [destacadas], [categorias], [masLeidas], [etiquetas]] = await Promise.all([
      pool.query(
        `SELECT v.*
         FROM vw_noticias_panel_principal v
         WHERE ${where.join(' AND ')}
         ORDER BY v.es_ultima_hora DESC, v.fecha_publicacion DESC`,
        params
      ),
      pool.query(`SELECT * FROM vw_noticias_destacadas_landing`),
      pool.query(`SELECT * FROM vw_noticias_categorias_conteo`),
      pool.query(`SELECT * FROM vw_noticias_mas_leidas`),
      pool.query(`SELECT etiqueta_id, nombre_etiqueta, slug_etiqueta FROM noticias_etiquetas WHERE estatus = 'ACTIVO' ORDER BY nombre_etiqueta ASC`),
    ]);

    const mapCard = (a) => ({
      ...a,
      fecha_fmt: formatDateTime(a.fecha_publicacion),
      tiene_video: a.video_plataforma && a.video_plataforma !== 'NINGUNO',
      duracion_fmt: formatDuracion(a.video_duracion_segundos),
      es_ultima_hora_bool: Boolean(a.es_ultima_hora),
    });

    return res.render('paginas/noticias', {
      title: 'Noticias, Novedades y Blog Técnico | ConstruGuía',
      filtros: { q, categoriaSlug, etiquetaSlug, tipoFiltro },
      destacadas: destacadas.map(mapCard),
      articulos: articulos.map(mapCard),
      hayArticulos: articulos.length > 0,
      categorias: categorias.map((c) => ({ ...c, activa: c.slug_categoria === categoriaSlug })),
      masLeidas: masLeidas.map(mapCard),
      etiquetas: etiquetas.map((e) => ({ ...e, activa: e.slug_etiqueta === etiquetaSlug })),
    });
  } catch (err) {
    console.error('Error renderPortalNoticias:', err);
    return res.status(500).send('Error cargando el portal de Noticias y Blogs.');
  }
}

async function renderDetalleNoticia(req, res) {
  const slug = String(req.params.slug || '').trim();
  if (!slug) return res.redirect('/noticias');

  try {
    await autopublicarProgramados();

    const [[articulo]] = await pool.query(
      `SELECT a.*,
              c.nombre_categoria, c.slug_categoria, c.color_badge_hex,
              au.nombre_completo AS autor_nombre, au.cargo_editorial AS autor_cargo,
              au.biografia_corta AS autor_bio, au.avatar_url AS autor_avatar
       FROM noticias_articulos a
       INNER JOIN noticias_categorias c ON c.categoria_noticia_id = a.categoria_noticia_id
       INNER JOIN noticias_autores_editoriales au ON au.autor_editorial_id = a.autor_editorial_id
       WHERE a.slug_url = ? AND a.estatus = 'PUBLICADO'
       LIMIT 1`,
      [slug]
    );

    if (!articulo) {
      return res.status(404).render('paginas/noticias', {
        title: 'Artículo no encontrado | ConstruGuía',
        articulos: [],
        hayArticulos: false,
        destacadas: [],
        categorias: [],
        masLeidas: [],
        etiquetas: [],
        filtros: {},
      });
    }

    await pool.query(`UPDATE noticias_articulos SET total_vistas = total_vistas + 1 WHERE articulo_id = ?`, [articulo.articulo_id]);

    const [[etiquetas], [relacionadas]] = await Promise.all([
      pool.query(
        `SELECT e.nombre_etiqueta, e.slug_etiqueta
         FROM noticias_articulos_etiquetas ae
         INNER JOIN noticias_etiquetas e ON e.etiqueta_id = ae.etiqueta_id
         WHERE ae.articulo_id = ? AND e.estatus = 'ACTIVO'`,
        [articulo.articulo_id]
      ),
      pool.query(
        `SELECT articulo_id, titulo, slug_url, imagen_portada_url, nombre_categoria, color_badge_hex, fecha_publicacion
         FROM vw_noticias_panel_principal
         WHERE categoria_noticia_id = ? AND articulo_id <> ?
         ORDER BY fecha_publicacion DESC LIMIT 3`,
        [articulo.categoria_noticia_id, articulo.articulo_id]
      ),
    ]);

    return res.render('paginas/noticia-detalle', {
      title: `${articulo.meta_titulo_seo || articulo.titulo} | ConstruGuía`,
      articulo: {
        ...articulo,
        fecha_fmt: formatDateTime(articulo.fecha_publicacion),
        total_vistas: Number(articulo.total_vistas || 0) + 1,
        tiene_video: articulo.video_plataforma && articulo.video_plataforma !== 'NINGUNO' && articulo.video_principal_url,
        duracion_fmt: formatDuracion(articulo.video_duracion_segundos),
      },
      etiquetas,
      relacionadas: relacionadas.map((r) => ({ ...r, fecha_fmt: formatDateTime(r.fecha_publicacion) })),
    });
  } catch (err) {
    console.error('Error renderDetalleNoticia:', err);
    return res.status(500).send('Error cargando el artículo.');
  }
}

module.exports = {
  renderCategorias, listarCategorias, crearCategoria, actualizarCategoria, cambiarEstadoCategoria, eliminarCategoria,
  renderAutores, listarAutores, crearAutor, actualizarAutor, cambiarEstadoAutor, eliminarAutor,
  renderEtiquetas, listarEtiquetas, crearEtiqueta, actualizarEtiqueta, cambiarEstadoEtiqueta, eliminarEtiqueta,
  renderArticulos, listarArticulos, crearArticulo, actualizarArticulo, cambiarEstadoArticulo,
  renderPortalNoticias, renderDetalleNoticia,
};
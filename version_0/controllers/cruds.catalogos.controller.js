const { pool } = require('../config/db');

const CATALOGOS_CONFIG = Object.freeze({
  categorias: {
    slug: 'categorias',
    navLabel: 'Categorías',
    tituloModulo: 'Gestión de Categorías • Entidad Principal del Sector Construcción',
    formHeading: 'Registro / Edición de Categoría',
    listHeading: 'Listado de Categorías Registradas',
    saveLabel: 'Guardar Categoría',
    table: 'categoria',
    pk: 'categoria_id',
    pkLabel: 'ID de Categoría (categoria_id)',
    descCol: 'descripcion',
    descLabel: 'Descripción de la Categoría',
    maxLen: 120,
    uniqueConstraint: 'uk_categoria_desc',
    searchPlaceholder: 'Buscar categoría...',
  },
  subespecialidades: {
    slug: 'subespecialidades',
    navLabel: 'Subespecialidades',
    tituloModulo: 'Gestión de Subespecialidades • Dependiente de Categoría',
    formHeading: 'Registro / Edición de Subespecialidad',
    listHeading: 'Listado de Subespecialidades Registradas',
    saveLabel: 'Guardar Subespecialidad',
    table: 'subespecialidad',
    pk: 'subespecialidad_id',
    pkLabel: 'ID de Subespecialidad (subespecialidad_id)',
    descCol: 'descripcion',
    descLabel: 'Descripción de la Subespecialidad',
    maxLen: 150,
    uniqueConstraint: 'uk_subesp_cat_desc',
    searchPlaceholder: 'Buscar subespecialidad...',
    parent: {
      table: 'categoria',
      pk: 'categoria_id',
      fkCol: 'categoria_id',
      labelCol: 'descripcion',
      formLabel: 'Categoría Padre (categoria_id • FK)',
      filterLabel: 'Filtrar por Categoría',
      colHeader: 'Categoría (FK)',
      fkConstraint: 'fk_subesp_categoria',
    },
    extraCol: {
      col: 'grupo',
      label: 'Grupo (Mega-Menú)',
      colHeader: 'Grupo',
      maxLen: 120,
      required: false,
      uppercase: false,
      placeholder: 'Ej. Acero de Refuerzo',
    },
  },
  paises: {
    slug: 'paises',
    navLabel: 'Países',
    tituloModulo: 'Gestión de Países • Catálogo Geográfico Principal',
    formHeading: 'Registro / Edición de País',
    listHeading: 'Listado de Países Registrados',
    saveLabel: 'Guardar País',
    table: 'pais',
    pk: 'pais_id',
    pkLabel: 'ID de País (pais_id)',
    descCol: 'nombre_pais',
    descLabel: 'Nombre del País',
    maxLen: 100,
    uniqueConstraint: 'uk_pais_nombre / uk_pais_iso',
    searchPlaceholder: 'Buscar país...',
    extraCol: {
      col: 'codigo_iso',
      label: 'Código ISO (3 letras)',
      colHeader: 'ISO',
      maxLen: 3,
      required: true,
      uppercase: true,
      placeholder: 'Ej. VEN',
    },
  },
  estados: {
    slug: 'estados',
    navLabel: 'Estados',
    tituloModulo: 'Gestión de Estados / Regiones • Dependiente de País',
    formHeading: 'Registro / Edición de Estado',
    listHeading: 'Listado de Estados Registrados',
    saveLabel: 'Guardar Estado',
    table: 'estado',
    pk: 'estado_id',
    pkLabel: 'ID de Estado (estado_id)',
    descCol: 'descripcion',
    descLabel: 'Nombre del Estado / Región',
    maxLen: 100,
    uniqueConstraint: 'uk_estado_pais_desc',
    searchPlaceholder: 'Buscar estado...',
    parent: {
      table: 'pais',
      pk: 'pais_id',
      fkCol: 'pais_id',
      labelCol: 'nombre_pais',
      formLabel: 'País Padre (pais_id • FK)',
      filterLabel: 'Filtrar por País',
      colHeader: 'País (FK)',
      fkConstraint: 'fk_estado_pais',
    },
  },
  municipios: {
    slug: 'municipios',
    navLabel: 'Municipios',
    tituloModulo: 'Gestión de Municipios • Dependiente de Estado',
    formHeading: 'Registro / Edición de Municipio',
    listHeading: 'Listado de Municipios Registrados',
    saveLabel: 'Guardar Municipio',
    table: 'municipio',
    pk: 'municipio_id',
    pkLabel: 'ID de Municipio (municipio_id)',
    descCol: 'descripcion',
    descLabel: 'Nombre del Municipio',
    maxLen: 100,
    uniqueConstraint: 'uk_municipio_est_desc',
    searchPlaceholder: 'Buscar municipio...',
    parent: {
      table: 'estado',
      pk: 'estado_id',
      fkCol: 'estado_id',
      labelCol: 'descripcion',
      formLabel: 'Estado Padre (estado_id • FK)',
      filterLabel: 'Filtrar por Estado',
      colHeader: 'Estado (FK)',
      fkConstraint: 'fk_municipio_estado',
    },
  },
  'tipos-comercio': {
    slug: 'tipos-comercio',
    navLabel: 'Tipos de Comercio',
    tituloModulo: 'Gestión de Tipos de Comercio • Catálogo de Clientes Jurídicos',
    formHeading: 'Registro / Edición de Tipo de Comercio',
    listHeading: 'Listado de Tipos de Comercio',
    saveLabel: 'Guardar Tipo de Comercio',
    table: 'tipo_comercio',
    pk: 'tipo_comercio_id',
    pkLabel: 'ID de Tipo de Comercio (tipo_comercio_id)',
    descCol: 'descripcion',
    descLabel: 'Descripción',
    maxLen: 80,
    uniqueConstraint: 'uk_tipo_comercio_desc',
    searchPlaceholder: 'Buscar tipo de comercio...',
  },
  'zonas-cobertura': {
    slug: 'zonas-cobertura',
    navLabel: 'Zonas de Cobertura',
    tituloModulo: 'Gestión de Zonas de Cobertura • Alcance Geográfico',
    formHeading: 'Registro / Edición de Zona de Cobertura',
    listHeading: 'Listado de Zonas de Cobertura',
    saveLabel: 'Guardar Zona',
    table: 'zonas_cobertura',
    pk: 'zona_cobertura_id',
    pkLabel: 'ID de Zona (zona_cobertura_id)',
    descCol: 'descripcion',
    descLabel: 'Descripción de la Zona',
    maxLen: 80,
    uniqueConstraint: 'uk_zona_desc',
    searchPlaceholder: 'Buscar zona de cobertura...',
  },
  modalidades: {
    slug: 'modalidades',
    navLabel: 'Modalidades',
    tituloModulo: 'Gestión de Modalidades de Servicios • Prestación de Servicios',
    formHeading: 'Registro / Edición de Modalidad',
    listHeading: 'Listado de Modalidades Registradas',
    saveLabel: 'Guardar Modalidad',
    table: 'modalidad_servicios',
    pk: 'modalidad_id',
    pkLabel: 'ID de Modalidad (modalidad_id)',
    descCol: 'descripcion',
    descLabel: 'Descripción de la Modalidad',
    maxLen: 80,
    uniqueConstraint: 'uk_modalidad_desc',
    searchPlaceholder: 'Buscar modalidad de servicio...',
  },
});

const getConfig = (entidad) => CATALOGOS_CONFIG[String(entidad || '').toLowerCase()] || null;

async function consultarRegistros(cfg) {
  const extraSelect = cfg.extraCol ? `, t.${cfg.extraCol.col} AS extra_val` : '';

  if (cfg.parent) {
    const [rows] = await pool.query(
      `SELECT t.${cfg.pk} AS id,
              t.${cfg.descCol} AS descripcion,
              t.status,
              t.${cfg.parent.fkCol} AS parent_id,
              p.${cfg.parent.labelCol} AS parent_label
              ${extraSelect}
       FROM ${cfg.table} t
       INNER JOIN ${cfg.parent.table} p ON p.${cfg.parent.pk} = t.${cfg.parent.fkCol}
       ORDER BY t.${cfg.pk} ASC`
    );
    return rows.map((r) => ({ ...r, activo: r.status === 'ACTIVO' }));
  }

  const [rows] = await pool.query(
    `SELECT t.${cfg.pk} AS id,
            t.${cfg.descCol} AS descripcion,
            t.status
            ${extraSelect}
     FROM ${cfg.table} t
     ORDER BY t.${cfg.pk} ASC`
  );
  return rows.map((r) => ({ ...r, activo: r.status === 'ACTIVO' }));
}

async function consultarPadres(cfg) {
  if (!cfg.parent) return [];
  const [rows] = await pool.query(
    `SELECT ${cfg.parent.pk} AS id, ${cfg.parent.labelCol} AS label, status
     FROM ${cfg.parent.table}
     ORDER BY ${cfg.parent.pk} ASC`
  );
  return rows;
}

// Vista SSR dentro del diseño de tienda
async function renderCatalogo(req, res) {
  const slug = req.params.entidad || 'categorias';
  const cfg = getConfig(slug);
  if (!cfg) return res.status(404).send('Catálogo no encontrado.');

  try {
    const [registros, padres] = await Promise.all([
      consultarRegistros(cfg),
      consultarPadres(cfg),
    ]);

    const navItems = Object.values(CATALOGOS_CONFIG).map((item) => ({
      slug: item.slug,
      label: item.navLabel,
      href: `/cruds/${item.slug}`,
      activo: item.slug === cfg.slug,
    }));

    return res.render('crud-catalogo', {
      title: `${cfg.navLabel} | ConstruGuía`,
      cfg,
      navItems,
      registros,
      padres,
      hasParent: Boolean(cfg.parent),
      hasExtra: Boolean(cfg.extraCol),
    });
  } catch (error) {
    console.error('Error renderizando catálogo:', error);
    return res.status(500).send('Error cargando catálogo desde la base de datos.');
  }
}

// GET /api/cruds/:entidad
async function listar(req, res) {
  const cfg = getConfig(req.params.entidad);
  if (!cfg) return res.status(404).json({ ok: false, error: 'Catálogo inválido.' });

  try {
    const [registros, padres] = await Promise.all([
      consultarRegistros(cfg),
      consultarPadres(cfg),
    ]);
    return res.json({ ok: true, registros, padres });
  } catch (error) {
    console.error('Error listando catálogo:', error);
    return res.status(500).json({ ok: false, error: 'Error al consultar la base de datos.' });
  }
}

function validarPayload(cfg, body) {
  const descripcion = String(body.descripcion || '').trim();
  const status = body.status === 'INACTIVO' ? 'INACTIVO' : 'ACTIVO';

  if (!descripcion) return { error: `El campo "${cfg.descLabel}" es obligatorio.` };
  if (descripcion.length > cfg.maxLen) {
    return { error: `Máximo ${cfg.maxLen} caracteres permitidos.` };
  }

  let parentId = null;
  if (cfg.parent) {
    parentId = Number(body.parent_id);
    if (!Number.isInteger(parentId) || parentId <= 0) {
      return { error: `Debes seleccionar ${cfg.parent.formLabel}.` };
    }
  }

  let extraVal = null;
  if (cfg.extraCol) {
    let raw = String(body.extra_val || '').trim();
    if (cfg.extraCol.uppercase) raw = raw.toUpperCase();
    if (cfg.extraCol.required && !raw) {
      return { error: `El campo "${cfg.extraCol.label}" es obligatorio.` };
    }
    if (raw && cfg.extraCol.col === 'codigo_iso' && raw.length !== 3) {
      return { error: 'El Código ISO debe tener exactamente 3 letras (ej. VEN).' };
    }
    if (raw.length > cfg.extraCol.maxLen) {
      return { error: `"${cfg.extraCol.label}" admite máximo ${cfg.extraCol.maxLen} caracteres.` };
    }
    extraVal = raw || null;
  }

  return { descripcion, status, parentId, extraVal };
}

// POST /api/cruds/:entidad
async function crear(req, res) {
  const cfg = getConfig(req.params.entidad);
  if (!cfg) return res.status(404).json({ ok: false, error: 'Catálogo inválido.' });

  const datos = validarPayload(cfg, req.body || {});
  if (datos.error) return res.status(400).json({ ok: false, error: datos.error });

  const cols = [cfg.descCol, 'status'];
  const vals = [datos.descripcion, datos.status];

  if (cfg.parent) {
    cols.push(cfg.parent.fkCol);
    vals.push(datos.parentId);
  }
  if (cfg.extraCol) {
    cols.push(cfg.extraCol.col);
    vals.push(datos.extraVal);
  }

  const placeholders = cols.map(() => '?').join(', ');

  try {
    const [result] = await pool.query(
      `INSERT INTO ${cfg.table} (${cols.join(', ')}) VALUES (${placeholders})`,
      vals
    );
    return res.status(201).json({
      ok: true,
      id: result.insertId,
      mensaje: 'Registro creado correctamente.',
    });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ ok: false, error: 'Ya existe un registro con esos datos (restricción única).' });
    }
    if (error.code === 'ER_NO_REFERENCED_ROW_2') {
      return res.status(400).json({ ok: false, error: 'El registro padre seleccionado no existe.' });
    }
    console.error('Error creando registro:', error);
    return res.status(500).json({ ok: false, error: 'No se pudo crear el registro.' });
  }
}

// PUT /api/cruds/:entidad/:id
async function actualizar(req, res) {
  const cfg = getConfig(req.params.entidad);
  if (!cfg) return res.status(404).json({ ok: false, error: 'Catálogo inválido.' });

  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ ok: false, error: 'ID inválido.' });
  }

  const datos = validarPayload(cfg, req.body || {});
  if (datos.error) return res.status(400).json({ ok: false, error: datos.error });

  const sets = [`${cfg.descCol} = ?`, 'status = ?'];
  const vals = [datos.descripcion, datos.status];

  if (cfg.parent) {
    sets.push(`${cfg.parent.fkCol} = ?`);
    vals.push(datos.parentId);
  }
  if (cfg.extraCol) {
    sets.push(`${cfg.extraCol.col} = ?`);
    vals.push(datos.extraVal);
  }
  vals.push(id);

  try {
    const [result] = await pool.query(
      `UPDATE ${cfg.table} SET ${sets.join(', ')} WHERE ${cfg.pk} = ?`,
      vals
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ ok: false, error: 'Registro no encontrado.' });
    }
    return res.json({ ok: true, mensaje: 'Registro actualizado correctamente.' });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ ok: false, error: 'Ya existe otro registro con esos datos.' });
    }
    console.error('Error actualizando registro:', error);
    return res.status(500).json({ ok: false, error: 'No se pudo actualizar el registro.' });
  }
}

// PATCH /api/cruds/:entidad/:id/status
async function cambiarEstado(req, res) {
  const cfg = getConfig(req.params.entidad);
  if (!cfg) return res.status(404).json({ ok: false, error: 'Catálogo inválido.' });

  const id = Number(req.params.id);
  const nuevoEstado = req.body?.status;
  if (!Number.isInteger(id) || !['ACTIVO', 'INACTIVO'].includes(nuevoEstado)) {
    return res.status(400).json({ ok: false, error: 'Parámetros inválidos.' });
  }

  try {
    const [result] = await pool.query(
      `UPDATE ${cfg.table} SET status = ? WHERE ${cfg.pk} = ?`,
      [nuevoEstado, id]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ ok: false, error: 'Registro no encontrado.' });
    }
    return res.json({ ok: true, mensaje: `Registro marcado como ${nuevoEstado}.` });
  } catch (error) {
    console.error('Error cambiando estado:', error);
    return res.status(500).json({ ok: false, error: 'No se pudo actualizar el estado.' });
  }
}

// DELETE /api/cruds/:entidad/:id
async function eliminar(req, res) {
  const cfg = getConfig(req.params.entidad);
  if (!cfg) return res.status(404).json({ ok: false, error: 'Catálogo inválido.' });

  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ ok: false, error: 'ID inválido.' });
  }

  try {
    const [result] = await pool.query(`DELETE FROM ${cfg.table} WHERE ${cfg.pk} = ?`, [id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ ok: false, error: 'Registro no encontrado.' });
    }
    return res.json({ ok: true, mensaje: 'Registro eliminado permanentemente.' });
  } catch (error) {
    if (error.code === 'ER_ROW_IS_REFERENCED_2') {
      return res.status(409).json({
        ok: false,
        error: 'No se puede eliminar porque está vinculado a otros registros. Usa "Inactivar" en su lugar.',
      });
    }
    console.error('Error eliminando registro:', error);
    return res.status(500).json({ ok: false, error: 'No se pudo eliminar el registro.' });
  }
}

module.exports = {
  renderCatalogo,
  listar,
  crear,
  actualizar,
  cambiarEstado,
  eliminar,
};
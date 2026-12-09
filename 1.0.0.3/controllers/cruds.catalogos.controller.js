const { pool } = require('../config/db');

const CATALOGOS_CONFIG = Object.freeze({
  categorias: {
    slug: 'categorias',
    grupoMenu: 'Catálogos',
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
    grupoMenu: 'Catálogos',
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
    grupoMenu: 'Catálogos',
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
    grupoMenu: 'Catálogos',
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
    grupoMenu: 'Catálogos',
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
    grupoMenu: 'Catálogos',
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
  'tipos-empresa-anunciante': {
    slug: 'tipos-empresa-anunciante',
    grupoMenu: 'Catálogos',
    navLabel: 'Tipos Empresa Anunciante',
    tituloModulo: 'Gestión de Tipos de Empresas Anunciantes • Marketplace',
    formHeading: 'Registro / Edición de Tipo de Empresa Anunciante',
    listHeading: 'Listado de Tipos de Empresas Anunciantes',
    saveLabel: 'Guardar Tipo de Empresa',
    table: 'tipo_empresa_anunciante',
    pk: 'anu_tipo_emp_id',
    pkLabel: 'ID Tipo Empresa Anunciante (anu_tipo_emp_id)',
    descCol: 'descripcion',
    descLabel: 'Descripción',
    maxLen: 80,
    uniqueConstraint: 'uk_tipo_emp_anu_desc',
    searchPlaceholder: 'Buscar tipo de empresa anunciante...',
  },
  'zonas-cobertura': {
    slug: 'zonas-cobertura',
    grupoMenu: 'Catálogos',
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
    grupoMenu: 'Catálogos',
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
  'unidades-medida': {
    slug: 'unidades-medida',
    grupoMenu: 'Catálogos',
    navLabel: 'Unidades de Medida',
    tituloModulo: 'Gestión de Unidades de Medida • Inventario y Marketplace',
    formHeading: 'Registro / Edición de Unidad de Medida',
    listHeading: 'Listado de Unidades de Medida',
    saveLabel: 'Guardar Unidad',
    table: 'unidades_medida',
    pk: 'unidad_medida_id',
    pkLabel: 'ID Unidad de Medida (unidad_medida_id)',
    descCol: 'descripcion',
    descLabel: 'Descripción de la Unidad',
    maxLen: 60,
    uniqueConstraint: 'uk_unidad_codigo / uk_unidad_desc',
    searchPlaceholder: 'Buscar unidad de medida...',
    extraCol: {
      col: 'codigo_unidad',
      label: 'Código Unidad',
      colHeader: 'Código',
      maxLen: 15,
      required: true,
      uppercase: true,
      placeholder: 'Ej. SACO, M3, UND',
    },
  },
});

const CRUDS_GRUPOS = Object.freeze([
  {
    titulo: '1. Catálogos Maestros (10)',
    descripcion: 'Categorías, ubicación geográfica, comercios, modalidades y unidades.',
    items: Object.values(CATALOGOS_CONFIG).map((c) => ({
      label: c.navLabel,
      href: `/cruds/${c.slug}`,
      activo: true,
    })),
  },
  {
    titulo: '2. Clientes y Relaciones (Fase 2)',
    descripcion: 'Actores comerciales, clientes naturales, sucursales jurídicas y vínculos.',
    items: [
      { label: 'Actores Comerciales', href: '/cruds/actores', activo: false },
      { label: 'Personas Naturales', href: '/cruds/personas-naturales', activo: false },
      { label: 'Sucursales Jurídicas', href: '/cruds/sucursales-juridicas', activo: false },
      { label: 'Vínculos Jurídico-Natural', href: '/cruds/vinculos-juridicos', activo: false },
    ],
  },
  {
    titulo: '3. Planes y Suscripciones (Fase 2)',
    descripcion: 'Planes de afiliación, suscripciones por cliente y perfiles operativos.',
    items: [
      { label: 'Planes de Afiliación', href: '/cruds/planes', activo: false },
      { label: 'Suscripciones Clientes', href: '/cruds/suscripciones', activo: false },
      { label: 'Perfiles por Cliente', href: '/cruds/perfiles-clientes', activo: false },
    ],
  },
  {
    titulo: '4. Seguridad y RBAC (Fase 3)',
    descripcion: 'Usuarios de app, módulos del sistema, roles, permisos y asignaciones.',
    items: [
      { label: 'Usuarios App', href: '/cruds/usuarios', activo: false },
      { label: 'Módulos del Sistema', href: '/cruds/modulos-sistema', activo: false },
      { label: 'Roles y Perfiles', href: '/cruds/roles', activo: false },
      { label: 'Permisos del Sistema', href: '/cruds/permisos', activo: false },
      { label: 'Matriz Roles-Permisos', href: '/cruds/roles-permisos', activo: false },
      { label: 'Roles por Usuario', href: '/cruds/roles-usuario', activo: false },
    ],
  },
  {
    titulo: '5. Legal y Auditoría (Fase 3)',
    descripcion: 'Documentos legales, firmas de usuarios, sesiones, OTP e historial.',
    items: [
      { label: 'Documentos Legales', href: '/cruds/documentos-legales', activo: false },
      { label: 'Firmas de Usuarios', href: '/cruds/firmas-usuarios', activo: false },
      { label: 'Sesiones de Usuario', href: '/cruds/sesiones', activo: false },
      { label: 'Tokens OTP', href: '/cruds/tokens-otp', activo: false },
      { label: 'Historial Passwords', href: '/cruds/historial-passwords', activo: false },
    ],
  },
  {
    titulo: '6. Marketplace',
    items: [
      { label: 'Tiendas Marketplace', href: '/cruds/marketplace', activo: true },
      { label: 'Productos e Inventario', href: '/cruds/productos', activo: true },
      { label: 'Vitrina Marketplace', href: '/cruds/productos-marketplace', activo: true },
      { label: 'Comentarios y Reseñas', href: '/cruds/productos-comentarios', activo: true },
      { label: 'Imágenes de Productos', href: '/cruds/productos-imagenes', activo: true },
      { label: 'Stock por Sucursal', href: '/cruds/productos-stock-sucursal', activo: true },
      { label: 'Atributos Técnicos', href: '/cruds/productos-atributos', activo: true },
    ],
  },
  {
    titulo: '7. Notificaciones',
    items: [
      { label: 'Tipos de Evento', href: '/cruds/notif-eventos', activo: true },
      { label: 'Preferencias por Actor', href: '/cruds/notif-preferencias', activo: true },
      { label: 'Bandeja de Notificaciones', href: '/cruds/notif-bandeja', activo: true },
      { label: 'Auditoría de Interacciones', href: '/cruds/notif-interacciones', activo: true },
      { label: 'Panel Vertical', href: '/cruds/notif-panel', activo: true },
    ],
  },
  {
    titulo: '8. Favoritos',
    items: [
      { label: 'Reglas del Sistema', href: '/cruds/fav-reglas', activo: true },
      { label: 'Configuración por Actor', href: '/cruds/fav-config-actor', activo: true },
      { label: 'Listas de Favoritos', href: '/cruds/fav-listas', activo: true },
      { label: 'Ítems Favoritos', href: '/cruds/fav-items', activo: true },
      { label: 'Panel Vertical', href: '/cruds/fav-panel', activo: true },
    ],
  },
  {
    titulo: '9. Soporte y Contáctanos',
    items: [
      { label: 'Tickets de Contáctanos', href: '/cruds/contacto-tickets', activo: true },
      { label: 'Formulario Público', href: '/contactanos', activo: true },
    ],
  },
  {
    titulo: '10. Pizarra Interactiva y Paneles',
    items: [
      { label: 'Pizarra de Solicitudes', href: '/cruds/pizarra-solicitudes', activo: true },
      { label: 'Panel Actor Jurídico', href: '/panel/juridico', activo: true },
      { label: 'Panel Persona Natural', href: '/panel/natural', activo: true },
    ],
  },
  {
    titulo: '11. Noticias, Novedades y Blogs',
    items: [
      { label: 'Categorías Editoriales', href: '/cruds/noticias-categorias', activo: true },
      { label: 'Autores / Editoriales', href: '/cruds/noticias-autores', activo: true },
      { label: 'Etiquetas / Tags', href: '/cruds/noticias-etiquetas', activo: true },
      { label: 'Artículos y Reportajes', href: '/cruds/noticias-articulos', activo: true },
      { label: 'Portal Público ↗', href: '/noticias', activo: true },
    ],
  }, 
]);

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

async function renderHub(req, res) {
  return res.render('crud-hub', {
    title: 'Módulos CRUD en Tienda | ConstruGuía',
    grupos: CRUDS_GRUPOS,
  });
}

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

  try {
    const [result] = await pool.query(
      `INSERT INTO ${cfg.table} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`,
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
  renderHub,
  renderCatalogo,
  listar,
  crear,
  actualizar,
  cambiarEstado,
  eliminar,
};
const { pool } = require('../config/db');

const getInitials = (text = '') => {
  const parts = String(text || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'CG';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
};

const resolveImg = (val, mime = 'image/jpeg') => {
  if (!val) return '';
  if (typeof val === 'string') {
    const s = val.trim();
    if (!s) return '';
    if (/^(https?:\/\/|\/|data:image\/)/i.test(s)) return s;
    return `data:${mime};base64,${s}`;
  }
  try {
    const buf = Buffer.isBuffer(val) ? val : Buffer.from(val);
    return buf.length ? `data:${mime};base64,${buf.toString('base64')}` : '';
  } catch {
    return '';
  }
};

const ACCESOS_FLOTANTES = Object.freeze([
  { clave: 'asistente_virtual', etiqueta: 'Asistente Virtual', icono: 'fa fa-headphones', url: '/faq' },
  { clave: 'pizarra_interactiva', etiqueta: 'Pizarra Interactiva', icono: 'fa fa-clipboard', url: '/cruds/pizarra-solicitudes' },
]);

/* ============================================================================
   VALIDADOR DE MAESTROS DEL SISTEMA EN AIVEN (DEFENSIVO)
   ============================================================================ */
const TABLAS_MAESTROS = [
  'categoria',
  'subespecialidad',
  'pais',
  'estado',
  'municipio',
  'zonas_cobertura',
  'tipo_comercio',
  'tipo_empresa_anunciante',
  'modulos_sistema',
  'permisos',
  'roles',
  'unidades_medida',
];

async function verificarEstadoMaestros() {
  try {
    const [existingRows] = await pool.query(
      `SELECT TABLE_NAME
       FROM INFORMATION_SCHEMA.TABLES
       WHERE TABLE_SCHEMA = DATABASE()
         AND TABLE_NAME IN (?)`,
      [TABLAS_MAESTROS]
    );
    const existentes = new Set(existingRows.map((r) => String(r.TABLE_NAME).toLowerCase()));
    const pendientes = [];

    for (const tabla of TABLAS_MAESTROS) {
      if (!existentes.has(tabla)) continue;
      const [[row]] = await pool.query(`SELECT COUNT(*) AS total FROM \`${tabla}\``);
      if (Number(row?.total || 0) === 0) pendientes.push(tabla);
    }

    if (pendientes.length === 0) {
      return {
        visible: true,
        actualizados: true,
        texto: 'Maestros del Sistema Actualizados',
        pendientes: [],
      };
    }
    return {
      visible: true,
      actualizados: false,
      texto: `Faltan ${pendientes.length} maestros por cargar`,
      pendientes,
    };
  } catch (err) {
    console.error('Aviso verificarEstadoMaestros:', err.message);
    return {
      visible: true,
      actualizados: true,
      texto: 'Maestros del Sistema Actualizados',
      pendientes: [],
    };
  }
}

async function obtenerContextoUsuarioApp(req, res) {
  const usuarioSesion = req.usuario || res.locals.usuario || null;
  const [estadoMaestros, empresaRes] = await Promise.all([
    verificarEstadoMaestros(),
    pool
      .query(`SELECT nombre_comercial, razon_social FROM clientes_juridicos ORDER BY actor_id DESC LIMIT 1`)
      .catch(() => [[]]),
  ]);

  const empRow = empresaRes?.[0]?.[0];
  const nombreEmpresa = empRow?.nombre_comercial || empRow?.razon_social || 'ConstruGuía';
  const nombreUsuario = usuarioSesion?.nombre_mostrar || 'Admin. Sistema ConstruGuía';

  return {
    referencia: {
      nombreCorto: nombreEmpresa,
      iniciales: getInitials(nombreEmpresa),
    },
    usuario: {
      nombre: nombreUsuario,
      rolNombre: usuarioSesion?.tipo_usuario || 'Administrador del Sistema',
      rolCodigo: usuarioSesion?.rol_codigo || 'ADMIN_SISTEMA',
      avatarUrl: resolveImg(usuarioSesion?.avatar_url),
      iniciales: getInitials(nombreUsuario),
    },
    avisoValidacion:
      'Validación obligatoria: si los maestros no están todos actualizados, no se puede generar ninguna otra información',
    estadoMaestros,
    accesosFlotantes: ACCESOS_FLOTANTES,
  };
}

/* ============================================================================
   1. PANEL DE ACTOR JURÍDICO (/panel/juridico)
   ============================================================================ */
async function renderPanelJuridico(req, res) {
  const usuarioSesion = req.usuario || res.locals.usuario || null;
  const actorQueryId = Number(req.query.actor_id || usuarioSesion?.actor_id) || 0;

  let empresa = {
    nombre: 'ConstruGuía Empresa',
    nombreCorto: 'ConstruGuía',
    rif: 'Sin RIF',
  };
  let afiliado = {
    nombre: usuarioSesion?.nombre_mostrar || 'Representante Afiliado',
    tipo: 'AFILIADO',
    actorId: '#—',
    actorJuridicoId: '#—',
    avatarUrl: '',
    iniciales: getInitials(usuarioSesion?.nombre_mostrar || 'RA'),
  };

  try {
    const [rows] = await pool.query(
      actorQueryId > 0
        ? `SELECT cj.*, ac.estado_comercial
           FROM clientes_juridicos cj
           INNER JOIN actores_comerciales ac ON ac.actor_id = cj.actor_id
           WHERE cj.actor_id = ? LIMIT 1`
        : `SELECT cj.*, ac.estado_comercial
           FROM clientes_juridicos cj
           INNER JOIN actores_comerciales ac ON ac.actor_id = cj.actor_id
           ORDER BY cj.actor_id DESC LIMIT 1`,
      actorQueryId > 0 ? [actorQueryId] : []
    );

    if (rows.length) {
      const r = rows[0];
      const nombreEmpresa = r.nombre_comercial || r.razon_social;
      empresa = {
        nombre: r.razon_social,
        nombreCorto: nombreEmpresa,
        rif: `${r.tipo_identificacion}-${r.numero_identificacion}`,
      };
      afiliado = {
        nombre: r.anu_persona_contacto || usuarioSesion?.nombre_mostrar || nombreEmpresa,
        tipo: 'AFILIADO',
        actorId: `#${r.actor_id}`,
        actorJuridicoId: `${r.tipo_identificacion}-${r.numero_identificacion}`,
        avatarUrl: resolveImg(r.logotipo || r.logo_url, 'image/png'),
        iniciales: getInitials(r.anu_persona_contacto || nombreEmpresa),
      };
    }
  } catch (err) {
    console.error('Aviso renderPanelJuridico:', err.message);
  }

  const estadoMaestros = await verificarEstadoMaestros();

  const modulos = [
    {
      clave: 'mi_perfil',
      titulo: 'Mi Perfil',
      descripcion: 'Gestiona seguridad y datos de cuenta',
      icono: 'fa fa-user-o',
      colorAcento: '#dc2626',
      colorIcono: '#dc2626',
      urlPrincipal: '/cruds/personas-juridicas',
      colorFlecha: '#dc2626',
      enlacesInferiores: [
        { etiqueta: 'Cambio de Clave', url: '/cruds/usuarios', colorTexto: '#dc2626' },
        { etiqueta: 'Editar perfil', url: '/cruds/personas-juridicas', colorTexto: '#dc2626' },
      ],
    },
    {
      clave: 'actualizar_plan',
      titulo: 'Actualizar Plan',
      descripcion: 'Administra suscripción y normativas vigentes',
      icono: 'fa fa-file-text-o',
      colorAcento: '#2563eb',
      colorIcono: '#2563eb',
      urlPrincipal: '/cruds/suscripciones',
      colorFlecha: '#2563eb',
      enlacesInferiores: [
        { etiqueta: 'Planes', url: '/cruds/planes', colorTexto: '#2563eb' },
        { etiqueta: 'Acuerdos Legales', url: '/cruds/documentos-legales', colorTexto: '#2563eb' },
      ],
    },
    {
      clave: 'marketplace',
      titulo: 'MarketPlace',
      descripcion: 'Catálogo de materiales, insumos y cotizaciones',
      icono: 'fa fa-shopping-cart',
      colorAcento: '#dc2626',
      colorIcono: '#111827',
      urlPrincipal: '/cruds/marketplace',
      colorFlecha: '#dc2626',
      enlacesInferiores: [
        { etiqueta: 'Productos', url: '/cruds/productos', colorTexto: '#dc2626' },
        { etiqueta: 'Marketplace', url: '/cruds/marketplace', colorTexto: '#dc2626' },
      ],
    },
    {
      clave: 'notificaciones',
      titulo: 'Notificaciones',
      descripcion: 'Alertas del sistema y alertas personalizadas',
      icono: 'fa fa-bell-o',
      colorAcento: '#4b5563',
      colorIcono: '#111827',
      urlPrincipal: '/cruds/notif-panel',
      colorFlecha: '#111827',
      enlacesInferiores: [
        { etiqueta: 'Eventos', url: '/cruds/notif-eventos', colorTexto: '#111827' },
        { etiqueta: 'Preferencias de Actor', url: '/cruds/notif-preferencias', colorTexto: '#111827' },
      ],
    },
    {
      clave: 'favoritos',
      titulo: 'Favoritos',
      descripcion: 'Elementos guardados y criterios de selección',
      icono: 'fa fa-heart-o',
      colorAcento: '#dc2626',
      colorIcono: '#dc2626',
      urlPrincipal: '/cruds/fav-panel',
      colorFlecha: '#dc2626',
      enlacesInferiores: [
        { etiqueta: 'Reglas', url: '/cruds/fav-reglas', colorTexto: '#dc2626' },
        { etiqueta: 'Configuración Actor', url: '/cruds/fav-config-actor', colorTexto: '#dc2626' },
      ],
    },
    {
      clave: 'contacto',
      titulo: 'Contacto',
      descripcion: 'Medios habilitados de atención y comunicación',
      icono: 'fa fa-comment-o',
      colorAcento: '#2563eb',
      colorIcono: '#2563eb',
      urlPrincipal: '/cruds/contacto-tickets',
      colorFlecha: '#2563eb',
      enlacesInferiores: [
        { etiqueta: 'Canales', url: '/contactanos', colorTexto: '#2563eb' },
        { etiqueta: 'Tickets', url: '/cruds/contacto-tickets', colorTexto: '#2563eb' },
      ],
    },
    {
      clave: 'blogs',
      titulo: 'Blogs',
      descripcion: 'Artículos técnicos, guías y clasificación temática',
      icono: 'fa fa-book',
      colorAcento: '#374151',
      colorIcono: '#111827',
      urlPrincipal: '/cruds/noticias-etiquetas',
      colorFlecha: '#111827',
      enlacesInferiores: [
        { etiqueta: 'Etiquetas', url: '/cruds/noticias-etiquetas', colorTexto: '#111827' },
        { etiqueta: 'Artículos', url: '/cruds/noticias-articulos', colorTexto: '#111827' },
      ],
    },
  ];

  return res.render('paneles/panel-juridico', {
    title: `${empresa.nombre} — Panel Jurídico | ConstruGuía`,
    tituloPanel: `${empresa.nombre} — Panel de Actor Jurídico`,
    empresa,
    afiliado,
    estadoMaestros,
    modulos,
    accesosFlotantes: ACCESOS_FLOTANTES,
  });
}

/* ============================================================================
   2. PANEL DE PERSONA NATURAL (/panel/natural)
   ============================================================================ */
async function renderPanelNatural(req, res) {
  const usuarioSesion = req.usuario || res.locals.usuario || null;
  const actorQueryId = Number(req.query.actor_id || usuarioSesion?.actor_id) || 0;

  let referencia = { nombreCorto: 'ConstruGuía' };
  let usuario = {
    nombre: usuarioSesion?.nombre_mostrar || 'Profesional ConstruGuía',
    tipo: 'Persona Natural',
    actorId: '#—',
    profesion: 'Profesional / Técnico',
    especialidad: 'Construcción e Ingeniería',
    avatarUrl: '',
    iniciales: getInitials(usuarioSesion?.nombre_mostrar || 'PC'),
  };

  try {
    const [rows] = await pool.query(
      actorQueryId > 0
        ? `SELECT cn.*, c.descripcion AS categoria_nombre
           FROM clientes_naturales cn
           LEFT JOIN categoria c ON c.categoria_id = cn.categoria_id
           WHERE cn.actor_id = ? LIMIT 1`
        : `SELECT cn.*, c.descripcion AS categoria_nombre
           FROM clientes_naturales cn
           LEFT JOIN categoria c ON c.categoria_id = cn.categoria_id
           ORDER BY cn.actor_id DESC LIMIT 1`,
      actorQueryId > 0 ? [actorQueryId] : []
    );

    if (rows.length) {
      const r = rows[0];
      const nombreCompleto = `${r.nombres || ''} ${r.apellidos || ''}`.trim();
      usuario = {
        nombre: nombreCompleto,
        tipo: 'Persona Natural',
        actorId: `#${r.actor_id}`,
        profesion: r.profesion_oficio || r.tipo_perfil || 'Profesional',
        especialidad: r.categoria_nombre || r.tag_seo1 || 'Construcción',
        avatarUrl: resolveImg(r.foto_perfil || r.foto_url, r.foto_mime || 'image/jpeg'),
        iniciales: getInitials(nombreCompleto),
      };
    }
  } catch (err) {
    console.error('Aviso renderPanelNatural:', err.message);
  }

  const estadoMaestros = await verificarEstadoMaestros();

  const modulos = [
    {
      clave: 'mi_perfil',
      titulo: 'Mi Perfil',
      descripcion: 'Gestiona seguridad y datos de cuenta',
      icono: 'fa fa-user-o',
      colorAcento: '#dc2626',
      colorIcono: '#dc2626',
      urlPrincipal: '/cruds/personas-naturales',
      colorFlecha: '#dc2626',
      enlacesInferiores: [
        { etiqueta: 'Cambio de Clave', url: '/cruds/usuarios', colorTexto: '#dc2626' },
        { etiqueta: 'Editar perfil', url: '/cruds/personas-naturales', colorTexto: '#dc2626' },
      ],
    },
    {
      clave: 'actualizar_plan',
      titulo: 'Actualizar Plan',
      descripcion: 'Administra suscripción y normativas vigentes',
      icono: 'fa fa-file-text-o',
      colorAcento: '#2563eb',
      colorIcono: '#2563eb',
      urlPrincipal: '/cruds/suscripciones',
      colorFlecha: '#2563eb',
      enlacesInferiores: [
        { etiqueta: 'Planes', url: '/cruds/planes', colorTexto: '#2563eb' },
        { etiqueta: 'Acuerdos Legales', url: '/cruds/documentos-legales', colorTexto: '#2563eb' },
      ],
    },
    {
      clave: 'notificaciones',
      titulo: 'Notificaciones',
      descripcion: 'Alertas del sistema y alertas personalizadas',
      icono: 'fa fa-bell-o',
      colorAcento: '#152b54',
      colorIcono: '#152b54',
      urlPrincipal: '/cruds/notif-panel',
      colorFlecha: '#152b54',
      enlacesInferiores: [
        { etiqueta: 'Eventos', url: '/cruds/notif-eventos', colorTexto: '#152b54' },
        { etiqueta: 'Preferencias de Actor', url: '/cruds/notif-preferencias', colorTexto: '#152b54' },
      ],
    },
    {
      clave: 'favoritos',
      titulo: 'Favoritos',
      descripcion: 'Elementos guardados y criterios de selección',
      icono: 'fa fa-bookmark-o',
      colorAcento: '#4b5563',
      colorIcono: '#111827',
      urlPrincipal: '/cruds/fav-panel',
      colorFlecha: '#111827',
      enlacesInferiores: [
        { etiqueta: 'Reglas', url: '/cruds/fav-reglas', colorTexto: '#111827' },
        { etiqueta: 'Configuración Actor', url: '/cruds/fav-config-actor', colorTexto: '#111827' },
      ],
    },
    {
      clave: 'contacto',
      titulo: 'Contacto',
      descripcion: 'Medios habilitados de atención y comunicación',
      icono: 'fa fa-comment-o',
      colorAcento: '#dc2626',
      colorIcono: '#dc2626',
      urlPrincipal: '/contactanos',
      colorFlecha: '#dc2626',
      enlacesInferiores: [
        { etiqueta: 'Canales', url: '/contactanos', colorTexto: '#dc2626' },
      ],
    },
    {
      clave: 'blogs',
      titulo: 'Blogs',
      descripcion: 'Artículos técnicos, guías y clasificación temática',
      icono: 'fa fa-book',
      colorAcento: '#374151',
      colorIcono: '#111827',
      urlPrincipal: '/cruds/noticias-etiquetas',
      colorFlecha: '#111827',
      enlacesInferiores: [
        { etiqueta: 'Etiquetas', url: '/cruds/noticias-etiquetas', colorTexto: '#111827' },
        { etiqueta: 'Artículos', url: '/cruds/noticias-articulos', colorTexto: '#111827' },
      ],
    },
  ];

  return res.render('paneles/panel-natural', {
    title: `${usuario.nombre} — Panel Persona Natural | ConstruGuía`,
    tituloPanel: `${usuario.nombre} — Panel de Persona Natural`,
    referencia,
    usuario,
    estadoMaestros,
    modulos,
    accesosFlotantes: ACCESOS_FLOTANTES,
  });
}

/* ============================================================================
   3. PANEL PRINCIPAL — USUARIO DE LA APLICACIÓN (/panel/usuario-app)
   ============================================================================ */
async function renderPanelUsuarioApp(req, res) {
  const ctx = await obtenerContextoUsuarioApp(req, res);

  const modulos = [
    {
      clave: 'maestros',
      titulo: 'Maestros',
      descripcion: 'Catálogos base, geografía, clasificación, seguridad y unidades',
      icono: 'fa fa-database',
      colorAcento: '#dc2626',
      colorIcono: '#dc2626',
      urlPrincipal: '/panel/usuario-app/maestros',
      colorFlecha: '#111827',
      enlacesInferiores: [
        { etiqueta: 'Gestionar Maestros', url: '/panel/usuario-app/maestros', colorTexto: '#dc2626' },
      ],
    },
    {
      clave: 'planes',
      titulo: 'Planes',
      descripcion: 'Configuración de planes y condiciones normativas',
      icono: 'fa fa-file-text-o',
      colorAcento: '#2563eb',
      colorIcono: '#2563eb',
      urlPrincipal: '/panel/usuario-app/planes',
      colorFlecha: '#2563eb',
      enlacesInferiores: [
        { etiqueta: 'Planes', url: '/cruds/planes', colorTexto: '#2563eb' },
        { etiqueta: 'Acuerdos Legales', url: '/cruds/documentos-legales', colorTexto: '#2563eb' },
      ],
    },
    {
      clave: 'marketplace',
      titulo: 'MarketPlace',
      descripcion: 'Gestión de catálogo comercial y vitrina del portal',
      icono: 'fa fa-shopping-cart',
      colorAcento: '#152b54',
      colorIcono: '#152b54',
      urlPrincipal: '/panel/usuario-app/marketplace',
      colorFlecha: '#152b54',
      enlacesInferiores: [
        { etiqueta: 'Productos', url: '/cruds/productos', colorTexto: '#152b54' },
        { etiqueta: 'Marketplace', url: '/cruds/marketplace', colorTexto: '#152b54' },
      ],
    },
    {
      clave: 'notificaciones',
      titulo: 'Notificaciones',
      descripcion: 'Eventos del sistema y reglas de notificación',
      icono: 'fa fa-bell-o',
      colorAcento: '#374151',
      colorIcono: '#111827',
      urlPrincipal: '/panel/usuario-app/notificaciones',
      colorFlecha: '#111827',
      enlacesInferiores: [
        { etiqueta: 'Eventos', url: '/cruds/notif-eventos', colorTexto: '#111827' },
        { etiqueta: 'Preferencias de Actor', url: '/cruds/notif-preferencias', colorTexto: '#111827' },
      ],
    },
    {
      clave: 'noticias',
      titulo: 'Noticias',
      descripcion: 'Publicaciones sectoriales, líneas editoriales y notas',
      icono: 'fa fa-newspaper-o',
      colorAcento: '#dc2626',
      colorIcono: '#dc2626',
      urlPrincipal: '/panel/usuario-app/noticias',
      colorFlecha: '#dc2626',
      enlacesInferiores: [
        { etiqueta: 'Categorías', url: '/cruds/noticias-categorias', colorTexto: '#dc2626' },
        { etiqueta: 'Editoriales', url: '/cruds/noticias-autores', colorTexto: '#dc2626' },
        { etiqueta: 'Artículos', url: '/cruds/noticias-articulos', colorTexto: '#dc2626' },
      ],
    },
    {
      clave: 'blogs',
      titulo: 'Blogs',
      descripcion: 'Contenido técnico especializado y taxonomía',
      icono: 'fa fa-book',
      colorAcento: '#2563eb',
      colorIcono: '#2563eb',
      urlPrincipal: '/panel/usuario-app/blogs',
      colorFlecha: '#2563eb',
      enlacesInferiores: [
        { etiqueta: 'Etiquetas', url: '/cruds/noticias-etiquetas', colorTexto: '#2563eb' },
        { etiqueta: 'Artículos', url: '/cruds/noticias-articulos', colorTexto: '#2563eb' },
      ],
    },
  ];

  return res.render('paneles/panel-usuario-app', {
    ...ctx,
    title: 'Panel de Control — Usuario de la Aplicación | ConstruGuía',
    tituloPanel: 'Panel de Control — Usuario de la Aplicación',
    mostrarRolEnSubtitulo: true,
    mostrarVolver: false,
    gridClass: 'cg-grid-3',
    cardInlineHeader: false,
    modulos,
  });
}

/* ============================================================================
   4. SUBPANELES — USUARIO DE LA APLICACIÓN (/panel/usuario-app/:seccion)
   ============================================================================ */
const SUBPANELES_USUARIO_APP = {
  maestros: {
    tituloPanel: 'Maestros del Sistema — Usuario de la Aplicación',
    gridClass: 'cg-grid-4',
    cardInlineHeader: true,
    modulos: [
      { clave: 'categorias', titulo: 'Categorías', descripcion: 'Clasificación principal del portal', icono: 'fa fa-tag', colorAcento: '#dc2626', colorIcono: '#dc2626', url: '/cruds/categoria', textoEnlace: 'Gestionar Categorías', colorEnlace: '#dc2626' },
      { clave: 'sub_categorias', titulo: 'Sub Categorías', descripcion: 'Ramas y especialidades técnicas', icono: 'fa fa-sitemap', colorAcento: '#1d4ed8', colorIcono: '#1d4ed8', url: '/cruds/subespecialidad', textoEnlace: 'Gestionar Sub Categorías', colorEnlace: '#1d4ed8' },
      { clave: 'paises', titulo: 'Países', descripcion: 'Catálogo de países habilitados', icono: 'fa fa-globe', colorAcento: '#152b54', colorIcono: '#152b54', url: '/cruds/pais', textoEnlace: 'Gestionar Países', colorEnlace: '#152b54' },
      { clave: 'estados', titulo: 'Estados', descripcion: 'Divisiones estadales y regiones', icono: 'fa fa-map-o', colorAcento: '#4b5563', colorIcono: '#111827', url: '/cruds/estado', textoEnlace: 'Gestionar Estados', colorEnlace: '#111827' },
      { clave: 'municipios', titulo: 'Municipios', descripcion: 'Jurisdicciones municipales activas', icono: 'fa fa-map-marker', colorAcento: '#dc2626', colorIcono: '#dc2626', url: '/cruds/municipio', textoEnlace: 'Gestionar Municipios', colorEnlace: '#dc2626' },
      { clave: 'zonas_cobertura', titulo: 'Zonas de cobertura', descripcion: 'Áreas geográficas de operación', icono: 'fa fa-bullseye', colorAcento: '#1d4ed8', colorIcono: '#1d4ed8', url: '/cruds/zonas-cobertura', textoEnlace: 'Gestionar Zonas de cobertura', colorEnlace: '#1d4ed8' },
      { clave: 'modalidad_servicios', titulo: 'Modalidad de Servicios', descripcion: 'Esquemas de prestación de servicios', icono: 'fa fa-handshake-o', colorAcento: '#152b54', colorIcono: '#152b54', url: '/cruds/modalidad-servicio', textoEnlace: 'Gestionar Modalidad de Servicios', colorEnlace: '#152b54' },
      { clave: 'tipo_comercios', titulo: 'Tipo de Comercios', descripcion: 'Clasificación de establecimientos comerciales', icono: 'fa fa-shopping-bag', colorAcento: '#4b5563', colorIcono: '#111827', url: '/cruds/tipo-comercio', textoEnlace: 'Gestionar Tipo de Comercios', colorEnlace: '#111827' },
      { clave: 'tipo_empresas', titulo: 'Tipo de Empresas', descripcion: 'Categorías jurídicas y corporativas', icono: 'fa fa-building-o', colorAcento: '#dc2626', colorIcono: '#dc2626', url: '/cruds/tipo-empresa-anunciante', textoEnlace: 'Gestionar Tipo de Empresas', colorEnlace: '#dc2626' },
      { clave: 'modulos_sistema', titulo: 'Módulos del Sistema', descripcion: 'Componentes funcionales de la plataforma', icono: 'fa fa-cubes', colorAcento: '#1d4ed8', colorIcono: '#1d4ed8', url: '/cruds/modulos-sistema', textoEnlace: 'Gestionar Módulos del Sistema', colorEnlace: '#1d4ed8' },
      { clave: 'permisos_sistema', titulo: 'Permisos del Sistema', descripcion: 'Privilegios y acciones autorizadas', icono: 'fa fa-shield', colorAcento: '#152b54', colorIcono: '#152b54', url: '/cruds/permisos', textoEnlace: 'Gestionar Permisos del Sistema', colorEnlace: '#152b54' },
      { clave: 'roles_sistema', titulo: 'Roles del Sistema', descripcion: 'Perfiles y jerarquías de acceso', icono: 'fa fa-users', colorAcento: '#4b5563', colorIcono: '#111827', url: '/cruds/roles', textoEnlace: 'Gestionar Roles del Sistema', colorEnlace: '#111827' },
      { clave: 'unidades_medida', titulo: 'Unidades de medida', descripcion: 'Magnitudes y unidades técnicas', icono: 'fa fa-sliders', colorAcento: '#dc2626', colorIcono: '#dc2626', url: '/cruds/unidades-medida', textoEnlace: 'Gestionar Unidades de medida', colorEnlace: '#dc2626' },
    ],
  },
  planes: {
    tituloPanel: 'Planes y Normativa — Usuario de la Aplicación',
    gridClass: 'cg-grid-2',
    cardInlineHeader: false,
    modulos: [
      { clave: 'planes', titulo: 'Planes', descripcion: 'Configuración de planes, niveles de suscripción y beneficios', icono: 'fa fa-file-text-o', colorAcento: '#dc2626', colorIcono: '#dc2626', url: '/cruds/planes', textoEnlace: 'Gestionar Planes', colorEnlace: '#dc2626' },
      { clave: 'acuerdos_legales', titulo: 'Acuerdos Legales', descripcion: 'Términos, condiciones y cláusulas contractuales del portal', icono: 'fa fa-balance-scale', colorAcento: '#1d4ed8', colorIcono: '#1d4ed8', url: '/cruds/documentos-legales', textoEnlace: 'Gestionar Acuerdos Legales', colorEnlace: '#1d4ed8' },
    ],
  },
  marketplace: {
    tituloPanel: 'MarketPlace — Usuario de la Aplicación',
    gridClass: 'cg-grid-2',
    cardInlineHeader: false,
    modulos: [
      { clave: 'productos', titulo: 'Productos', descripcion: 'Gestión de catálogo de materiales, insumos, fichas técnicas y precios', icono: 'fa fa-cubes', colorAcento: '#152b54', colorIcono: '#152b54', url: '/cruds/productos', textoEnlace: 'Gestionar Productos', colorEnlace: '#152b54' },
      { clave: 'marketplace', titulo: 'Marketplace', descripcion: 'Administración de vitrina comercial, tiendas, ofertas y publicación', icono: 'fa fa-shopping-bag', colorAcento: '#dc2626', colorIcono: '#dc2626', url: '/cruds/marketplace', textoEnlace: 'Gestionar Marketplace', colorEnlace: '#dc2626' },
    ],
  },
  notificaciones: {
    tituloPanel: 'Notificaciones del Sistema — Usuario de la Aplicación',
    gridClass: 'cg-grid-2',
    cardInlineHeader: false,
    modulos: [
      { clave: 'eventos', titulo: 'Eventos', descripcion: 'Configuración y registro de eventos disparadores del sistema', icono: 'fa fa-bell-o', colorAcento: '#dc2626', colorIcono: '#dc2626', url: '/cruds/notif-eventos', textoEnlace: 'Gestionar Eventos', colorEnlace: '#dc2626' },
      { clave: 'preferencias_actor', titulo: 'Preferencias de Actor', descripcion: 'Reglas de entrega, canales y suscripciones por tipo de actor', icono: 'fa fa-sliders', colorAcento: '#1d4ed8', colorIcono: '#1d4ed8', url: '/cruds/notif-preferencias', textoEnlace: 'Gestionar Preferencias de Actor', colorEnlace: '#1d4ed8' },
    ],
  },
  noticias: {
    tituloPanel: 'Noticias — Usuario de la Aplicación',
    gridClass: 'cg-grid-3',
    cardInlineHeader: true,
    modulos: [
      { clave: 'categorias', titulo: 'Categorías', descripcion: 'Clasificación temática de noticias del sector construcción', icono: 'fa fa-tag', colorAcento: '#dc2626', colorIcono: '#dc2626', url: '/cruds/noticias-categorias', textoEnlace: 'Gestionar Categorías', colorEnlace: '#dc2626' },
      { clave: 'editoriales', titulo: 'Editoriales', descripcion: 'Gestión de fuentes, medios y líneas editoriales autorizadas', icono: 'fa fa-building-o', colorAcento: '#1d4ed8', colorIcono: '#1d4ed8', url: '/cruds/noticias-autores', textoEnlace: 'Gestionar Editoriales', colorEnlace: '#1d4ed8' },
      { clave: 'articulos', titulo: 'Artículos', descripcion: 'Creación, edición y publicación de noticias y reportajes', icono: 'fa fa-newspaper-o', colorAcento: '#152b54', colorIcono: '#152b54', url: '/cruds/noticias-articulos', textoEnlace: 'Gestionar Artículos', colorEnlace: '#152b54' },
    ],
  },
  blogs: {
    tituloPanel: 'Blogs — Usuario de la Aplicación',
    gridClass: 'cg-grid-3',
    cardInlineHeader: true,
    modulos: [
      { clave: 'etiquetas', titulo: 'Etiquetas', descripcion: 'Administración de etiquetas, temas y palabras clave del blog', icono: 'fa fa-tag', colorAcento: '#dc2626', colorIcono: '#dc2626', url: '/cruds/noticias-etiquetas', textoEnlace: 'Gestionar Etiquetas', colorEnlace: '#dc2626' },
      { clave: 'articulos', titulo: 'Artículos', descripcion: 'Creación, edición y publicación de artículos de blog y guías técnicas', icono: 'fa fa-book', colorAcento: '#1d4ed8', colorIcono: '#1d4ed8', url: '/cruds/noticias-articulos', textoEnlace: 'Gestionar Artículos', colorEnlace: '#1d4ed8' },
    ],
  },
};

async function renderSubpanelUsuarioApp(req, res) {
  const seccion = String(req.params.seccion || '').toLowerCase();
  const cfg = SUBPANELES_USUARIO_APP[seccion];
  if (!cfg) return res.redirect('/panel/usuario-app');

  const ctx = await obtenerContextoUsuarioApp(req, res);

  const modulos = cfg.modulos.map((m) => ({
    ...m,
    urlPrincipal: m.url,
    colorFlecha: m.colorEnlace,
    enlacesInferiores: [{ etiqueta: m.textoEnlace, url: m.url, colorTexto: m.colorEnlace }],
  }));

  return res.render('paneles/panel-usuario-app', {
    ...ctx,
    title: `${cfg.tituloPanel} | ConstruGuía`,
    tituloPanel: cfg.tituloPanel,
    mostrarRolEnSubtitulo: false,
    mostrarVolver: true,
    urlVolver: '/panel/usuario-app',
    textoVolver: 'Volver a Panel de Control',
    gridClass: cfg.gridClass,
    cardInlineHeader: cfg.cardInlineHeader,
    modulos,
  });
}

module.exports = {
  renderPanelJuridico,
  renderPanelNatural,
  renderPanelUsuarioApp,
  renderSubpanelUsuarioApp,
};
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
      return { visible: true, actualizados: true, texto: 'Maestros del Sistema Actualizados', pendientes: [] };
    }
    return {
      visible: true,
      actualizados: false,
      texto: `Faltan ${pendientes.length} maestros por cargar`,
      pendientes,
    };
  } catch {
    return { visible: true, actualizados: true, texto: 'Maestros del Sistema Actualizados', pendientes: [] };
  }
}

async function obtenerContextoUsuarioApp(req, res) {
  const usuarioSesion = req.user || res.locals.user || req.usuario || res.locals.usuario || null;
  const [estadoMaestros, empresaRes] = await Promise.all([
    verificarEstadoMaestros(),
    pool
      .query(`SELECT nombre_comercial, razon_social FROM clientes_juridicos ORDER BY actor_id DESC LIMIT 1`)
      .catch(() => [[]]),
  ]);

  const empRow = empresaRes?.[0]?.[0];
  const nombreEmpresa = empRow?.nombre_comercial || empRow?.razon_social || 'Constructora Andes C.A.';
  const nombreUsuario = usuarioSesion?.nombre_mostrar || 'Admin. Sistema ConstruGuía';

  return {
    referencia: { nombreCorto: nombreEmpresa, iniciales: getInitials(nombreEmpresa) },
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
  const usuarioSesion = req.user || res.locals.user || req.usuario || res.locals.usuario || null;
  const actorQueryId = Number(req.query.actor_id || usuarioSesion?.actor_id) || 0;

  let empresa = { nombre: 'Constructora Andes C.A.', nombreCorto: 'Constructora Andes C.A.', rif: 'J-40123456-9' };
  let afiliado = {
    nombre: usuarioSesion?.nombre_mostrar || 'Ing. Rafael Mendoza',
    tipo: 'AFILIADO',
    actorId: '#42',
    actorJuridicoId: 'J-40123456-9',
    avatarUrl: '',
    iniciales: getInitials(usuarioSesion?.nombre_mostrar || 'RM'),
  };

  try {
    const [rows] = await pool.query(
      actorQueryId > 0
        ? `SELECT cj.*, ac.estado_comercial FROM clientes_juridicos cj INNER JOIN actores_comerciales ac ON ac.actor_id = cj.actor_id WHERE cj.actor_id = ? LIMIT 1`
        : `SELECT cj.*, ac.estado_comercial FROM clientes_juridicos cj INNER JOIN actores_comerciales ac ON ac.actor_id = cj.actor_id ORDER BY cj.actor_id DESC LIMIT 1`,
      actorQueryId > 0 ? [actorQueryId] : []
    );

    if (rows.length) {
      const r = rows[0];
      const nombreEmpresa = r.nombre_comercial || r.razon_social;
      empresa = { nombre: r.razon_social, nombreCorto: nombreEmpresa, rif: `${r.tipo_identificacion}-${r.numero_identificacion}` };
      afiliado = {
        nombre: r.anu_persona_contacto || usuarioSesion?.nombre_mostrar || nombreEmpresa,
        tipo: 'AFILIADO',
        actorId: `#${r.actor_id}`,
        actorJuridicoId: `${r.tipo_identificacion}-${r.numero_identificacion}`,
        avatarUrl: resolveImg(r.logotipo || r.logo_url, 'image/png'),
        iniciales: getInitials(r.anu_persona_contacto || nombreEmpresa),
      };
    }
  } catch {
    // Modo Front con datos demo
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
      urlPrincipal: '/panel/perfil/mi-perfil?tipo=juridico',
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
      urlPrincipal: '/panel/perfil/actualizar-plan?tipo=juridico',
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
      urlPrincipal: '/panel/perfil/marketplace?tipo=juridico',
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
      urlPrincipal: '/panel/perfil/notificaciones?tipo=juridico',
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
      urlPrincipal: '/panel/perfil/favoritos?tipo=juridico',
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
      urlPrincipal: '/panel/perfil/canales?tipo=juridico',
      colorFlecha: '#2563eb',
      enlacesInferiores: [
        { etiqueta: 'Canales', url: '/panel/perfil/canales?tipo=juridico', colorTexto: '#2563eb' },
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
      urlPrincipal: '/panel/perfil/blogs?tipo=juridico',
      colorFlecha: '#111827',
      enlacesInferiores: [
        { etiqueta: 'Etiquetas', url: '/cruds/noticias-etiquetas', colorTexto: '#111827' },
        { etiqueta: 'Artículos', url: '/cruds/noticias-articulos', colorTexto: '#111827' },
      ],
    },
    {
      clave: 'mis_campanas',
      titulo: 'Mis Campañas Banner',
      descripcion: 'Consulta tus campañas publicitarias activas y programación horaria (solo lectura)',
      icono: 'fa fa-bullhorn',
      colorAcento: '#152b54',
      colorIcono: '#152b54',
      urlPrincipal: '/panel/mis-campanas?origen=juridico',
      colorFlecha: '#152b54',
      enlacesInferiores: [
        { etiqueta: 'Ver Mis Campañas', url: '/panel/mis-campanas?origen=juridico', colorTexto: '#152b54' },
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
  const usuarioSesion = req.user || res.locals.user || req.usuario || res.locals.usuario || null;
  const actorQueryId = Number(req.query.actor_id || usuarioSesion?.actor_id) || 0;

  let referencia = { nombreCorto: 'Constructora Andes C.A.' };
  let usuario = {
    nombre: usuarioSesion?.nombre_mostrar || 'Ing. Luis Herrera',
    tipo: 'Persona Natural',
    actorId: '#108',
    profesion: 'Ingeniero Civil',
    especialidad: 'Estructuras y Obras',
    avatarUrl: '',
    iniciales: getInitials(usuarioSesion?.nombre_mostrar || 'LH'),
  };

  try {
    const [rows] = await pool.query(
      actorQueryId > 0
        ? `SELECT cn.*, c.descripcion AS categoria_nombre FROM clientes_naturales cn LEFT JOIN categoria c ON c.categoria_id = cn.categoria_id WHERE cn.actor_id = ? LIMIT 1`
        : `SELECT cn.*, c.descripcion AS categoria_nombre FROM clientes_naturales cn LEFT JOIN categoria c ON c.categoria_id = cn.categoria_id ORDER BY cn.actor_id DESC LIMIT 1`,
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
  } catch {
    // Modo Front con datos demo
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
      urlPrincipal: '/panel/perfil/mi-perfil?tipo=natural',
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
      urlPrincipal: '/panel/perfil/actualizar-plan?tipo=natural',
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
      urlPrincipal: '/panel/perfil/notificaciones?tipo=natural',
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
      urlPrincipal: '/panel/perfil/favoritos?tipo=natural',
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
      urlPrincipal: '/panel/perfil/canales?tipo=natural',
      colorFlecha: '#dc2626',
      enlacesInferiores: [
        { etiqueta: 'Canales', url: '/panel/perfil/canales?tipo=natural', colorTexto: '#dc2626' },
      ],
    },
    {
      clave: 'blogs',
      titulo: 'Blogs',
      descripcion: 'Artículos técnicos, guías y clasificación temática',
      icono: 'fa fa-book',
      colorAcento: '#374151',
      colorIcono: '#111827',
      urlPrincipal: '/panel/perfil/blogs?tipo=natural',
      colorFlecha: '#111827',
      enlacesInferiores: [
        { etiqueta: 'Etiquetas', url: '/cruds/noticias-etiquetas', colorTexto: '#111827' },
        { etiqueta: 'Artículos', url: '/cruds/noticias-articulos', colorTexto: '#111827' },
      ],
    },
    {
      clave: 'mis_campanas',
      titulo: 'Mis Campañas Banner',
      descripcion: 'Consulta tus campañas publicitarias activas y programación horaria (solo lectura)',
      icono: 'fa fa-bullhorn',
      colorAcento: '#152b54',
      colorIcono: '#152b54',
      urlPrincipal: '/panel/mis-campanas?origen=natural',
      colorFlecha: '#152b54',
      enlacesInferiores: [
        { etiqueta: 'Ver Mis Campañas', url: '/panel/mis-campanas?origen=natural', colorTexto: '#152b54' },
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
   3. SUBPANELES DE BOTONES DE PERFIL (/panel/perfil/:seccion?tipo=natural|juridico)
   ============================================================================ */
const SUBPANELES_ACTOR = {
  'mi-perfil': {
    titulo: 'Mi Perfil — Seguridad y Datos de Cuenta',
    soloJuridica: false,
    gridClass: 'cg-grid-3',
    tarjetas: (esJuridico) => [
      {
        titulo: 'Editar Datos de Perfil',
        descripcion: esJuridico
          ? 'Actualiza razón social, logotipo, ubicación, rubros y persona de contacto'
          : 'Actualiza datos personales, profesión, especialidad, disponibilidad y foto',
        icono: 'fa fa-id-card-o',
        colorAcento: '#dc2626',
        colorIcono: '#dc2626',
        url: esJuridico ? '/cruds/personas-juridicas' : '/cruds/personas-naturales',
        textoEnlace: 'Editar Perfil',
        colorEnlace: '#dc2626',
      },
      {
        titulo: 'Cambio de Clave y Seguridad',
        descripcion: 'Gestiona contraseña, autenticación OTP y sesiones activas de tu cuenta',
        icono: 'fa fa-key',
        colorAcento: '#1d4ed8',
        colorIcono: '#1d4ed8',
        url: '/cruds/usuarios',
        textoEnlace: 'Gestionar Seguridad',
        colorEnlace: '#1d4ed8',
      },
      {
        titulo: esJuridico ? 'Sucursales y Vínculos' : 'Publicidad y Destacado ADS',
        descripcion: esJuridico
          ? 'Administra sedes comerciales y representantes vinculados a la empresa'
          : 'Consulta tu presencia destacada y anuncios en el directorio de profesionales',
        icono: esJuridico ? 'fa fa-building-o' : 'fa fa-star-o',
        colorAcento: '#152b54',
        colorIcono: '#152b54',
        url: esJuridico ? '/cruds/sucursales-juridicas' : '/cruds/personas-naturales-ads',
        textoEnlace: esJuridico ? 'Gestionar Sucursales' : 'Ver Destacado ADS',
        colorEnlace: '#152b54',
      },
    ],
  },
  'actualizar-plan': {
    titulo: 'Actualizar Plan — Suscripción y Normativas',
    soloJuridica: false,
    gridClass: 'cg-grid-3',
    tarjetas: () => [
      {
        titulo: 'Planes de Afiliación',
        descripcion: 'Compara planes disponibles, beneficios y cupos de campañas publicitarias Gold',
        icono: 'fa fa-file-text-o',
        colorAcento: '#dc2626',
        colorIcono: '#dc2626',
        url: '/cruds/planes',
        textoEnlace: 'Ver Planes',
        colorEnlace: '#dc2626',
      },
      {
        titulo: 'Mi Suscripción Vigente',
        descripcion: 'Consulta estatus de afiliación, fechas de vigencia y renovaciones',
        icono: 'fa fa-check-square-o',
        colorAcento: '#1d4ed8',
        colorIcono: '#1d4ed8',
        url: '/cruds/suscripciones',
        textoEnlace: 'Gestionar Suscripción',
        colorEnlace: '#1d4ed8',
      },
      {
        titulo: 'Acuerdos Legales',
        descripcion: 'Consulta términos de servicio, confidencialidad y firmas digitales vigentes',
        icono: 'fa fa-balance-scale',
        colorAcento: '#152b54',
        colorIcono: '#152b54',
        url: '/cruds/documentos-legales',
        textoEnlace: 'Ver Acuerdos Legales',
        colorEnlace: '#152b54',
      },
    ],
  },
  marketplace: {
    titulo: 'MarketPlace — Catálogo Comercial (Solo Persona Jurídica)',
    soloJuridica: true,
    gridClass: 'cg-grid-3',
    tarjetas: () => [
      {
        titulo: 'Productos e Inventario',
        descripcion: 'Administra catálogo de materiales, fichas técnicas, precios y disponibilidad',
        icono: 'fa fa-cubes',
        colorAcento: '#dc2626',
        colorIcono: '#dc2626',
        url: '/cruds/productos',
        textoEnlace: 'Gestionar Productos',
        colorEnlace: '#dc2626',
      },
      {
        titulo: 'Vitrina Marketplace',
        descripcion: 'Configura tu tienda comercial y publicación de productos en el portal',
        icono: 'fa fa-shopping-bag',
        colorAcento: '#1d4ed8',
        colorIcono: '#1d4ed8',
        url: '/cruds/marketplace',
        textoEnlace: 'Gestionar Marketplace',
        colorEnlace: '#1d4ed8',
      },
      {
        titulo: 'Stock por Sucursal',
        descripcion: 'Controla existencias por sede comercial y precios en tiempo real',
        icono: 'fa fa-industry',
        colorAcento: '#152b54',
        colorIcono: '#152b54',
        url: '/cruds/productos-stock-sucursal',
        textoEnlace: 'Gestionar Stock',
        colorEnlace: '#152b54',
      },
    ],
  },
  notificaciones: {
    titulo: 'Notificaciones — Alertas y Preferencias',
    soloJuridica: false,
    gridClass: 'cg-grid-3',
    tarjetas: () => [
      {
        titulo: 'Bandeja de Notificaciones',
        descripcion: 'Revisa alertas de la Pizarra Interactiva, cotizaciones y avisos del sistema',
        icono: 'fa fa-bell-o',
        colorAcento: '#dc2626',
        colorIcono: '#dc2626',
        url: '/cruds/notif-panel',
        textoEnlace: 'Abrir Bandeja',
        colorEnlace: '#dc2626',
      },
      {
        titulo: 'Eventos Disparadores',
        descripcion: 'Consulta los eventos automáticos habilitados para tu tipo de cuenta',
        icono: 'fa fa-bolt',
        colorAcento: '#1d4ed8',
        colorIcono: '#1d4ed8',
        url: '/cruds/notif-eventos',
        textoEnlace: 'Ver Eventos',
        colorEnlace: '#1d4ed8',
      },
      {
        titulo: 'Preferencias de Actor',
        descripcion: 'Configura canales de recepción (In-App / Email) y frecuencia de alertas',
        icono: 'fa fa-sliders',
        colorAcento: '#152b54',
        colorIcono: '#152b54',
        url: '/cruds/notif-preferencias',
        textoEnlace: 'Configurar Preferencias',
        colorEnlace: '#152b54',
      },
    ],
  },
  favoritos: {
    titulo: 'Favoritos — Listas y Criterios Guardados',
    soloJuridica: false,
    gridClass: 'cg-grid-3',
    tarjetas: () => [
      {
        titulo: 'Panel de Favoritos',
        descripcion: 'Visualiza proveedores, profesionales y productos guardados en tus listas',
        icono: 'fa fa-heart-o',
        colorAcento: '#dc2626',
        colorIcono: '#dc2626',
        url: '/cruds/fav-panel',
        textoEnlace: 'Abrir Favoritos',
        colorEnlace: '#dc2626',
      },
      {
        titulo: 'Reglas de Favoritos',
        descripcion: 'Consulta límites y políticas vigentes para listas y seguimiento de ítems',
        icono: 'fa fa-list-alt',
        colorAcento: '#1d4ed8',
        colorIcono: '#1d4ed8',
        url: '/cruds/fav-reglas',
        textoEnlace: 'Ver Reglas',
        colorEnlace: '#1d4ed8',
      },
      {
        titulo: 'Configuración de Actor',
        descripcion: 'Personaliza organización de colecciones y alertas de cambio de precio',
        icono: 'fa fa-cog',
        colorAcento: '#152b54',
        colorIcono: '#152b54',
        url: '/cruds/fav-config-actor',
        textoEnlace: 'Configurar Favoritos',
        colorEnlace: '#152b54',
      },
    ],
  },
  canales: {
    titulo: 'Contacto y Canales — Atención y Soporte',
    soloJuridica: false,
    gridClass: 'cg-grid-3',
    tarjetas: () => [
      {
        titulo: 'Canales de Atención',
        descripcion: 'Directorio de áreas de soporte técnico, comercial y afiliaciones',
        icono: 'fa fa-comments-o',
        colorAcento: '#dc2626',
        colorIcono: '#dc2626',
        url: '/cruds/contacto-tipos',
        textoEnlace: 'Ver Canales',
        colorEnlace: '#dc2626',
      },
      {
        titulo: 'Mis Tickets de Soporte',
        descripcion: 'Crea y haz seguimiento a tus solicitudes de atención en ConstruGuía',
        icono: 'fa fa-ticket',
        colorAcento: '#1d4ed8',
        colorIcono: '#1d4ed8',
        url: '/cruds/contacto-tickets',
        textoEnlace: 'Gestionar Tickets',
        colorEnlace: '#1d4ed8',
      },
      {
        titulo: 'Formulario Contáctanos',
        descripcion: 'Envía una consulta directa al equipo de operaciones del portal',
        icono: 'fa fa-paper-plane-o',
        colorAcento: '#152b54',
        colorIcono: '#152b54',
        url: '/contactanos',
        textoEnlace: 'Ir a Contáctanos',
        colorEnlace: '#152b54',
      },
    ],
  },
  blogs: {
    titulo: 'Blogs — Artículos Técnicos y Taxonomía',
    soloJuridica: false,
    gridClass: 'cg-grid-3',
    tarjetas: () => [
      {
        titulo: 'Etiquetas Temáticas',
        descripcion: 'Explora y administra etiquetas de clasificación técnica del blog',
        icono: 'fa fa-tag',
        colorAcento: '#dc2626',
        colorIcono: '#dc2626',
        url: '/cruds/noticias-etiquetas',
        textoEnlace: 'Gestionar Etiquetas',
        colorEnlace: '#dc2626',
      },
      {
        titulo: 'Artículos y Guías Técnicas',
        descripcion: 'Redacta y consulta publicaciones especializadas del sector construcción',
        icono: 'fa fa-book',
        colorAcento: '#1d4ed8',
        colorIcono: '#1d4ed8',
        url: '/cruds/noticias-articulos',
        textoEnlace: 'Gestionar Artículos',
        colorEnlace: '#1d4ed8',
      },
      {
        titulo: 'Ver Blog Público',
        descripcion: 'Abre la vista pública de artículos, novedades y guías técnicas',
        icono: 'fa fa-external-link',
        colorAcento: '#152b54',
        colorIcono: '#152b54',
        url: '/noticias',
        textoEnlace: 'Abrir Blog Público',
        colorEnlace: '#152b54',
      },
    ],
  },
};

async function renderSubpanelActor(req, res) {
  const seccion = String(req.params.seccion || '').toLowerCase();
  const cfg = SUBPANELES_ACTOR[seccion];
  const tipo = String(req.query.tipo || '').toLowerCase() === 'natural' ? 'natural' : 'juridico';
  const esJuridico = tipo === 'juridico';
  const urlVolver = esJuridico ? '/panel/juridico' : '/panel/natural';

  if (!cfg) return res.redirect(urlVolver);

  const estadoMaestros = await verificarEstadoMaestros();
  const identidad = esJuridico
    ? {
        nombreCorto: 'Constructora Andes C.A.',
        nombreUsuario: 'Ing. Rafael Mendoza',
        iniciales: 'RM',
        subtitulo: 'Actor Jurídico • RIF J-40123456-9 • Actor #42',
      }
    : {
        nombreCorto: 'ConstruGuía',
        nombreUsuario: 'Ing. Luis Herrera',
        iniciales: 'LH',
        subtitulo: 'Persona Natural • Actor #108 • Ingeniero Civil',
      };

  const bloqueadoSoloJuridica = Boolean(cfg.soloJuridica && !esJuridico);

  return res.render('paneles/subpanel-actor', {
    title: `${cfg.titulo} | ConstruGuía`,
    tituloPanel: cfg.titulo,
    urlVolver,
    textoVolver: esJuridico ? 'Volver a Panel Jurídico' : 'Volver a Panel Persona Natural',
    identidad,
    estadoMaestros,
    bloqueadoSoloJuridica,
    gridClass: cfg.gridClass,
    tarjetas: bloqueadoSoloJuridica ? [] : cfg.tarjetas(esJuridico),
    accesosFlotantes: ACCESOS_FLOTANTES,
  });
}

/* ============================================================================
   4. PANEL PRINCIPAL Y SUBPANELES — USUARIO DE LA APLICACIÓN (/panel/usuario-app)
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
      clave: 'publicidad_banner',
      titulo: 'Campañas Publicitarias Banner',
      descripcion: 'Banners del carrusel principal, programación horaria y moderación de planes Gold',
      icono: 'fa fa-bullhorn',
      colorAcento: '#dc2626',
      colorIcono: '#dc2626',
      urlPrincipal: '/panel/usuario-app/publicidad',
      colorFlecha: '#dc2626',
      enlacesInferiores: [
        { etiqueta: 'Campañas', url: '/cruds/banner-campanas', colorTexto: '#dc2626' },
        { etiqueta: 'Programación Horaria', url: '/cruds/banner-programacion', colorTexto: '#dc2626' },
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
    {
  clave: 'calendario_eventos',
  titulo: 'Calendario de Eventos',
  descripcion: 'Tipos de evento, programación de eventos, suscriptores y trazabilidad ISO 27000',
  icono: 'fa fa-calendar',
  colorAcento: '#0f766e',
  colorIcono: '#0f766e',
  urlPrincipal: '/panel/usuario-app/calendario',
  colorFlecha: '#0f766e',
  enlacesInferiores: [
    { etiqueta: 'Tipo de Eventos', url: '/cruds/calendario-tipos', colorTexto: '#0f766e' },
    { etiqueta: 'Programación de Eventos', url: '/cruds/calendario-eventos', colorTexto: '#0f766e' },
  ],
},
{
  clave: 'config_geolocalizacion',
  titulo: 'Configuración de Geolocalización',
  descripcion: 'Tipos de ubicación, coordenadas GPS de actores, horarios por sede y mapa geoespacial',
  icono: 'fa fa-map-marker',
  colorAcento: '#1d4ed8',
  colorIcono: '#1d4ed8',
  urlPrincipal: '/panel/usuario-app/geolocalizacion',
  colorFlecha: '#1d4ed8',
  enlacesInferiores: [
    { etiqueta: 'Tipos Ubicación', url: '/cruds/gps-tipos', colorTexto: '#1d4ed8' },
    { etiqueta: 'Ubicaciones GPS', url: '/cruds/gps-ubicaciones', colorTexto: '#1d4ed8' },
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
  publicidad: {
    tituloPanel: 'Campañas Publicitarias Banner — Usuario de la Aplicación',
    gridClass: 'cg-grid-3',
    cardInlineHeader: false,
    modulos: [
      { clave: 'banner_campanas', titulo: 'Campañas Publicitarias', descripcion: 'Creación, moderación, piezas multimedia y métricas de banners del landing', icono: 'fa fa-bullhorn', colorAcento: '#dc2626', colorIcono: '#dc2626', url: '/cruds/banner-campanas', textoEnlace: 'Gestionar Campañas', colorEnlace: '#dc2626' },
      { clave: 'banner_programacion', titulo: 'Programación Horaria', descripcion: 'Calendario semanal (lunes a domingo) y franjas horarias de exhibición', icono: 'fa fa-calendar', colorAcento: '#1d4ed8', colorIcono: '#1d4ed8', url: '/cruds/banner-programacion', textoEnlace: 'Gestionar Programación', colorEnlace: '#1d4ed8' },
      { clave: 'personas_nat_ads', titulo: 'Personas Naturales con ADS', descripcion: 'Moderación de espacios patrocinados de profesionales en directorio', icono: 'fa fa-star', colorAcento: '#152b54', colorIcono: '#152b54', url: '/cruds/personas-naturales-ads', textoEnlace: 'Gestionar ADS Naturales', colorEnlace: '#152b54' },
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
  calendario: {
  tituloPanel: 'Calendario de Eventos — Usuario de la Aplicación',
  gridClass: 'cg-grid-4',
  cardInlineHeader: true,
  modulos: [
    { clave: 'cal_tipos', titulo: 'Tipo de Eventos', descripcion: 'Catálogo de tipos de evento, colores HEX e íconos del calendario', icono: 'fa fa-tags', colorAcento: '#0f766e', colorIcono: '#0f766e', url: '/cruds/calendario-tipos', textoEnlace: 'Gestionar Tipos', colorEnlace: '#0f766e' },
    { clave: 'cal_eventos', titulo: 'Programación de Eventos', descripcion: 'Registro, fechas, recintos, modalidad y moderación de eventos', icono: 'fa fa-calendar', colorAcento: '#dc2626', colorIcono: '#dc2626', url: '/cruds/calendario-eventos', textoEnlace: 'Gestionar Eventos', colorEnlace: '#dc2626' },
    { clave: 'cal_suscriptores', titulo: 'Suscriptores e Interés', descripcion: 'Control de interesados, asistencias confirmadas y recordatorios', icono: 'fa fa-users', colorAcento: '#1d4ed8', colorIcono: '#1d4ed8', url: '/cruds/calendario-suscriptores', textoEnlace: 'Gestionar Suscriptores', colorEnlace: '#1d4ed8' },
    { clave: 'cal_auditoria', titulo: 'Auditoría de Eventos', descripcion: 'Trazabilidad ISO 27000 de creación, edición y cambios de estatus', icono: 'fa fa-shield', colorAcento: '#152b54', colorIcono: '#152b54', url: '/cruds/calendario-auditoria', textoEnlace: 'Ver Auditoría', colorEnlace: '#152b54' },
  ],
},
geolocalizacion: {
  tituloPanel: 'Configuración de Geolocalización — Usuario de la Aplicación',
  gridClass: 'cg-grid-4',
  cardInlineHeader: true,
  modulos: [
    { clave: 'gps_tipos', titulo: 'Tipos de Ubicación', descripcion: 'Catálogo de tipos de sede, almacén, showroom y taller operativo', icono: 'fa fa-building-o', colorAcento: '#dc2626', colorIcono: '#dc2626', url: '/cruds/gps-tipos', textoEnlace: 'Gestionar Tipos', colorEnlace: '#dc2626' },
    { clave: 'gps_ubicaciones', titulo: 'Ubicaciones GPS Actores', descripcion: 'Sedes principales, coordenadas Lat/Lon, privacidad y cobertura', icono: 'fa fa-map-marker', colorAcento: '#1d4ed8', colorIcono: '#1d4ed8', url: '/cruds/gps-ubicaciones', textoEnlace: 'Gestionar Ubicaciones', colorEnlace: '#1d4ed8' },
    { clave: 'gps_horarios', titulo: 'Horarios por Ubicación', descripcion: 'Jornadas semanales, turnos partidos, 24h y días cerrados', icono: 'fa fa-clock-o', colorAcento: '#0f766e', colorIcono: '#0f766e', url: '/cruds/gps-horarios', textoEnlace: 'Gestionar Horarios', colorEnlace: '#0f766e' },
    { clave: 'gps_mapa', titulo: 'Directorio Geoespacial', descripcion: 'Mapa interactivo de sedes, cobertura y sucursales cercanas', icono: 'fa fa-globe', colorAcento: '#152b54', colorIcono: '#152b54', url: '/directorio/mapa-gps', textoEnlace: 'Abrir Mapa GPS', colorEnlace: '#152b54' },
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
  renderSubpanelActor,
  renderPanelUsuarioApp,
  renderSubpanelUsuarioApp,
};
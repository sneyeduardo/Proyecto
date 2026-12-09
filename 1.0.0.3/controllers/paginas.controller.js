const crypto = require('crypto');
const { pool } = require('../config/db');

const ALFABETO = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
const PAGE_SIZES = [10, 20, 30];

const normalizeLetter = (text = '') => {
  const clean = String(text || '')
    .replace(/^#+/, '')
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase();
  const ch = clean.charAt(0);
  return /^[A-Z]$/.test(ch) ? ch : '#';
};

const getInitials = (text = '') => {
  const parts = String(text || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'CG';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
};

const toWhatsAppUrl = (phone = '') => {
  const digits = String(phone || '').replace(/[^\d]/g, '');
  return digits ? `https://wa.me/${digits}` : '';
};

const toSocialUrl = (base, handle = '') => {
  const clean = String(handle || '').trim();
  if (!clean) return '';
  if (/^https?:\/\//i.test(clean)) return clean;
  return `${base}${clean.replace(/^@/, '')}`;
};

const toExternalUrl = (url = '') => {
  const clean = String(url || '').trim();
  if (!clean) return '';
  return /^https?:\/\//i.test(clean) ? clean : `https://${clean}`;
};

const toBase64Image = (blob, mime = 'image/jpeg') => {
  if (!blob) return '';
  try {
    const buf = Buffer.isBuffer(blob) ? blob : Buffer.from(blob);
    if (!buf.length) return '';
    return `data:${mime || 'image/jpeg'};base64,${buf.toString('base64')}`;
  } catch {
    return '';
  }
};

const resolveImageSrc = (val, mime = 'image/png') => {
  if (!val) return '';
  if (typeof val === 'string') {
    const s = val.trim();
    if (!s) return '';
    if (/^(https?:\/\/|\/|data:image\/)/i.test(s)) return s;
    return `data:${mime};base64,${s}`;
  }
  return toBase64Image(val, mime);
};

function buildAlphabet(activeLetter) {
  return ALFABETO.map((letra) => ({
    letra,
    activa: letra === activeLetter,
  }));
}

function buildPageSizes(currentLimit) {
  return PAGE_SIZES.map((valor) => ({
    valor,
    etiqueta: String(valor),
    seleccionada: valor === currentLimit,
  }));
}

function groupByTagLetter(items, listKey) {
  const map = new Map();
  for (const item of items) {
    const letra = normalizeLetter(item.tagPrincipal || item.ordenFallback);
    if (!map.has(letra)) {
      map.set(letra, { letra, tagsSet: new Set(), [listKey]: [] });
    }
    const bucket = map.get(letra);
    if (item.tagPrincipal) bucket.tagsSet.add(item.tagPrincipal);
    bucket[listKey].push(item);
  }
  return Array.from(map.values())
    .sort((a, b) => a.letra.localeCompare(b.letra))
    .map((g) => ({
      letra: g.letra,
      tags: Array.from(g.tagsSet),
      [listKey]: g[listKey],
    }));
}

/* ============================================================================
   1. DIRECTORIO DE PROFESIONALES Y TÉCNICOS (/directorio/profesionales)
   ============================================================================ */
async function renderDirectorioProfesionales(req, res) {
  try {
    const q = String(req.query.q || '').trim();
    const categoriaId = Number(req.query.categoria_id) || 0;
    const estadoId = Number(req.query.estado_id) || 0;
    const disponibilidad = String(req.query.disponibilidad || '').trim();
    const letra = normalizeLetter(req.query.letra || '');
    const letraActiva = /^[A-Z]$/.test(req.query.letra ? letra : '') ? letra : '';

    const limit = PAGE_SIZES.includes(Number(req.query.limit)) ? Number(req.query.limit) : 10;
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const offset = (page - 1) * limit;

    const where = [`ac.estado_comercial IN ('ACTIVO', 'EN_VERIFICACION')`];
    const params = [];

    if (q) {
      const like = `%${q}%`;
      where.push(
        `(cn.nombres LIKE ? OR cn.apellidos LIKE ? OR cn.profesion_oficio LIKE ? OR cn.tag_seo1 LIKE ? OR cn.tag_seo2 LIKE ? OR cn.tag_seo3 LIKE ?)`
      );
      params.push(like, like, like, like, like, like);
    }
    if (categoriaId > 0) {
      where.push(`cn.categoria_id = ?`);
      params.push(categoriaId);
    }
    if (estadoId > 0) {
      where.push(`cn.estado_id = ?`);
      params.push(estadoId);
    }
    if (disponibilidad === 'DISPONIBLE') {
      where.push(`cn.disponibilidad = 1`);
    } else if (disponibilidad === 'NO_DISPONIBLE') {
      where.push(`cn.disponibilidad = 0`);
    } else if (disponibilidad === 'PROFESIONAL' || disponibilidad === 'TECNICO') {
      where.push(`cn.tipo_perfil = ?`);
      params.push(disponibilidad);
    }
    if (letraActiva) {
      where.push(`UPPER(TRIM(LEADING '#' FROM cn.tag_seo1)) LIKE ?`);
      params.push(`${letraActiva}%`);
    }

    const whereSql = where.join(' AND ');

    const [[[countRow]], [rows], [categorias], [estados]] = await Promise.all([
      pool.query(
        `SELECT COUNT(*) AS total
         FROM clientes_naturales cn
         INNER JOIN actores_comerciales ac ON ac.actor_id = cn.actor_id
         WHERE ${whereSql}`,
        params
      ),
      pool.query(
        `SELECT cn.*,
                c.descripcion AS categoria_nombre,
                e.descripcion AS estado_nombre,
                m.descripcion AS municipio_nombre
         FROM clientes_naturales cn
         INNER JOIN actores_comerciales ac ON ac.actor_id = cn.actor_id
         LEFT JOIN categoria c ON c.categoria_id = cn.categoria_id
         LEFT JOIN estado e ON e.estado_id = cn.estado_id
         LEFT JOIN municipio m ON m.municipio_id = cn.municipio_id
         WHERE ${whereSql}
         ORDER BY TRIM(LEADING '#' FROM cn.tag_seo1) ASC, cn.nombres ASC
         LIMIT ? OFFSET ?`,
        [...params, limit, offset]
      ),
      pool.query(`SELECT categoria_id AS id, descripcion FROM categoria WHERE status = 1 ORDER BY descripcion ASC`),
      pool.query(`SELECT estado_id AS id, descripcion FROM estado WHERE status = 1 ORDER BY descripcion ASC`),
    ]);

    const total = Number(countRow?.total || 0);
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const inicio = total === 0 ? 0 : offset + 1;
    const fin = Math.min(offset + rows.length, total);

    const profesionales = rows.map((r) => {
      const nombreCompleto = `${r.nombres || ''} ${r.apellidos || ''}`.trim();
      const redes = [];
      if (r.id_ig) redes.push({ etiqueta: 'Instagram', url: toSocialUrl('https://instagram.com/', r.id_ig), iconoClass: 'fa fa-instagram' });
      if (r.id_linkedin) redes.push({ etiqueta: 'LinkedIn', url: toSocialUrl('https://linkedin.com/in/', r.id_linkedin), iconoClass: 'fa fa-linkedin' });
      if (r.telefono_movil) redes.push({ etiqueta: 'WhatsApp', url: toWhatsAppUrl(r.telefono_movil), iconoClass: 'fa fa-whatsapp' });
      if (r.correo_e) redes.push({ etiqueta: 'Correo', url: `mailto:${r.correo_e}`, iconoClass: 'fa fa-envelope' });

      const ubicacionPartes = [r.direccion_oficina, r.municipio_nombre, r.estado_nombre].filter(Boolean);

      return {
        id: r.actor_id,
        avatarUrl: resolveImageSrc(r.foto_perfil || r.foto || r.foto_url || r.avatar, r.foto_mime || 'image/jpeg'),
        iniciales: getInitials(nombreCompleto),
        nombreCompleto,
        profesion: r.profesion_oficio || r.tipo_perfil,
        tagPrincipal: r.tag_seo1 || '#Construccion',
        ordenFallback: nombreCompleto,
        ubicacion: ubicacionPartes.join(', '),
        telefono: r.telefono_movil || 'Sin teléfono registrado',
        disponible: Boolean(r.disponibilidad),
        redes,
      };
    });

    const gruposAlfabeticos = groupByTagLetter(profesionales, 'profesionales');

    return res.render('paginas/directorio-profesionales', {
      title: 'Directorio de Profesionales y Técnicos | ConstruGuía',
      tituloDirectorio: 'Directorio de Profesionales y Técnicos • Actores Naturales Ordenados A–Z por #Tag Principal',
      filtros: { q, categoriaId, estadoId, disponibilidad, letraActiva },
      opcionesCategoria: categorias.map((c) => ({
        valor: c.id,
        etiqueta: c.descripcion,
        seleccionada: Number(c.id) === categoriaId,
      })),
      opcionesUbicacion: estados.map((e) => ({
        valor: e.id,
        etiqueta: e.descripcion,
        seleccionada: Number(e.id) === estadoId,
      })),
      opcionesDisponibilidad: [
        { valor: 'DISPONIBLE', etiqueta: 'Disponible', seleccionada: disponibilidad === 'DISPONIBLE' },
        { valor: 'NO_DISPONIBLE', etiqueta: 'En Obra / Ocupado', seleccionada: disponibilidad === 'NO_DISPONIBLE' },
        { valor: 'PROFESIONAL', etiqueta: 'Solo Profesionales', seleccionada: disponibilidad === 'PROFESIONAL' },
        { valor: 'TECNICO', etiqueta: 'Solo Técnicos', seleccionada: disponibilidad === 'TECNICO' },
      ],
      letrasAlfabeto: buildAlphabet(letraActiva),
      gruposAlfabeticos,
      hayResultados: profesionales.length > 0,
      tamanosPagina: buildPageSizes(limit),
      resumenPaginacion: total
        ? `Mostrando ${inicio}–${fin} de ${total} profesionales`
        : 'Sin profesionales registrados con los filtros actuales',
      page,
      prevPage: Math.max(1, page - 1),
      nextPage: Math.min(totalPages, page + 1),
      hasPrev: page > 1,
      hasNext: page < totalPages,
    });
  } catch (err) {
    console.error('Error renderDirectorioProfesionales:', err);
    return res.status(500).send('Error cargando el Directorio de Profesionales.');
  }
}

/* ============================================================================
   2. DIRECTORIO DE PROVEEDORES E INDUSTRIAS (/directorio/proveedores)
   ============================================================================ */
async function renderDirectorioProveedores(req, res) {
  try {
    const q = String(req.query.q || '').trim();
    const categoriaId = Number(req.query.categoria_id) || 0;
    const tipoComercioId = Number(req.query.tipo_comercio_id) || 0;
    const estadoId = Number(req.query.estado_id) || 0;
    const verificacion = String(req.query.verificacion || '').trim();
    const letra = normalizeLetter(req.query.letra || '');
    const letraActiva = /^[A-Z]$/.test(req.query.letra ? letra : '') ? letra : '';

    const limit = PAGE_SIZES.includes(Number(req.query.limit)) ? Number(req.query.limit) : 10;
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const offset = (page - 1) * limit;

    const where = [`ac.estado_comercial IN ('ACTIVO', 'EN_VERIFICACION')`];
    const params = [];

    if (q) {
      const like = `%${q}%`;
      where.push(
        `(cj.razon_social LIKE ? OR cj.nombre_comercial LIKE ? OR cj.numero_identificacion LIKE ? OR cj.tag_seo1 LIKE ? OR cj.tag_seo2 LIKE ?)`
      );
      params.push(like, like, like, like, like);
    }
    if (categoriaId > 0) {
      where.push(`cj.categoria_id = ?`);
      params.push(categoriaId);
    }
    if (tipoComercioId > 0) {
      where.push(`cj.tipo_comercio_id = ?`);
      params.push(tipoComercioId);
    }
    if (estadoId > 0) {
      where.push(`cj.estado_id = ?`);
      params.push(estadoId);
    }
    if (verificacion === 'VERIFICADO') {
      where.push(`cj.verificado_kyb = 1`);
    } else if (verificacion === 'PENDIENTE') {
      where.push(`cj.verificado_kyb = 0`);
    }
    if (letraActiva) {
      where.push(`UPPER(TRIM(LEADING '#' FROM cj.tag_seo1)) LIKE ?`);
      params.push(`${letraActiva}%`);
    }

    const whereSql = where.join(' AND ');

    const [[[countRow]], [rows], [categorias], [tiposComercio], [estados]] = await Promise.all([
      pool.query(
        `SELECT COUNT(*) AS total
         FROM clientes_juridicos cj
         INNER JOIN actores_comerciales ac ON ac.actor_id = cj.actor_id
         WHERE ${whereSql}`,
        params
      ),
      pool.query(
        `SELECT cj.*,
                tc.descripcion AS tipo_comercio_nombre,
                e.descripcion AS estado_nombre,
                m.descripcion AS municipio_nombre
         FROM clientes_juridicos cj
         INNER JOIN actores_comerciales ac ON ac.actor_id = cj.actor_id
         LEFT JOIN tipo_comercio tc ON tc.tipo_comercio_id = cj.tipo_comercio_id
         LEFT JOIN estado e ON e.estado_id = cj.estado_id
         LEFT JOIN municipio m ON m.municipio_id = cj.municipio_id
         WHERE ${whereSql}
         ORDER BY TRIM(LEADING '#' FROM cj.tag_seo1) ASC, cj.razon_social ASC
         LIMIT ? OFFSET ?`,
        [...params, limit, offset]
      ),
      pool.query(`SELECT categoria_id AS id, descripcion FROM categoria WHERE status = 1 ORDER BY descripcion ASC`),
      pool.query(`SELECT tipo_comercio_id AS id, descripcion FROM tipo_comercio WHERE status = 1 ORDER BY descripcion ASC`),
      pool.query(`SELECT estado_id AS id, descripcion FROM estado WHERE status = 1 ORDER BY descripcion ASC`),
    ]);

    const total = Number(countRow?.total || 0);
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const inicio = total === 0 ? 0 : offset + 1;
    const fin = Math.min(offset + rows.length, total);

    const proveedores = rows.map((r) => {
      const nombre = r.nombre_comercial || r.razon_social;
      const redes = [];
      if (r.id_ig) redes.push({ etiqueta: 'Instagram', url: toSocialUrl('https://instagram.com/', r.id_ig), iconoClass: 'fa fa-instagram' });
      if (r.id_linkedin) redes.push({ etiqueta: 'LinkedIn', url: toSocialUrl('https://linkedin.com/company/', r.id_linkedin), iconoClass: 'fa fa-linkedin' });
      if (r.telefono_corporativo) redes.push({ etiqueta: 'WhatsApp', url: toWhatsAppUrl(r.telefono_corporativo), iconoClass: 'fa fa-whatsapp' });
      if (r.sitio_web) redes.push({ etiqueta: 'Sitio Web', url: toExternalUrl(r.sitio_web), iconoClass: 'fa fa-globe' });

      const dirPartes = [r.direccion_oficina, r.municipio_nombre, r.estado_nombre].filter(Boolean);

      return {
        id: r.actor_id,
        logoUrl: resolveImageSrc(r.logotipo || r.logo || r.logo_url, 'image/png'),
        sigla: getInitials(nombre),
        subtextoLogo: nombre.toUpperCase().slice(0, 22),
        razonSocial: r.razon_social,
        tagPrincipal: r.tag_seo1 || '#Proveedores',
        ordenFallback: r.razon_social,
        direccion: dirPartes.join(', '),
        telefono: r.telefono_corporativo || 'Sin teléfono registrado',
        verificado: Boolean(r.verificado_kyb),
        redes,
      };
    });

    const gruposAlfabeticos = groupByTagLetter(proveedores, 'proveedores');

    return res.render('paginas/directorio-proveedores', {
      title: 'Directorio de Proveedores e Industrias | ConstruGuía',
      tituloDirectorio: 'Directorio de Proveedores e Industrias • Actores Jurídicos Ordenados A–Z por #Tag Principal',
      filtros: { q, categoriaId, tipoComercioId, estadoId, verificacion, letraActiva },
      opcionesSector: categorias.map((c) => ({
        valor: c.id,
        etiqueta: c.descripcion,
        seleccionada: Number(c.id) === categoriaId,
      })),
      opcionesTipoEmpresa: tiposComercio.map((t) => ({
        valor: t.id,
        etiqueta: t.descripcion,
        seleccionada: Number(t.id) === tipoComercioId,
      })),
      opcionesUbicacion: estados.map((e) => ({
        valor: e.id,
        etiqueta: e.descripcion,
        seleccionada: Number(e.id) === estadoId,
      })),
      opcionesVerificacion: [
        { valor: 'VERIFICADO', etiqueta: 'Verificado / Activo', seleccionada: verificacion === 'VERIFICADO' },
        { valor: 'PENDIENTE', etiqueta: 'En Revisión', seleccionada: verificacion === 'PENDIENTE' },
      ],
      letrasAlfabeto: buildAlphabet(letraActiva),
      gruposAlfabeticos,
      hayResultados: proveedores.length > 0,
      tamanosPagina: buildPageSizes(limit),
      resumenPaginacion: total
        ? `Mostrando ${inicio}–${fin} de ${total} empresas`
        : 'Sin empresas registradas con los filtros actuales',
      page,
      prevPage: Math.max(1, page - 1),
      nextPage: Math.min(totalPages, page + 1),
      hasPrev: page > 1,
      hasNext: page < totalPages,
    });
  } catch (err) {
    console.error('Error renderDirectorioProveedores:', err);
    return res.status(500).send('Error cargando el Directorio de Proveedores.');
  }
}

/* ============================================================================
   3. NOSOTROS (/nosotros)
   ============================================================================ */
async function renderNosotros(req, res) {
  let empresasLabel = '+240';
  let profLabel = '+140';
  let estadosLabel = '24 Estados';

  try {
    const [[[emp]], [[prof]], [[est]]] = await Promise.all([
      pool.query(`SELECT COUNT(*) AS total FROM clientes_juridicos`),
      pool.query(`SELECT COUNT(*) AS total FROM clientes_naturales`),
      pool.query(`SELECT COUNT(*) AS total FROM estado WHERE status = 1`),
    ]);
    if (Number(emp?.total) > 0) empresasLabel = `${emp.total}`;
    if (Number(prof?.total) > 0) profLabel = `${prof.total}`;
    if (Number(est?.total) > 0) estadosLabel = `${est.total} Estados`;
  } catch (err) {
    console.error('Aviso métricas Nosotros:', err.message);
  }

  return res.render('paginas/nosotros', {
    title: 'Nosotros | ConstruGuía',
    hero: {
      titulo: 'Nosotros',
      subtitulo: 'Historia, Misión y Visión de ConstruGuía',
    },
    declaracionNacional:
      'La guía de la construcción y la ingeniería en Venezuela: conectamos a contratistas, ingenieros, técnicos, proveedores e industrias en todo el territorio nacional.',
    pilares: [
      {
        titulo: 'Historia y Trayectoria',
        iconoClass: 'fa fa-history',
        claseTema: 'ap-theme-light',
        descripcion:
          'Nacimos para modernizar la cadena de suministro de la construcción en Venezuela, reuniendo en un solo ecosistema a fabricantes, ferreterías, maquinaria y talento técnico verificado.',
      },
      {
        titulo: 'Misión',
        iconoClass: 'fa fa-cogs',
        claseTema: 'ap-theme-navy',
        descripcion:
          'Conectar, facilitar y agilizar las cotizaciones y operaciones B2B y B2C del sector construcción con transparencia, respaldo técnico y acceso directo a proveedores confiables.',
      },
      {
        titulo: 'Visión',
        iconoClass: 'fa fa-compass',
        claseTema: 'ap-theme-crimson',
        descripcion:
          'Consolidarnos como el hub digital de referencia para la industria de la construcción en Venezuela, impulsando obras más eficientes de punta a punta.',
      },
    ],
    metricas: [
      { marcaSuperior: 'Directorio Activo', valorPrincipal: empresasLabel, etiqueta: 'Empresas y Proveedores' },
      { marcaSuperior: 'Talento Verificado', valorPrincipal: profLabel, etiqueta: 'Profesionales y Técnicos' },
      { marcaSuperior: 'Cobertura Nacional', valorPrincipal: estadosLabel, etiqueta: 'Alcance en Venezuela' },
      { marcaSuperior: 'Transparencia', valorPrincipal: 'USD y VES', etiqueta: 'Cotización Referencial' },
    ],
  });
}

/* ============================================================================
   4. PREGUNTAS FRECUENTES / FAQ (/faq)
   ============================================================================ */
function renderFaq(req, res) {
  return res.render('paginas/faq', {
    title: 'Preguntas Frecuentes (FAQ) | ConstruGuía',
    hero: {
      titulo: 'Preguntas Frecuentes (FAQ)',
      subtitulo: 'Centro de Ayuda de ConstruGuía',
      placeholderBuscador: '¿En qué podemos ayudarte? Busca una pregunta o palabra clave...',
    },
    categorias: [
      { clave: 'todas', etiqueta: 'Todas', activa: true },
      { clave: 'compras', etiqueta: 'Compras y Cotizaciones', activa: false },
      { clave: 'proveedores', etiqueta: 'Proveedores e Industrias', activa: false },
      { clave: 'profesionales', etiqueta: 'Profesionales y Técnicos', activa: false },
      { clave: 'favoritos', etiqueta: 'Listas y Favoritos', activa: false },
    ],
    preguntas: [
      {
        id: 'faq-1',
        categoria: 'compras',
        pregunta: '¿Cómo solicitar cotizaciones o comprar materiales en ConstruGuía?',
        respuesta:
          'Ingresa a la ficha del producto o del proveedor, revisa disponibilidad y precio referencial, y haz clic en "Cotizar / Ver detalle". El proveedor recibirá tu requerimiento y responderá directamente en la plataforma.',
        abierta: true,
      },
      {
        id: 'faq-2',
        categoria: 'profesionales',
        pregunta: '¿Cómo registrarme en el Directorio como Profesional o Técnico?',
        respuesta:
          'Haz clic en "Ingresar / Registrarse", selecciona el registro de Persona Natural y completa tu especialidad, ubicación, teléfono y redes de contacto para aparecer en el directorio nacional.',
        abierta: false,
      },
      {
        id: 'faq-3',
        categoria: 'proveedores',
        pregunta: '¿Cómo publicar mi empresa o catálogo en Proveedores e Industrias?',
        respuesta:
          'Registra tu empresa como Cliente Jurídico con su RIF, ubicación comercial y categoría principal. Una vez validada tu cuenta, podrás activar tu tienda en el Marketplace y cargar tu catálogo de productos.',
        abierta: false,
      },
      {
        id: 'faq-4',
        categoria: 'favoritos',
        pregunta: '¿Cómo funcionan las listas de favoritos y las alertas de cambio de precio?',
        respuesta:
          'Puedes organizar productos y servicios en listas por obra o proyecto. Al activar las alertas de favoritos, recibirás notificaciones automáticas cuando un producto baje de precio o reponga inventario.',
        abierta: false,
      },
      {
        id: 'faq-5',
        categoria: 'compras',
        pregunta: '¿Cómo contactar al equipo de soporte de ConstruGuía?',
        respuesta:
          'Puedes abrir el asistente virtual desde el botón flotante o enviar una solicitud formal desde la sección Contáctanos; el sistema genera un código de ticket para dar seguimiento a tu caso.',
        abierta: false,
      },
    ],
  });
}

/* ============================================================================
   5. CONTÁCTANOS (/contactanos y POST /api/contactanos)
   ============================================================================ */
const ICONO_CANAL_MAP = Object.freeze({
  mail: 'fa fa-envelope',
  phone: 'fa fa-phone',
  clock: 'fa fa-clock-o',
  'map-pin': 'fa fa-map-marker',
  info: 'fa fa-info-circle',
});

async function renderContactanos(req, res) {
  let tiposSolicitud = [];
  let canales = [];

  try {
    const [[tiposRows], [canalesRows]] = await Promise.all([
      pool.query(
        `SELECT tipo_solicitud_id AS id, codigo_tipo, descripcion
         FROM contacto_tipos_solicitud
         WHERE estatus = 'ACTIVO'
         ORDER BY orden_visualizacion ASC, tipo_solicitud_id ASC`
      ),
      pool.query(
        `SELECT canal_id, titulo_mostrar, valor_principal, valor_secundario, icono_ui
         FROM portal_canales_atencion
         WHERE estatus = 'ACTIVO'
         ORDER BY orden_visualizacion ASC, canal_id ASC`
      ),
    ]);

    tiposSolicitud = tiposRows.map((t, i) => ({
      valor: t.id,
      etiqueta: t.descripcion,
      seleccionada: i === 0,
    }));

    canales = canalesRows.map((c) => ({
      iconoClass: ICONO_CANAL_MAP[c.icono_ui] || 'fa fa-info-circle',
      titulo: c.titulo_mostrar,
      lineas: [c.valor_principal, c.valor_secundario].filter(Boolean),
    }));
  } catch (err) {
    console.error('Error cargando catálogos de Contáctanos:', err.message);
  }

  const usuarioSesion = req.usuario || res.locals.usuario || null;

  return res.render('paginas/contactanos', {
    title: 'Contáctanos | ConstruGuía',
    tituloPagina: 'Contacto • Solicitudes de Información y Soporte ConstruGuía',
    tiposSolicitud,
    canales,
    hayCanales: canales.length > 0,
    usuarioSesion,
  });
}

async function crearSolicitudContacto(req, res) {
  const b = req.body || {};
  const tipo_solicitud_id = Number(b.tipo_solicitud_id);
  const asunto = String(b.asunto || '').trim();
  const mensaje_detalle = String(b.mensaje_detalle || '').trim();
  const nombre_apellido = String(b.nombre_apellido || '').trim();
  const correo_electronico = String(b.correo_electronico || '').trim().toLowerCase();
  const telefono_whatsapp = String(b.telefono_whatsapp || '').trim().slice(0, 30) || null;

  if (!Number.isInteger(tipo_solicitud_id) || tipo_solicitud_id <= 0) {
    return res.status(400).json({ ok: false, error: 'Selecciona un tipo de solicitud válido.' });
  }
  if (!asunto || asunto.length < 3 || asunto.length > 180) {
    return res.status(400).json({ ok: false, error: 'El asunto es obligatorio (entre 3 y 180 caracteres).' });
  }
  if (!mensaje_detalle || mensaje_detalle.length < 10) {
    return res.status(400).json({ ok: false, error: 'Describe tu solicitud con al menos 10 caracteres.' });
  }

  const usuarioSesion = req.usuario || res.locals.usuario || null;
  const actorId = Number(usuarioSesion?.actor_id) > 0 ? Number(usuarioSesion.actor_id) : null;
  const esRegistrado = Boolean(actorId);

  if (!esRegistrado) {
    if (nombre_apellido.length < 3) {
      return res.status(400).json({ ok: false, error: 'Ingresa tu nombre y apellido (mínimo 3 caracteres).' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo_electronico)) {
      return res.status(400).json({ ok: false, error: 'Ingresa un correo electrónico válido.' });
    }
  }

  try {
    const [[tipoRow]] = await pool.query(
      `SELECT sla_respuesta_horas FROM contacto_tipos_solicitud WHERE tipo_solicitud_id = ? AND estatus = 'ACTIVO' LIMIT 1`,
      [tipo_solicitud_id]
    );
    if (!tipoRow) {
      return res.status(400).json({ ok: false, error: 'El tipo de solicitud seleccionado no está disponible.' });
    }

    const slaHoras = Number(tipoRow.sla_respuesta_horas) || 24;
    const codigoTicket = `CG-${new Date().getFullYear()}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const ipOrigen = String(req.ip || '127.0.0.1').slice(0, 45);
    const userAgent = String(req.get('user-agent') || '').slice(0, 255) || null;

    await pool.query(
      `INSERT INTO contacto_solicitudes (
        codigo_ticket, tipo_solicitud_id, actor_id, es_usuario_registrado,
        nombre_apellido, correo_electronico, telefono_whatsapp,
        asunto, mensaje_detalle, fecha_limite_sla, ip_origen, user_agent
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, DATE_ADD(NOW(), INTERVAL ? HOUR), ?, ?)`,
      [
        codigoTicket,
        tipo_solicitud_id,
        actorId,
        esRegistrado ? 1 : 0,
        nombre_apellido ? nombre_apellido.slice(0, 150) : null,
        correo_electronico ? correo_electronico.slice(0, 254) : null,
        telefono_whatsapp,
        asunto,
        mensaje_detalle,
        slaHoras,
        ipOrigen,
        userAgent,
      ]
    );

    return res.status(201).json({
      ok: true,
      codigo_ticket: codigoTicket,
      mensaje: `Solicitud enviada correctamente. Tu número de seguimiento es ${codigoTicket}.`,
    });
  } catch (err) {
    console.error('Error crearSolicitudContacto:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo registrar tu solicitud. Intenta de nuevo.' });
  }
}

const DOCUMENTOS_LEGALES_FALLBACK = {
  confidencialidad: {
    codigo: 'ACUERDO_CONFIDENCIALIDAD',
    titulo: 'Acuerdo de Confidencialidad',
    version: 'v1.0',
    fechaVigencia: '2026-01-01',
    resumen: 'Compromiso de resguardo de información comercial, cotizaciones, datos de obra y documentos técnicos compartidos en ConstruGuía.',
    secciones: [
      {
        titulo: '1. Objeto del Acuerdo',
        texto: 'ConstruGuía y los actores registrados (Personas Naturales, Personas Jurídicas y Usuarios de Aplicación) se comprometen a mantener estricta reserva sobre los datos técnicos, cotizaciones de la Pizarra Interactiva y documentación de verificación KYB intercambiados en la plataforma.',
      },
      {
        titulo: '2. Información Confidencial',
        texto: 'Se considera confidencial cualquier presupuesto, listado de precios corporativos, plano, ficha técnica, dato fiscal (RIF/Cédula) y conversación comercial generada dentro de los módulos autenticados.',
      },
      {
        titulo: '3. Obligaciones de Resguardo',
        texto: 'Queda prohibida la divulgación, venta o cesión no autorizada a terceros de información obtenida a través del directorio, marketplace o sala de solicitudes.',
      },
      {
        titulo: '4. Vigencia y Auditoría',
        texto: 'Este acuerdo rige desde el registro de la cuenta y permanece vigente durante toda la relación comercial, respaldado por registros de firma digital conforme a los lineamientos de seguridad ISO 27000.',
      },
    ],
  },
  privacidad: {
    codigo: 'POLITICA_PRIVACIDAD',
    titulo: 'Políticas de Privacidad',
    version: 'v1.0',
    fechaVigencia: '2026-01-01',
    resumen: 'Lineamientos sobre recolección, tratamiento, resguardo y derechos de los titulares sobre sus datos personales y corporativos en ConstruGuía.',
    secciones: [
      {
        titulo: '1. Datos que Recopilamos',
        texto: 'Recopilamos datos de identificación (nombre, razón social, cédula/RIF), datos de contacto (correo electrónico, teléfono, ubicación geográfica) y actividad dentro del portal para habilitar búsquedas, cotizaciones y notificaciones.',
      },
      {
        titulo: '2. Finalidad del Tratamiento',
        texto: 'La información se utiliza exclusivamente para operar la cuenta, validar la identidad del anunciante o profesional, emparejar solicitudes en la Pizarra Interactiva y enviar alertas del sistema.',
      },
      {
        titulo: '3. Seguridad de la Información',
        texto: 'Aplicamos cifrado de contraseñas, verificación OTP en dos pasos, control de sesiones revocables y bitácoras de auditoría para proteger el acceso a tu perfil.',
      },
      {
        titulo: '4. Derechos del Usuario',
        texto: 'Puedes solicitar la actualización, corrección o inactivación de tus datos desde Mi Perfil o mediante un ticket en la sección Contáctanos.',
      },
    ],
  },
};

async function renderDocumentoLegal(req, res) {
  const tipo = String(req.params.tipo || '').toLowerCase();
  const base = DOCUMENTOS_LEGALES_FALLBACK[tipo];
  if (!base) return res.redirect('/');

  let doc = { ...base, contenidoHtml: '' };

  try {
    const likeTerm = tipo === 'confidencialidad' ? '%CONFIDENCIALIDAD%' : '%PRIVACIDAD%';
    const [rows] = await pool.query(
      `SELECT titulo, version, contenido_html, actualizado_en
       FROM documentos_legales
       WHERE vigente = 1 AND (UPPER(tipo_documento) LIKE ? OR UPPER(titulo) LIKE ?)
       ORDER BY documento_id DESC
       LIMIT 1`,
      [likeTerm, likeTerm]
    );
    if (rows.length) {
      doc.titulo = rows[0].titulo || doc.titulo;
      doc.version = rows[0].version || doc.version;
      doc.contenidoHtml = rows[0].contenido_html || '';
    }
  } catch {
    // Modo solo Front: usa el contenido estructurado de respaldo
  }

  return res.render('paginas/documento-legal', {
    title: `${doc.titulo} | ConstruGuía`,
    doc,
    esConfidencialidad: tipo === 'confidencialidad',
  });
}

module.exports = {
  renderDirectorioProfesionales,
  renderDirectorioProveedores,
  renderNosotros,
  renderFaq,
  renderContactanos,
  crearSolicitudContacto,
  renderDocumentoLegal,
};
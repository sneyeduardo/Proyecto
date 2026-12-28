const crypto = require('crypto');
const { pool } = require('../config/db');
const authService = require('../services/auth.service');

const TIPOS_DOC_NATURAL = [
  { codigo: 'V', nombre: 'Venezolano (Cédula)' },
  { codigo: 'E', nombre: 'Extranjero (Cédula)' },
];

function normalizarTipoPerfil(valor) {
  const txt = String(valor || 'PROFESIONAL')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toUpperCase();
  return txt === 'TECNICO' ? 'TECNICO' : 'PROFESIONAL';
}

function normalizarVinculacion(valor) {
  const txt = String(valor || 'INDEPENDIENTE').trim().toUpperCase();
  if (txt.includes('EMPRESA') || txt.includes('VINCULADO')) return 'EMPRESA';
  if (txt === 'AMBOS') return 'AMBOS';
  return 'INDEPENDIENTE';
}

function normalizarContacto(valor) {
  const txt = String(valor || 'WHATSAPP').trim().toUpperCase();
  const validos = ['LLAMADA', 'WHATSAPP', 'CORREO', 'FORMULARIO'];
  return validos.includes(txt) ? txt : 'WHATSAPP';
}

function normalizarTags(tagsEntrada) {
  const lista = Array.isArray(tagsEntrada) ? tagsEntrada : [];
  return lista
    .map((t) => String(t || '').trim().replace(/\s+/g, ''))
    .filter(Boolean)
    .map((t) => (t.startsWith('#') ? t : `#${t}`))
    .slice(0, 3);
}

function parseDataUrlToBuffer(dataUrl) {
  if (!dataUrl || typeof dataUrl !== 'string') return { buffer: null, mime: null };
  const match = dataUrl.match(/^data:([\w/+.-]+);base64,(.+)$/);
  if (!match) return { buffer: null, mime: null };
  return {
    mime: match[1].slice(0, 50),
    buffer: Buffer.from(match[2], 'base64'),
  };
}

/**
 * GET /api/onboarding/catalogos
 */
async function obtenerCatalogos(req, res) {
  try {
    const [
      [categorias],
      [subespecialidades],
      [modalidades],
      [paises],
      [estados],
      [municipios],
      [zonasCobertura],
    ] = await Promise.all([
      pool.query('SELECT categoria_id, descripcion FROM categoria WHERE status = 1 ORDER BY descripcion ASC'),
      pool.query('SELECT subespecialidad_id, categoria_id, descripcion FROM subespecialidad WHERE status = 1 ORDER BY descripcion ASC'),
      pool.query('SELECT modalidad_id, descripcion FROM modalidad_servicios WHERE status = 1 ORDER BY modalidad_id ASC'),
      pool.query('SELECT pais_id, nombre_pais, descripcion FROM pais WHERE status = 1 ORDER BY pais_id ASC'),
      pool.query('SELECT estado_id, pais_id, descripcion FROM estado WHERE status = 1 ORDER BY descripcion ASC'),
      pool.query('SELECT municipio_id, estado_id, descripcion FROM municipio WHERE status = 1 ORDER BY descripcion ASC'),
      pool.query('SELECT zona_cobertura_id, descripcion FROM zonas_cobertura WHERE status = 1 ORDER BY zona_cobertura_id ASC'),
    ]);

    return res.json({
      ok: true,
      tiposDoc: TIPOS_DOC_NATURAL,
      categorias,
      subespecialidades,
      modalidades,
      paises,
      estados,
      municipios,
      zonasCobertura,
    });
  } catch (error) {
    console.error('Error en obtenerCatalogos:', error);
    return res.status(500).json({
      ok: false,
      error: 'No se pudieron cargar los catálogos desde la base de datos.',
    });
  }
}

/**
 * GET /api/onboarding/naturales
 * Lista los registros guardados en clientes_naturales para la tabla derecha del CRUD.
 */
async function listarNaturales(req, res) {
  try {
    const [rows] = await pool.query(`
      SELECT
        cn.actor_id,
        cn.tipo_documento,
        cn.numero_documento,
        cn.tipo_perfil,
        cn.nombres,
        cn.apellidos,
        cn.correo_e,
        cn.telefono_movil,
        cn.profesion_oficio,
        cn.estatus,
        cn.creado_en,
        (cn.img_publicidad_crud IS NOT NULL) AS tiene_banner,
        c.descripcion AS categoria_nombre,
        e.descripcion AS estado_nombre,
        m.descripcion AS municipio_nombre
      FROM clientes_naturales cn
      LEFT JOIN categoria c ON c.categoria_id = cn.categoria_id
      LEFT JOIN estado e ON e.estado_id = cn.estado_id
      LEFT JOIN municipio m ON m.municipio_id = cn.municipio_id
      ORDER BY cn.creado_en DESC
      LIMIT 50
    `);

    return res.json({ ok: true, registros: rows });
  } catch (error) {
    console.error('Error en listarNaturales:', error);
    return res.status(500).json({ ok: false, error: 'Error al listar personas naturales.' });
  }
}

/**
 * POST /api/onboarding/natural
 * Transacción: actores_comerciales (actor_id = cédula) -> clientes_naturales -> usuarios
 */
async function registrarNatural(req, res) {
  const b = req.body || {};

  const tipoDoc = String(b.tipo_documento || 'V').trim().toUpperCase();
  const numDoc = String(b.numero_documento || '').replace(/\D/g, '');
  const nombres = String(b.nombres || '').trim();
  const apellidos = String(b.apellidos || '').trim();
  const correo = String(b.correo_e || '').trim().toLowerCase();
  const password = String(b.password || '');
  const telMovil = String(b.telefono_movil || '').trim();
  const telFijo = String(b.telefono_fijo || '').trim() || null;
  const biografia = String(b.biografia || '').trim().slice(0, 250);
  const tags = normalizarTags(b.tags_seo);

  if (!['V', 'E'].includes(tipoDoc)) {
    return res.status(400).json({ ok: false, error: 'El tipo de documento para Persona Natural debe ser V o E.' });
  }
  if (!numDoc || numDoc.length < 6) {
    return res.status(400).json({ ok: false, error: 'Ingresa un número de cédula válido (mínimo 6 dígitos).' });
  }
  if (!nombres || !apellidos || !correo || !telMovil || !biografia) {
    return res.status(400).json({ ok: false, error: 'Completa nombres, apellidos, correo, teléfono móvil y biografía.' });
  }
  if (password.length < 8) {
    return res.status(400).json({ ok: false, error: 'La contraseña debe tener al menos 8 caracteres.' });
  }
  if (!b.termino_privacidad) {
    return res.status(400).json({ ok: false, error: 'Debes aceptar los términos y políticas de privacidad.' });
  }
  if (!b.categoria_id || !b.modalidad_id || !b.pais_id || !b.estado_id || !b.municipio_id) {
    return res.status(400).json({ ok: false, error: 'Selecciona categoría, modalidad, país, estado y municipio.' });
  }
  if (tags.length === 0) {
    return res.status(400).json({ ok: false, error: 'Agrega al menos 1 Tag SEO con prefijo #.' });
  }

  const fotoParsed = parseDataUrlToBuffer(b.foto_perfil_base64);
  const bannerCrudParsed = parseDataUrlToBuffer(b.banner_crud_base64);
  const bannerDirParsed = parseDataUrlToBuffer(b.banner_directorio_base64);

  const actorId = Number(numDoc);
  const conn = await pool.getConnection();

  try {
    await conn.beginTransaction();

    const [existeActor] = await conn.query(
      'SELECT actor_id FROM actores_comerciales WHERE actor_id = ? LIMIT 1',
      [actorId]
    );
    if (existeActor.length > 0) {
      await conn.rollback();
      return res.status(409).json({
        ok: false,
        error: `La cédula ${tipoDoc}-${numDoc} ya se encuentra registrada en ConstruGuía.`,
      });
    }

    const [existeCorreo] = await conn.query(
      'SELECT actor_id FROM clientes_naturales WHERE LOWER(correo_e) = ? LIMIT 1',
      [correo]
    );
    if (existeCorreo.length > 0) {
      await conn.rollback();
      return res.status(409).json({
        ok: false,
        error: 'Ese correo electrónico ya está asociado a otra cuenta.',
      });
    }

    const passwordHash = await authService.hashPassword(password);
    const codigoPublico = crypto.randomUUID();

    // 1. Supertipo: actores_comerciales
    await conn.query(
      `INSERT INTO actores_comerciales (actor_id, tipo_actor, codigo_publico, estado_comercial)
       VALUES (?, 'NATURAL', ?, 'ACTIVO')`,
      [actorId, codigoPublico]
    );

    // 2. Subtipo: clientes_naturales (incluye foto_perfil y banners ADS)
    await conn.query(
      `INSERT INTO clientes_naturales (
        tipo_documento, numero_documento, actor_id, tipo_perfil, password_hash,
        nombres, apellidos, fecha_nacimiento, telefono_movil, telefono_fijo,
        biografia, foto_perfil, foto_mime,
        categoria_id, subespecialidad1_id, subespecialidad2_id, subespecialidad3_id,
        disponibilidad, vinculacion, profesion_oficio,
        pais_id, estado_id, municipio_id, zona_cobertura_id,
        termino_privacidad, experiencia_a, id_colegio, modalidad_id,
        empresa_job, cargo_job, portafolio_pry1, portafolio_pry2, portafolio_pry3,
        direccion_oficina, correo_e, id_ig, id_tiktok, id_youtube, id_linkedin,
        contacto_preferencia, tag_seo1, tag_seo2, tag_seo3,
        img_publicidad_crud, img_publicidad_directorio
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        tipoDoc,
        numDoc,
        actorId,
        normalizarTipoPerfil(b.tipo_perfil),
        passwordHash,
        nombres.slice(0, 100),
        apellidos.slice(0, 100),
        b.fecha_nacimiento || null,
        telMovil.slice(0, 25),
        telFijo ? telFijo.slice(0, 25) : null,
        biografia,
        fotoParsed.buffer,
        fotoParsed.mime,
        Number(b.categoria_id),
        b.subespecialidad1_id ? Number(b.subespecialidad1_id) : null,
        b.subespecialidad2_id ? Number(b.subespecialidad2_id) : null,
        b.subespecialidad3_id ? Number(b.subespecialidad3_id) : null,
        b.disponibilidad ? 1 : 0,
        normalizarVinculacion(b.vinculacion),
        String(b.profesion_oficio || '').trim().slice(0, 120) || null,
        Number(b.pais_id),
        Number(b.estado_id),
        Number(b.municipio_id),
        b.zona_cobertura_id ? Number(b.zona_cobertura_id) : null,
        1,
        Math.max(0, Math.min(80, Number(b.experiencia_a) || 0)),
        String(b.id_colegio || '').trim().slice(0, 25) || null,
        Number(b.modalidad_id),
        String(b.empresa_job || '').trim().slice(0, 60) || null,
        String(b.cargo_job || '').trim().slice(0, 60) || null,
        String(b.portafolio_pry1 || '').trim().slice(0, 60) || null,
        String(b.portafolio_pry2 || '').trim().slice(0, 60) || null,
        String(b.portafolio_pry3 || '').trim().slice(0, 60) || null,
        String(b.direccion_oficina || '').trim().slice(0, 150) || null,
        correo,
        String(b.id_ig || '').trim().slice(0, 80) || null,
        String(b.id_tiktok || '').trim().slice(0, 80) || null,
        String(b.id_youtube || '').trim().slice(0, 80) || null,
        String(b.id_linkedin || '').trim().slice(0, 80) || null,
        normalizarContacto(b.contacto_preferencia),
        tags[0],
        tags[1] || null,
        tags[2] || null,
        bannerCrudParsed.buffer,
        bannerDirParsed.buffer,
      ]
    );

    // 3. Cuenta de acceso en usuarios
    await conn.query(
      `INSERT INTO usuarios (
        actor_id, tipo_documento, numero_documento, tipo_usuario,
        email, password_hash, nombre_mostrar, email_verificado,
        requiere_mfa_otp, estado_cuenta
      ) VALUES (?, ?, ?, 'CLIENTE_NATURAL', ?, ?, ?, 0, 1, 'ACTIVO')`,
      [
        actorId,
        tipoDoc,
        numDoc,
        correo,
        passwordHash,
        `${nombres} ${apellidos}`.slice(0, 120),
      ]
    );

    await conn.commit();

    return res.status(201).json({
      ok: true,
      actor_id: actorId,
      mensaje: `Registro guardado en Aiven correctamente (Actor #${actorId} - ${nombres} ${apellidos}).`,
    });
  } catch (error) {
    await conn.rollback();
    console.error('Error en registrarNatural:', error);

    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        ok: false,
        error: 'La cédula o el correo electrónico ya existen en la base de datos.',
      });
    }

    return res.status(500).json({
      ok: false,
      error: 'Error interno al guardar el registro en la base de datos.',
    });
  } finally {
    conn.release();
  }
}

module.exports = {
  obtenerCatalogos,
  listarNaturales,
  registrarNatural,
};
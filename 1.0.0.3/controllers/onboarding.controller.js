const crypto = require('crypto');
const { pool } = require('../config/db');
const authService = require('../services/auth.service');

/**
 * GET /api/onboarding/catalogos
 * Devuelve los catálogos activos desde Aiven para llenar los select de /Registro_Natural.
 */
async function obtenerCatalogos(req, res) {
  try {
    const [
      [tiposDoc],
      [categorias],
      [subespecialidades],
      [paises],
      [estados],
      [municipios],
      [modalidades],
      [zonas],
    ] = await Promise.all([
      pool.query("SELECT codigo, nombre FROM tipo_documento WHERE status = 'ACTIVO' AND aplica_a IN ('NATURAL', 'AMBOS') ORDER BY codigo"),
      pool.query("SELECT categoria_id, descripcion FROM categoria WHERE status = 'ACTIVO' ORDER BY categoria_id"),
      pool.query("SELECT subespecialidad_id, categoria_id, grupo, descripcion FROM subespecialidad WHERE status = 'ACTIVO' ORDER BY categoria_id, descripcion"),
      pool.query("SELECT pais_id, codigo_iso, nombre_pais FROM pais WHERE status = 'ACTIVO' ORDER BY pais_id"),
      pool.query("SELECT estado_id, pais_id, descripcion FROM estado WHERE status = 'ACTIVO' ORDER BY descripcion"),
      pool.query("SELECT municipio_id, estado_id, descripcion FROM municipio WHERE status = 'ACTIVO' ORDER BY descripcion"),
      pool.query("SELECT modalidad_id, descripcion FROM modalidad_servicios WHERE status = 'ACTIVO' ORDER BY modalidad_id"),
      pool.query("SELECT zona_cobertura_id, descripcion FROM zonas_cobertura WHERE status = 'ACTIVO' ORDER BY zona_cobertura_id"),
    ]);

    return res.json({
      ok: true,
      tiposDoc,
      categorias,
      subespecialidades,
      paises,
      estados,
      municipios,
      modalidades,
      zonas,
    });
  } catch (error) {
    console.error('Error cargando catálogos:', error);
    return res.status(500).json({ ok: false, error: 'Error al cargar catálogos de la base de datos.' });
  }
}

/**
 * POST /api/onboarding/natural
 * Registra Persona Natural + Usuario + Plan Gratuito + Historial Password + Firmas Legales.
 */
async function registrarNatural(req, res) {
  const b = req.body;

  // Normalización de enums y valores obligatorios
  const tipoDocumento = String(b.tipo_documento || '').trim().toUpperCase();
  const numeroDocumento = String(b.numero_documento || '').trim();
  const nombres = String(b.nombres || '').trim();
  const apellidos = String(b.apellidos || '').trim();
  const correo = String(b.correo_e || '').trim().toLowerCase();
  const password = String(b.password || '');
  const telefonoMovil = String(b.telefono_movil || '').trim();
  const biografia = String(b.biografia || '').trim();

  if (!tipoDocumento || !numeroDocumento || !nombres || !apellidos || !correo || !password || !telefonoMovil || !biografia) {
    return res.status(400).json({ ok: false, error: 'Completa todos los campos obligatorios marcados con *.' });
  }

  if (password.length < 8) {
    return res.status(400).json({ ok: false, error: 'La contraseña debe tener al menos 8 caracteres.' });
  }

  if (!b.termino_privacidad) {
    return res.status(400).json({ ok: false, error: 'Debes aceptar los términos y la política de privacidad.' });
  }

  const categoriaId = Number(b.categoria_id);
  const subesp1Id = Number(b.subespecialidad1_id);
  const subesp2Id = b.subespecialidad2_id ? Number(b.subespecialidad2_id) : null;
  const subesp3Id = b.subespecialidad3_id ? Number(b.subespecialidad3_id) : null;
  const paisId = Number(b.pais_id);
  const estadoId = Number(b.estado_id);
  const municipioId = Number(b.municipio_id);
  const modalidadId = Number(b.modalidad_id);
  const zonaId = b.zona_cobertura_id ? Number(b.zona_cobertura_id) : 1;

  if (!categoriaId || !subesp1Id || !paisId || !estadoId || !municipioId || !modalidadId) {
    return res.status(400).json({
      ok: false,
      error: 'Selecciona categoría, subespecialidad 1, país, estado, municipio y modalidad.',
    });
  }

  // Normalizar tags SEO (asegurar prefijo #)
  const rawTags = Array.isArray(b.tags_seo) ? b.tags_seo : [];
  const tagsLimpios = rawTags
    .map((t) => String(t).trim().replace(/\s+/g, ''))
    .filter(Boolean)
    .map((t) => (t.startsWith('#') ? t : `#${t}`))
    .slice(0, 3);

  const tag1 = tagsLimpios[0] || '#ConstruGuia';
  const tag2 = tagsLimpios[1] || null;
  const tag3 = tagsLimpios[2] || null;

  // Mapear enums del frontend al esquema MySQL
  const tipoPerfil = String(b.tipo_perfil || '').toUpperCase().includes('TÉC') ||
    String(b.tipo_perfil || '').toUpperCase().includes('TEC')
    ? 'TECNICO'
    : 'PROFESIONAL';

  const vincRaw = String(b.vinculacion || '').toUpperCase();
  const vinculacion = vincRaw.includes('AMBO')
    ? 'AMBOS'
    : vincRaw.includes('EMPR') || vincRaw.includes('VINC')
      ? 'EMPRESA'
      : 'INDEPENDIENTE';

  const prefRaw = String(b.contacto_preferencia || 'WHATSAPP').toUpperCase();
  const contactoPref = ['LLAMADA', 'WHATSAPP', 'CORREO', 'FORMULARIO'].includes(prefRaw)
    ? prefRaw
    : 'WHATSAPP';

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    // 1. Verificar duplicados por documento o correo
    const [dupDoc] = await conn.query(
      `SELECT actor_id FROM clientes_naturales
       WHERE tipo_documento = ? AND numero_documento = ? LIMIT 1`,
      [tipoDocumento, numeroDocumento]
    );
    if (dupDoc.length > 0) {
      await conn.rollback();
      return res.status(409).json({ ok: false, error: 'Ya existe un profesional registrado con ese documento.' });
    }

    const [dupEmail] = await conn.query(
      `SELECT usuario_id FROM usuarios WHERE email = ? LIMIT 1`,
      [correo]
    );
    if (dupEmail.length > 0) {
      await conn.rollback();
      return res.status(409).json({ ok: false, error: 'Ese correo electrónico ya está registrado.' });
    }

    // 2. Crear actor comercial (supertipo)
    const codigoPublico = crypto.randomUUID();
    const [actorRes] = await conn.query(
      `INSERT INTO actores_comerciales (tipo_actor, codigo_publico, estado_comercial)
       VALUES ('NATURAL', ?, 'ACTIVO')`,
      [codigoPublico]
    );
    const actorId = actorRes.insertId;

    // 3. Crear registro en clientes_naturales
    await conn.query(
      `INSERT INTO clientes_naturales (
        tipo_documento, numero_documento, actor_id, tipo_perfil,
        nombres, apellidos, fecha_nacimiento, telefono_movil, telefono_fijo,
        biografia, categoria_id, subespecialidad1_id, subespecialidad2_id, subespecialidad3_id,
        disponibilidad, vinculacion, profesion_oficio,
        pais_id, estado_id, municipio_id, zona_cobertura_id,
        termino_privacidad, experiencia_a, id_colegio, modalidad_id,
        empresa_job, cargo_job, portafolio_pry1, portafolio_pry2, portafolio_pry3,
        direccion_oficina, correo_e, id_ig, id_tiktok, id_youtube, id_linkedin,
        contacto_preferencia, tag_seo1, tag_seo2, tag_seo3
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        tipoDocumento,
        numeroDocumento,
        actorId,
        tipoPerfil,
        nombres,
        apellidos,
        b.fecha_nacimiento || null,
        telefonoMovil,
        b.telefono_fijo ? String(b.telefono_fijo).trim() : null,
        biografia.slice(0, 500),
        categoriaId,
        subesp1Id,
        subesp2Id,
        subesp3Id,
        b.disponibilidad === false ? 0 : 1,
        vinculacion,
        b.profesion_oficio ? String(b.profesion_oficio).trim() : null,
        paisId,
        estadoId,
        municipioId,
        zonaId,
        Number(b.experiencia_a) || 0,
        b.id_colegio ? String(b.id_colegio).trim() : null,
        modalidadId,
        b.empresa_job ? String(b.empresa_job).trim() : null,
        b.cargo_job ? String(b.cargo_job).trim() : null,
        b.portafolio_pry1 ? String(b.portafolio_pry1).trim() : null,
        b.portafolio_pry2 ? String(b.portafolio_pry2).trim() : null,
        b.portafolio_pry3 ? String(b.portafolio_pry3).trim() : null,
        b.direccion_oficina ? String(b.direccion_oficina).trim() : null,
        correo,
        b.id_ig ? String(b.id_ig).trim().slice(0, 60) : null,
        b.id_tiktok ? String(b.id_tiktok).trim().slice(0, 60) : null,
        b.id_youtube ? String(b.id_youtube).trim().slice(0, 60) : null,
        b.id_linkedin ? String(b.id_linkedin).trim().slice(0, 60) : null,
        contactoPref,
        tag1,
        tag2,
        tag3,
      ]
    );

    // 4. Crear usuario unificado (autenticación por prefijo + documento)
    const passwordHash = await authService.hashPassword(password);
    const nombreMostrar = `${nombres} ${apellidos}`.slice(0, 150);

    const [userRes] = await conn.query(
      `INSERT INTO usuarios (
        actor_id, tipo_documento, numero_documento, tipo_usuario,
        email, password_hash, nombre_mostrar, email_verificado,
        requiere_mfa_otp, estado_cuenta
      ) VALUES (?, ?, ?, 'CLIENTE_NATURAL', ?, ?, ?, 1, 1, 'ACTIVO')`,
      [actorId, tipoDocumento, numeroDocumento, correo, passwordHash, nombreMostrar]
    );
    const usuarioId = userRes.insertId;

    // 5. Registrar contraseña inicial en historial_passwords
    const ip = authService.getClientIp(req);
    await conn.query(
      `INSERT INTO historial_passwords (usuario_id, password_hash, ip_cambio)
       VALUES (?, ?, ?)`,
      [usuarioId, passwordHash, ip]
    );

    // 6. Asignar plan gratuito PLAN_FREE_NAT y perfil RBAC base
    const [planes] = await conn.query(
      `SELECT plan_id, rol_base_id FROM planes_afiliacion
       WHERE codigo_plan = 'PLAN_FREE_NAT' AND activo = 'ACTIVO' LIMIT 1`
    );

    if (planes.length > 0) {
      const { plan_id, rol_base_id } = planes[0];
      const [subRes] = await conn.query(
        `INSERT INTO suscripciones_clientes
          (actor_id, plan_id, ciclo_facturacion, fecha_inicio, fecha_fin, estado_suscripcion)
         VALUES (?, ?, 'GRATUITO', NOW(), NULL, 'ACTIVA')`,
        [actorId, plan_id]
      );

      await conn.query(
        `INSERT INTO clientes_perfiles
          (actor_id, rol_id, origen_asignacion, suscripcion_id, activo)
         VALUES (?, ?, 'PLAN_SUSCRIPCION', ?, 1)`,
        [actorId, rol_base_id, subRes.insertId]
      );
    }

    // 7. Registrar firmas digitales de documentos legales vigentes
    await authService.registrarFirmasLegales(conn, usuarioId, ip, req.headers['user-agent']);

    await conn.commit();

    return res.status(201).json({
      ok: true,
      mensaje: '¡Perfil registrado correctamente! Ahora puedes iniciar sesión con tu documento y contraseña.',
      actor_id: actorId,
      codigo_publico: codigoPublico,
      redirect: '/login',
    });
  } catch (error) {
    await conn.rollback();
    console.error('Error en registrarNatural:', error);
    return res.status(500).json({ ok: false, error: 'Error interno al guardar el registro.' });
  } finally {
    conn.release();
  }
}

module.exports = { obtenerCatalogos, registrarNatural };
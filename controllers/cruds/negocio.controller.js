const crypto = require('crypto');
const { pool } = require('../../config/db');

const NEGOCIO_NAV = Object.freeze([
  { slug: 'hub', label: '← Hub CRUDs', href: '/cruds' },
  { slug: 'actores', label: 'Actores Comerciales', href: '/cruds/actores' },
  { slug: 'personas-naturales', label: 'Personas Naturales', href: '/cruds/personas-naturales' },
  { slug: 'sucursales-juridicas', label: 'Sucursales Jurídicas', href: '/cruds/sucursales-juridicas' },
  { slug: 'vinculos-juridicos', label: 'Vínculos Jurídico-Natural', href: '/cruds/vinculos-juridicos' },
]);

const buildNav = (activoSlug) =>
  NEGOCIO_NAV.map((item) => ({ ...item, activo: item.slug === activoSlug }));

const toIsoDate = (val) => {
  if (!val) return '';
  if (val instanceof Date) return val.toISOString().slice(0, 10);
  const str = String(val).trim();
  return str.length >= 10 ? str.slice(0, 10) : str;
};

const toDateTime = (val) => {
  if (!val) return '-';
  if (val instanceof Date) return val.toISOString().replace('T', ' ').slice(0, 16);
  return String(val).replace('T', ' ').slice(0, 16);
};

const normalizarTag = (val, obligatorio = false) => {
  const limpio = String(val || '').trim().replace(/\s+/g, '');
  if (!limpio) return obligatorio ? null : null;
  return limpio.startsWith('#') ? limpio.slice(0, 100) : `#${limpio}`.slice(0, 100);
};

/* ============================================================================
   1. ACTORES COMERCIALES (actores_comerciales)
   ============================================================================ */
async function queryActores() {
  const [rows] = await pool.query(
    `SELECT actor_id, tipo_actor, codigo_publico, estado_comercial, creado_en, actualizado_en
     FROM actores_comerciales
     ORDER BY actor_id DESC`
  );
  return rows.map((r) => ({
    ...r,
    uuid_corto: `${String(r.codigo_publico || '').slice(0, 13)}...`,
    estado_slug: String(r.estado_comercial || '').toLowerCase(),
    creado_fmt: toDateTime(r.creado_en),
    actualizado_fmt: toDateTime(r.actualizado_en),
  }));
}

async function renderActores(req, res) {
  try {
    const actores = await queryActores();
    return res.render('cruds/actores', {
      title: 'Actores Comerciales | ConstruGuía',
      navItems: buildNav('actores'),
      actores,
    });
  } catch (err) {
    console.error('Error renderActores:', err);
    return res.status(500).send('Error cargando Actores Comerciales.');
  }
}

async function listarActores(req, res) {
  try {
    const actores = await queryActores();
    return res.json({ ok: true, registros: actores });
  } catch (err) {
    console.error('Error listarActores:', err);
    return res.status(500).json({ ok: false, error: 'Error consultando actores.' });
  }
}

async function crearActor(req, res) {
  const tipo = String(req.body?.tipo_actor || '').toUpperCase();
  const estado = String(req.body?.estado_comercial || 'EN_VERIFICACION').toUpperCase();
  const uuid = String(req.body?.codigo_publico || '').trim() || crypto.randomUUID();

  if (!['NATURAL', 'JURIDICO', 'USUARIO_APP'].includes(tipo)) {
    return res.status(400).json({ ok: false, error: 'Tipo de actor inválido.' });
  }
  if (!['ACTIVO', 'SUSPENDIDO', 'EN_VERIFICACION', 'INACTIVO'].includes(estado)) {
    return res.status(400).json({ ok: false, error: 'Estado comercial inválido.' });
  }
  if (uuid.length !== 36) {
    return res.status(400).json({ ok: false, error: 'El UUID debe tener exactamente 36 caracteres.' });
  }

  try {
    const [result] = await pool.query(
      `INSERT INTO actores_comerciales (tipo_actor, codigo_publico, estado_comercial)
       VALUES (?, ?, ?)`,
      [tipo, uuid, estado]
    );
    return res.status(201).json({ ok: true, id: result.insertId, mensaje: 'Actor comercial creado correctamente.' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ ok: false, error: 'Ya existe un actor con ese UUID.' });
    }
    console.error('Error crearActor:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo crear el actor comercial.' });
  }
}

async function actualizarActor(req, res) {
  const id = Number(req.params.id);
  const tipo = String(req.body?.tipo_actor || '').toUpperCase();
  const estado = String(req.body?.estado_comercial || '').toUpperCase();
  const uuid = String(req.body?.codigo_publico || '').trim();

  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ ok: false, error: 'ID inválido.' });
  if (!['NATURAL', 'JURIDICO', 'USUARIO_APP'].includes(tipo)) return res.status(400).json({ ok: false, error: 'Tipo de actor inválido.' });
  if (!['ACTIVO', 'SUSPENDIDO', 'EN_VERIFICACION', 'INACTIVO'].includes(estado)) return res.status(400).json({ ok: false, error: 'Estado comercial inválido.' });
  if (uuid.length !== 36) return res.status(400).json({ ok: false, error: 'UUID inválido (36 caracteres).' });

  try {
    const [result] = await pool.query(
      `UPDATE actores_comerciales
       SET tipo_actor = ?, codigo_publico = ?, estado_comercial = ?
       WHERE actor_id = ?`,
      [tipo, uuid, estado, id]
    );
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Actor no encontrado.' });
    return res.json({ ok: true, mensaje: 'Actor comercial actualizado correctamente.' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ ok: false, error: 'Ese UUID ya pertenece a otro actor.' });
    }
    console.error('Error actualizarActor:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo actualizar el actor.' });
  }
}

async function eliminarActor(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ ok: false, error: 'ID inválido.' });

  try {
    const [result] = await pool.query('DELETE FROM actores_comerciales WHERE actor_id = ?', [id]);
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Actor no encontrado.' });
    return res.json({ ok: true, mensaje: 'Actor eliminado permanentemente.' });
  } catch (err) {
    if (err.code === 'ER_ROW_IS_REFERENCED_2') {
      return res.status(409).json({
        ok: false,
        error: 'No se puede eliminar: el actor tiene usuarios, perfiles o clientes vinculados. Cámbialo a INACTIVO o SUSPENDIDO.',
      });
    }
    console.error('Error eliminarActor:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo eliminar el actor.' });
  }
}

/* ============================================================================
   2. PERSONAS NATURALES (clientes_naturales)
   ============================================================================ */
async function queryNaturales() {
  const [rows] = await pool.query(
    `SELECT cn.*,
            c.descripcion AS categoria_nombre,
            s1.descripcion AS subesp1_nombre,
            e.descripcion AS estado_nombre,
            m.descripcion AS municipio_nombre
     FROM clientes_naturales cn
     INNER JOIN categoria c ON c.categoria_id = cn.categoria_id
     INNER JOIN subespecialidad s1 ON s1.subespecialidad_id = cn.subespecialidad1_id
     INNER JOIN estado e ON e.estado_id = cn.estado_id
     INNER JOIN municipio m ON m.municipio_id = cn.municipio_id
     ORDER BY cn.creado_en DESC`
  );
  return rows.map((r) => ({
    ...r,
    fecha_nacimiento_iso: toIsoDate(r.fecha_nacimiento),
    status_slug: String(r.status || '').toLowerCase(),
    es_activo: r.status === 'ACTIVO',
  }));
}

async function queryCatalogosNaturales() {
  const [
    [tiposDoc],
    [categorias],
    [subespecialidades],
    [paises],
    [estados],
    [municipios],
    [zonas],
    [modalidades],
  ] = await Promise.all([
    pool.query(`SELECT codigo, nombre FROM tipo_documento WHERE status = 'ACTIVO' AND aplica_a IN ('NATURAL','AMBOS') ORDER BY codigo`),
    pool.query(`SELECT categoria_id AS id, descripcion FROM categoria WHERE status = 'ACTIVO' ORDER BY descripcion`),
    pool.query(`SELECT subespecialidad_id AS id, categoria_id, descripcion FROM subespecialidad WHERE status = 'ACTIVO' ORDER BY descripcion`),
    pool.query(`SELECT pais_id AS id, nombre_pais AS descripcion FROM pais WHERE status = 'ACTIVO' ORDER BY nombre_pais`),
    pool.query(`SELECT estado_id AS id, pais_id, descripcion FROM estado WHERE status = 'ACTIVO' ORDER BY descripcion`),
    pool.query(`SELECT municipio_id AS id, estado_id, descripcion FROM municipio WHERE status = 'ACTIVO' ORDER BY descripcion`),
    pool.query(`SELECT zona_cobertura_id AS id, descripcion FROM zonas_cobertura WHERE status = 'ACTIVO' ORDER BY descripcion`),
    pool.query(`SELECT modalidad_id AS id, descripcion FROM modalidad_servicios WHERE status = 'ACTIVO' ORDER BY descripcion`),
  ]);

  return { tiposDoc, categorias, subespecialidades, paises, estados, municipios, zonas, modalidades };
}

async function renderNaturales(req, res) {
  try {
    const [registros, catalogos] = await Promise.all([queryNaturales(), queryCatalogosNaturales()]);
    return res.render('cruds/personas-naturales', {
      title: 'Personas Naturales | ConstruGuía',
      navItems: buildNav('personas-naturales'),
      registros,
      catalogos,
      catalogosJson: JSON.stringify(catalogos),
    });
  } catch (err) {
    console.error('Error renderNaturales:', err);
    return res.status(500).send('Error cargando Personas Naturales.');
  }
}

async function listarNaturales(req, res) {
  try {
    const registros = await queryNaturales();
    return res.json({ ok: true, registros });
  } catch (err) {
    console.error('Error listarNaturales:', err);
    return res.status(500).json({ ok: false, error: 'Error consultando personas naturales.' });
  }
}

function validarNatural(body) {
  const tipo_documento = String(body.tipo_documento || '').trim().toUpperCase();
  const numero_documento = String(body.numero_documento || '').trim();
  const tipo_perfil = ['PROFESIONAL', 'TECNICO'].includes(body.tipo_perfil) ? body.tipo_perfil : 'PROFESIONAL';
  const nombres = String(body.nombres || '').trim();
  const apellidos = String(body.apellidos || '').trim();
  const telefono_movil = String(body.telefono_movil || '').trim();
  const biografia = String(body.biografia || '').trim();
  const correo_e = String(body.correo_e || '').trim().toLowerCase();
  const categoria_id = Number(body.categoria_id);
  const subespecialidad1_id = Number(body.subespecialidad1_id);
  const pais_id = Number(body.pais_id);
  const estado_id = Number(body.estado_id);
  const municipio_id = Number(body.municipio_id);
  const modalidad_id = Number(body.modalidad_id);
  const tag_seo1 = normalizarTag(body.tag_seo1, true);

  if (!tipo_documento || !numero_documento) return { error: 'Tipo y número de documento son obligatorios.' };
  if (!nombres || !apellidos) return { error: 'Nombres y apellidos son obligatorios.' };
  if (!telefono_movil) return { error: 'El teléfono móvil es obligatorio.' };
  if (!correo_e) return { error: 'El correo electrónico es obligatorio.' };
  if (!biografia) return { error: 'La biografía es obligatoria.' };
  if (!categoria_id || !subespecialidad1_id) return { error: 'Debes seleccionar categoría y subespecialidad principal.' };
  if (!pais_id || !estado_id || !municipio_id) return { error: 'País, estado y municipio son obligatorios.' };
  if (!modalidad_id) return { error: 'Debes seleccionar la modalidad de servicio.' };
  if (!tag_seo1) return { error: 'El Tag SEO #1 es obligatorio (ej. #IngenieriaCivil).' };

  return {
    tipo_documento,
    numero_documento,
    tipo_perfil,
    nombres,
    apellidos,
    fecha_nacimiento: body.fecha_nacimiento ? toIsoDate(body.fecha_nacimiento) : null,
    telefono_movil,
    telefono_fijo: String(body.telefono_fijo || '').trim() || null,
    biografia: biografia.slice(0, 500),
    categoria_id,
    subespecialidad1_id,
    subespecialidad2_id: Number(body.subespecialidad2_id) || null,
    subespecialidad3_id: Number(body.subespecialidad3_id) || null,
    disponibilidad: body.disponibilidad ? 1 : 0,
    vinculacion: ['INDEPENDIENTE', 'EMPRESA', 'AMBOS'].includes(body.vinculacion) ? body.vinculacion : 'INDEPENDIENTE',
    profesion_oficio: String(body.profesion_oficio || '').trim() || null,
    pais_id,
    estado_id,
    municipio_id,
    zona_cobertura_id: Number(body.zona_cobertura_id) || null,
    experiencia_a: Math.min(99, Math.max(0, Number(body.experiencia_a) || 0)),
    id_colegio: String(body.id_colegio || '').trim() || null,
    modalidad_id,
    empresa_job: String(body.empresa_job || '').trim() || null,
    cargo_job: String(body.cargo_job || '').trim() || null,
    portafolio_pry1: String(body.portafolio_pry1 || '').trim() || null,
    portafolio_pry2: String(body.portafolio_pry2 || '').trim() || null,
    portafolio_pry3: String(body.portafolio_pry3 || '').trim() || null,
    direccion_oficina: String(body.direccion_oficina || '').trim() || null,
    correo_e,
    id_ig: String(body.id_ig || '').trim() || null,
    id_linkedin: String(body.id_linkedin || '').trim() || null,
    contacto_preferencia: ['LLAMADA', 'WHATSAPP', 'CORREO', 'FORMULARIO'].includes(body.contacto_preferencia)
      ? body.contacto_preferencia
      : 'WHATSAPP',
    tag_seo1,
    tag_seo2: normalizarTag(body.tag_seo2),
    tag_seo3: normalizarTag(body.tag_seo3),
    status: ['ACTIVO', 'INACTIVO', 'SUSPENDIDO'].includes(body.status) ? body.status : 'ACTIVO',
  };
}

async function crearNatural(req, res) {
  const d = validarNatural(req.body || {});
  if (d.error) return res.status(400).json({ ok: false, error: d.error });

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    let actorId = Number(req.body?.actor_id) || null;
    if (!actorId) {
      const [actorRes] = await conn.query(
        `INSERT INTO actores_comerciales (tipo_actor, codigo_publico, estado_comercial)
         VALUES ('NATURAL', ?, 'ACTIVO')`,
        [crypto.randomUUID()]
      );
      actorId = actorRes.insertId;
    }

    await conn.query(
      `INSERT INTO clientes_naturales (
        tipo_documento, numero_documento, actor_id, tipo_perfil, nombres, apellidos,
        fecha_nacimiento, telefono_movil, telefono_fijo, biografia,
        categoria_id, subespecialidad1_id, subespecialidad2_id, subespecialidad3_id,
        disponibilidad, vinculacion, profesion_oficio, pais_id, estado_id, municipio_id,
        zona_cobertura_id, termino_privacidad, experiencia_a, id_colegio, modalidad_id,
        empresa_job, cargo_job, portafolio_pry1, portafolio_pry2, portafolio_pry3,
        direccion_oficina, correo_e, id_ig, id_linkedin, contacto_preferencia,
        tag_seo1, tag_seo2, tag_seo3, status
      ) VALUES (?,?,?,?,?,?, ?,?,?,?, ?,?,?,?, ?,?,?,?,?,?, ?,1,?,?,?, ?,?,?,?,?, ?,?,?,?,?, ?,?,?,?)`,
      [
        d.tipo_documento, d.numero_documento, actorId, d.tipo_perfil, d.nombres, d.apellidos,
        d.fecha_nacimiento, d.telefono_movil, d.telefono_fijo, d.biografia,
        d.categoria_id, d.subespecialidad1_id, d.subespecialidad2_id, d.subespecialidad3_id,
        d.disponibilidad, d.vinculacion, d.profesion_oficio, d.pais_id, d.estado_id, d.municipio_id,
        d.zona_cobertura_id, d.experiencia_a, d.id_colegio, d.modalidad_id,
        d.empresa_job, d.cargo_job, d.portafolio_pry1, d.portafolio_pry2, d.portafolio_pry3,
        d.direccion_oficina, d.correo_e, d.id_ig, d.id_linkedin, d.contacto_preferencia,
        d.tag_seo1, d.tag_seo2, d.tag_seo3, d.status,
      ]
    );

    await conn.commit();
    return res.status(201).json({ ok: true, actor_id: actorId, mensaje: 'Persona natural registrada correctamente.' });
  } catch (err) {
    await conn.rollback();
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ ok: false, error: 'Ya existe una persona natural con ese documento, correo o actor_id.' });
    }
    console.error('Error crearNatural:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo registrar la persona natural.' });
  } finally {
    conn.release();
  }
}

async function actualizarNatural(req, res) {
  const { tipo, numero } = req.params;
  const d = validarNatural({ ...req.body, tipo_documento: tipo, numero_documento: numero });
  if (d.error) return res.status(400).json({ ok: false, error: d.error });

  try {
    const [result] = await pool.query(
      `UPDATE clientes_naturales
       SET tipo_perfil = ?, nombres = ?, apellidos = ?, fecha_nacimiento = ?,
           telefono_movil = ?, telefono_fijo = ?, biografia = ?,
           categoria_id = ?, subespecialidad1_id = ?, subespecialidad2_id = ?, subespecialidad3_id = ?,
           disponibilidad = ?, vinculacion = ?, profesion_oficio = ?,
           pais_id = ?, estado_id = ?, municipio_id = ?, zona_cobertura_id = ?,
           experiencia_a = ?, id_colegio = ?, modalidad_id = ?,
           empresa_job = ?, cargo_job = ?, portafolio_pry1 = ?, portafolio_pry2 = ?, portafolio_pry3 = ?,
           direccion_oficina = ?, correo_e = ?, id_ig = ?, id_linkedin = ?,
           contacto_preferencia = ?, tag_seo1 = ?, tag_seo2 = ?, tag_seo3 = ?, status = ?
       WHERE tipo_documento = ? AND numero_documento = ?`,
      [
        d.tipo_perfil, d.nombres, d.apellidos, d.fecha_nacimiento,
        d.telefono_movil, d.telefono_fijo, d.biografia,
        d.categoria_id, d.subespecialidad1_id, d.subespecialidad2_id, d.subespecialidad3_id,
        d.disponibilidad, d.vinculacion, d.profesion_oficio,
        d.pais_id, d.estado_id, d.municipio_id, d.zona_cobertura_id,
        d.experiencia_a, d.id_colegio, d.modalidad_id,
        d.empresa_job, d.cargo_job, d.portafolio_pry1, d.portafolio_pry2, d.portafolio_pry3,
        d.direccion_oficina, d.correo_e, d.id_ig, d.id_linkedin,
        d.contacto_preferencia, d.tag_seo1, d.tag_seo2, d.tag_seo3, d.status,
        tipo.toUpperCase(), numero,
      ]
    );
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Persona natural no encontrada.' });
    return res.json({ ok: true, mensaje: 'Persona natural actualizada correctamente.' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ ok: false, error: 'Ese correo ya pertenece a otra persona natural.' });
    }
    console.error('Error actualizarNatural:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo actualizar la persona natural.' });
  }
}

async function cambiarEstadoNatural(req, res) {
  const { tipo, numero } = req.params;
  const status = String(req.body?.status || '').toUpperCase();
  if (!['ACTIVO', 'INACTIVO', 'SUSPENDIDO'].includes(status)) {
    return res.status(400).json({ ok: false, error: 'Estado inválido.' });
  }

  try {
    const [result] = await pool.query(
      `UPDATE clientes_naturales SET status = ? WHERE tipo_documento = ? AND numero_documento = ?`,
      [status, tipo.toUpperCase(), numero]
    );
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Registro no encontrado.' });
    return res.json({ ok: true, mensaje: `Estado actualizado a ${status}.` });
  } catch (err) {
    console.error('Error cambiarEstadoNatural:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo cambiar el estado.' });
  }
}

async function eliminarNatural(req, res) {
  const { tipo, numero } = req.params;
  try {
    const [result] = await pool.query(
      `DELETE FROM clientes_naturales WHERE tipo_documento = ? AND numero_documento = ?`,
      [tipo.toUpperCase(), numero]
    );
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Registro no encontrado.' });
    return res.json({ ok: true, mensaje: 'Persona natural eliminada.' });
  } catch (err) {
    if (err.code === 'ER_ROW_IS_REFERENCED_2') {
      return res.status(409).json({ ok: false, error: 'Tiene vínculos registrados. Usa "Inactivar" en su lugar.' });
    }
    console.error('Error eliminarNatural:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo eliminar.' });
  }
}

/* ============================================================================
   3. SUCURSALES JURÍDICAS (sucursales_jur)
   ============================================================================ */
async function querySucursales() {
  const [rows] = await pool.query(
    `SELECT s.*,
            cj.razon_social,
            cj.nombre_comercial,
            p.nombre_pais,
            e.descripcion AS estado_nombre,
            m.descripcion AS municipio_nombre
     FROM sucursales_jur s
     INNER JOIN clientes_juridicos cj
       ON cj.tipo_identificacion = s.tipo_identificacion
      AND cj.numero_identificacion = s.numero_identificacion
     INNER JOIN pais p ON p.pais_id = s.pais_id
     INNER JOIN estado e ON e.estado_id = s.estado_id
     INNER JOIN municipio m ON m.municipio_id = s.municipio_id
     ORDER BY s.tipo_identificacion, s.numero_identificacion, s.sucursal_id ASC`
  );
  return rows.map((r) => ({
    ...r,
    cliente_key: `${r.tipo_identificacion}|${r.numero_identificacion}`,
    activo: r.status === 'ACTIVO',
  }));
}

async function renderSucursales(req, res) {
  try {
    const [sucursales, [juridicos], [paises], [estados], [municipios]] = await Promise.all([
      querySucursales(),
      pool.query(`SELECT tipo_identificacion, numero_identificacion, razon_social, nombre_comercial FROM clientes_juridicos ORDER BY razon_social`),
      pool.query(`SELECT pais_id AS id, nombre_pais AS descripcion FROM pais WHERE status = 'ACTIVO' ORDER BY nombre_pais`),
      pool.query(`SELECT estado_id AS id, pais_id, descripcion FROM estado WHERE status = 'ACTIVO' ORDER BY descripcion`),
      pool.query(`SELECT municipio_id AS id, estado_id, descripcion FROM municipio WHERE status = 'ACTIVO' ORDER BY descripcion`),
    ]);

    return res.render('cruds/sucursales-juridicas', {
      title: 'Sucursales Jurídicas | ConstruGuía',
      navItems: buildNav('sucursales-juridicas'),
      sucursales,
      juridicos: juridicos.map((j) => ({
        ...j,
        cliente_key: `${j.tipo_identificacion}|${j.numero_identificacion}`,
      })),
      paises,
      geoJson: JSON.stringify({ paises, estados, municipios }),
    });
  } catch (err) {
    console.error('Error renderSucursales:', err);
    return res.status(500).send('Error cargando Sucursales Jurídicas.');
  }
}

async function listarSucursales(req, res) {
  try {
    const registros = await querySucursales();
    return res.json({ ok: true, registros });
  } catch (err) {
    console.error('Error listarSucursales:', err);
    return res.status(500).json({ ok: false, error: 'Error consultando sucursales.' });
  }
}

async function crearSucursal(req, res) {
  const b = req.body || {};
  const tipo = String(b.tipo_identificacion || '').trim().toUpperCase();
  const numero = String(b.numero_identificacion || '').trim();
  const descripcion = String(b.descripcion || '').trim();
  const pais_id = Number(b.pais_id);
  const estado_id = Number(b.estado_id);
  const municipio_id = Number(b.municipio_id);
  const direccion = String(b.direccion_sucursal || '').trim();
  const telefono = String(b.telefono_sucursal || '').trim();
  const status = b.status === 'INACTIVO' ? 'INACTIVO' : 'ACTIVO';

  if (!tipo || !numero) return res.status(400).json({ ok: false, error: 'Debes seleccionar un cliente jurídico.' });
  if (!descripcion || descripcion.length > 80) return res.status(400).json({ ok: false, error: 'Descripción obligatoria (máx. 80 caracteres).' });
  if (!pais_id || !estado_id || !municipio_id) return res.status(400).json({ ok: false, error: 'País, estado y municipio son obligatorios.' });
  if (!direccion || !telefono) return res.status(400).json({ ok: false, error: 'Dirección y teléfono son obligatorios.' });

  try {
    const [[maxRow]] = await pool.query(
      `SELECT COALESCE(MAX(sucursal_id), 0) AS max_id
       FROM sucursales_jur
       WHERE tipo_identificacion = ? AND numero_identificacion = ?`,
      [tipo, numero]
    );
    const nextSucursalId = Number(maxRow.max_id) + 1;

    await pool.query(
      `INSERT INTO sucursales_jur
        (tipo_identificacion, numero_identificacion, sucursal_id, descripcion,
         pais_id, estado_id, municipio_id, direccion_sucursal, telefono_sucursal, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [tipo, numero, nextSucursalId, descripcion, pais_id, estado_id, municipio_id, direccion.slice(0, 180), telefono.slice(0, 25), status]
    );

    return res.status(201).json({ ok: true, sucursal_id: nextSucursalId, mensaje: `Sucursal #${nextSucursalId} creada correctamente.` });
  } catch (err) {
    if (err.code === 'ER_NO_REFERENCED_ROW_2') {
      return res.status(400).json({ ok: false, error: 'El cliente jurídico o la ubicación seleccionada no existe.' });
    }
    console.error('Error crearSucursal:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo crear la sucursal.' });
  }
}

async function actualizarSucursal(req, res) {
  const { tipo, numero, sucursalId } = req.params;
  const b = req.body || {};
  const descripcion = String(b.descripcion || '').trim();
  const pais_id = Number(b.pais_id);
  const estado_id = Number(b.estado_id);
  const municipio_id = Number(b.municipio_id);
  const direccion = String(b.direccion_sucursal || '').trim();
  const telefono = String(b.telefono_sucursal || '').trim();
  const status = b.status === 'INACTIVO' ? 'INACTIVO' : 'ACTIVO';

  if (!descripcion || !pais_id || !estado_id || !municipio_id || !direccion || !telefono) {
    return res.status(400).json({ ok: false, error: 'Todos los campos obligatorios deben estar completos.' });
  }

  try {
    const [result] = await pool.query(
      `UPDATE sucursales_jur
       SET descripcion = ?, pais_id = ?, estado_id = ?, municipio_id = ?,
           direccion_sucursal = ?, telefono_sucursal = ?, status = ?
       WHERE tipo_identificacion = ? AND numero_identificacion = ? AND sucursal_id = ?`,
      [descripcion.slice(0, 80), pais_id, estado_id, municipio_id, direccion.slice(0, 180), telefono.slice(0, 25), status, tipo.toUpperCase(), numero, Number(sucursalId)]
    );
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Sucursal no encontrada.' });
    return res.json({ ok: true, mensaje: 'Sucursal actualizada correctamente.' });
  } catch (err) {
    console.error('Error actualizarSucursal:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo actualizar la sucursal.' });
  }
}

async function cambiarEstadoSucursal(req, res) {
  const { tipo, numero, sucursalId } = req.params;
  const status = req.body?.status === 'INACTIVO' ? 'INACTIVO' : 'ACTIVO';
  try {
    const [result] = await pool.query(
      `UPDATE sucursales_jur SET status = ?
       WHERE tipo_identificacion = ? AND numero_identificacion = ? AND sucursal_id = ?`,
      [status, tipo.toUpperCase(), numero, Number(sucursalId)]
    );
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Sucursal no encontrada.' });
    return res.json({ ok: true, mensaje: `Sucursal marcada como ${status}.` });
  } catch (err) {
    console.error('Error cambiarEstadoSucursal:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo cambiar el estado.' });
  }
}

async function eliminarSucursal(req, res) {
  const { tipo, numero, sucursalId } = req.params;
  try {
    const [result] = await pool.query(
      `DELETE FROM sucursales_jur
       WHERE tipo_identificacion = ? AND numero_identificacion = ? AND sucursal_id = ?`,
      [tipo.toUpperCase(), numero, Number(sucursalId)]
    );
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Sucursal no encontrada.' });
    return res.json({ ok: true, mensaje: 'Sucursal eliminada.' });
  } catch (err) {
    if (err.code === 'ER_ROW_IS_REFERENCED_2') {
      return res.status(409).json({ ok: false, error: 'La sucursal tiene stock vinculado. Inactívala en su lugar.' });
    }
    console.error('Error eliminarSucursal:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo eliminar la sucursal.' });
  }
}

/* ============================================================================
   4. VÍNCULOS JURÍDICO - NATURAL (juridicos_personas_naturales)
   ============================================================================ */
async function queryVinculos() {
  const [rows] = await pool.query(
    `SELECT jpn.*,
            cj.razon_social AS juridico_nombre,
            CONCAT(cn.nombres, ' ', cn.apellidos) AS natural_nombre
     FROM juridicos_personas_naturales jpn
     INNER JOIN clientes_juridicos cj ON cj.actor_id = jpn.juridico_actor_id
     INNER JOIN clientes_naturales cn ON cn.actor_id = jpn.natural_actor_id
     ORDER BY jpn.relacion_id DESC`
  );
  return rows.map((r) => ({
    ...r,
    fecha_inicio_iso: toIsoDate(r.fecha_inicio),
    fecha_fin_iso: toIsoDate(r.fecha_fin),
    estado_slug: String(r.estado_vinculo || '').toLowerCase(),
    es_revocado: r.estado_vinculo === 'REVOCADO',
  }));
}

async function renderVinculos(req, res) {
  try {
    const [vinculos, [juridicos], [naturales]] = await Promise.all([
      queryVinculos(),
      pool.query(`SELECT actor_id, razon_social, tipo_identificacion, numero_identificacion FROM clientes_juridicos ORDER BY razon_social`),
      pool.query(`SELECT actor_id, CONCAT(nombres, ' ', apellidos) AS nombre_completo, tipo_documento, numero_documento FROM clientes_naturales ORDER BY nombres`),
    ]);

    return res.render('cruds/vinculos-juridicos', {
      title: 'Vínculos Jurídico-Natural | ConstruGuía',
      navItems: buildNav('vinculos-juridicos'),
      vinculos,
      juridicos,
      naturales,
    });
  } catch (err) {
    console.error('Error renderVinculos:', err);
    return res.status(500).send('Error cargando Vínculos Jurídicos.');
  }
}

async function listarVinculos(req, res) {
  try {
    const registros = await queryVinculos();
    return res.json({ ok: true, registros });
  } catch (err) {
    console.error('Error listarVinculos:', err);
    return res.status(500).json({ ok: false, error: 'Error consultando vínculos.' });
  }
}

async function crearVinculo(req, res) {
  const b = req.body || {};
  const juridico_actor_id = Number(b.juridico_actor_id);
  const natural_actor_id = Number(b.natural_actor_id);
  const cargo_empresa = String(b.cargo_empresa || '').trim();
  const es_rep = b.es_representante_legal ? 1 : 0;
  const puede_mkt = b.puede_gestionar_marketplace ? 1 : 0;
  const estado = ['ACTIVO', 'PENDIENTE', 'REVOCADO'].includes(b.estado_vinculo) ? b.estado_vinculo : 'ACTIVO';
  const fecha_inicio = toIsoDate(b.fecha_inicio);
  const fecha_fin = toIsoDate(b.fecha_fin) || null;

  if (!juridico_actor_id || !natural_actor_id) return res.status(400).json({ ok: false, error: 'Debes seleccionar el cliente jurídico y la persona natural.' });
  if (!cargo_empresa || cargo_empresa.length > 100) return res.status(400).json({ ok: false, error: 'El cargo en la empresa es obligatorio (máx. 100 caracteres).' });
  if (!fecha_inicio) return res.status(400).json({ ok: false, error: 'La fecha de inicio es obligatoria.' });

  try {
    const [result] = await pool.query(
      `INSERT INTO juridicos_personas_naturales
        (juridico_actor_id, natural_actor_id, cargo_empresa, es_representante_legal,
         puede_gestionar_marketplace, estado_vinculo, fecha_inicio, fecha_fin)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [juridico_actor_id, natural_actor_id, cargo_empresa, es_rep, puede_mkt, estado, fecha_inicio, fecha_fin]
    );
    return res.status(201).json({ ok: true, id: result.insertId, mensaje: 'Vínculo registrado correctamente.' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ ok: false, error: 'Ya existe un vínculo con ese mismo estado entre esa empresa y persona.' });
    }
    console.error('Error crearVinculo:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo registrar el vínculo.' });
  }
}

async function actualizarVinculo(req, res) {
  const id = Number(req.params.id);
  const b = req.body || {};
  const juridico_actor_id = Number(b.juridico_actor_id);
  const natural_actor_id = Number(b.natural_actor_id);
  const cargo_empresa = String(b.cargo_empresa || '').trim();
  const es_rep = b.es_representante_legal ? 1 : 0;
  const puede_mkt = b.puede_gestionar_marketplace ? 1 : 0;
  const estado = ['ACTIVO', 'PENDIENTE', 'REVOCADO'].includes(b.estado_vinculo) ? b.estado_vinculo : 'ACTIVO';
  const fecha_inicio = toIsoDate(b.fecha_inicio);
  const fecha_fin = toIsoDate(b.fecha_fin) || null;

  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ ok: false, error: 'ID inválido.' });
  if (!juridico_actor_id || !natural_actor_id || !cargo_empresa || !fecha_inicio) {
    return res.status(400).json({ ok: false, error: 'Completa todos los campos obligatorios.' });
  }

  try {
    const [result] = await pool.query(
      `UPDATE juridicos_personas_naturales
       SET juridico_actor_id = ?, natural_actor_id = ?, cargo_empresa = ?,
           es_representante_legal = ?, puede_gestionar_marketplace = ?,
           estado_vinculo = ?, fecha_inicio = ?, fecha_fin = ?
       WHERE relacion_id = ?`,
      [juridico_actor_id, natural_actor_id, cargo_empresa.slice(0, 100), es_rep, puede_mkt, estado, fecha_inicio, fecha_fin, id]
    );
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Vínculo no encontrado.' });
    return res.json({ ok: true, mensaje: 'Vínculo actualizado correctamente.' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ ok: false, error: 'Ya existe otro vínculo igual con ese estado.' });
    }
    console.error('Error actualizarVinculo:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo actualizar el vínculo.' });
  }
}

async function cambiarEstadoVinculo(req, res) {
  const id = Number(req.params.id);
  const estado = String(req.body?.estado_vinculo || '').toUpperCase();
  if (!Number.isInteger(id) || !['ACTIVO', 'PENDIENTE', 'REVOCADO'].includes(estado)) {
    return res.status(400).json({ ok: false, error: 'Parámetros inválidos.' });
  }

  try {
    const [result] = await pool.query(
      `UPDATE juridicos_personas_naturales SET estado_vinculo = ? WHERE relacion_id = ?`,
      [estado, id]
    );
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Vínculo no encontrado.' });
    return res.json({ ok: true, mensaje: `Vínculo marcado como ${estado}.` });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ ok: false, error: `Ya existe un vínculo en estado ${estado} para este par.` });
    }
    console.error('Error cambiarEstadoVinculo:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo actualizar el estado.' });
  }
}

async function eliminarVinculo(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ ok: false, error: 'ID inválido.' });
  try {
    const [result] = await pool.query('DELETE FROM juridicos_personas_naturales WHERE relacion_id = ?', [id]);
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Vínculo no encontrado.' });
    return res.json({ ok: true, mensaje: 'Vínculo eliminado.' });
  } catch (err) {
    console.error('Error eliminarVinculo:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo eliminar el vínculo.' });
  }
}

module.exports = {
  renderActores, listarActores, crearActor, actualizarActor, eliminarActor,
  renderNaturales, listarNaturales, crearNatural, actualizarNatural, cambiarEstadoNatural, eliminarNatural,
  renderSucursales, listarSucursales, crearSucursal, actualizarSucursal, cambiarEstadoSucursal, eliminarSucursal,
  renderVinculos, listarVinculos, crearVinculo, actualizarVinculo, cambiarEstadoVinculo, eliminarVinculo,
};
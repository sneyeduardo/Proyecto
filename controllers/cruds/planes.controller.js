const { pool } = require('../../config/db');

const PLANES_NAV = Object.freeze([
  { slug: 'hub', label: '← Hub CRUDs', href: '/cruds' },
  { slug: 'planes', label: 'Planes de Afiliación', href: '/cruds/planes' },
  { slug: 'suscripciones', label: 'Suscripciones Clientes', href: '/cruds/suscripciones' },
  { slug: 'perfiles-clientes', label: 'Perfiles por Cliente', href: '/cruds/perfiles-clientes' },
]);

const buildNav = (activoSlug) =>
  PLANES_NAV.map((item) => ({ ...item, activo: item.slug === activoSlug }));

const toSlug = (val) => String(val || '').toLowerCase().trim().replace(/\s+/g, '_');

const toIsoDate = (val) => {
  if (!val) return '';
  if (val instanceof Date) return val.toISOString().slice(0, 10);
  const s = String(val).trim();
  return s.length >= 10 ? s.slice(0, 10) : s;
};

const toDateTimeLocal = (val) => {
  if (!val) return '';
  if (val instanceof Date) return val.toISOString().slice(0, 16);
  const s = String(val).trim().replace(' ', 'T');
  return s.length >= 16 ? s.slice(0, 16) : s;
};

const toSqlDateTime = (val) => {
  const s = String(val || '').trim();
  if (!s) return null;
  const norm = s.replace('T', ' ');
  return norm.length === 16 ? `${norm}:00` : norm.slice(0, 19);
};

async function queryActoresLegibles() {
  const [rows] = await pool.query(
    `SELECT ac.actor_id,
            ac.tipo_actor,
            COALESCE(
              cj.razon_social,
              CONCAT(cn.nombres, ' ', cn.apellidos),
              u.nombre_mostrar,
              CONCAT('Actor #', ac.actor_id)
            ) AS nombre_actor
     FROM actores_comerciales ac
     LEFT JOIN clientes_juridicos cj ON cj.actor_id = ac.actor_id
     LEFT JOIN clientes_naturales cn ON cn.actor_id = ac.actor_id
     LEFT JOIN usuarios u ON u.actor_id = ac.actor_id
     GROUP BY ac.actor_id, ac.tipo_actor, cj.razon_social, cn.nombres, cn.apellidos, u.nombre_mostrar
     ORDER BY ac.actor_id DESC`
  );
  return rows;
}

/* ============================================================================
   1. PLANES DE AFILIACIÓN (planes_afiliacion)
   ============================================================================ */
async function queryPlanes() {
  const [rows] = await pool.query(
    `SELECT p.*, r.codigo_rol, r.nombre AS rol_nombre
     FROM planes_afiliacion p
     INNER JOIN roles_perfiles r ON r.rol_id = p.rol_base_id
     ORDER BY p.plan_id ASC`
  );
  return rows.map((r) => ({
    ...r,
    fecha_desde_iso: toIsoDate(r.fecha_desde),
    fecha_hasta_iso: toIsoDate(r.fecha_hasta),
    estado_slug: toSlug(r.activo),
    es_activo: r.activo === 'ACTIVO',
  }));
}

async function renderPlanes(req, res) {
  try {
    const [planes, [roles]] = await Promise.all([
      queryPlanes(),
      pool.query(`SELECT rol_id, codigo_rol, nombre, ambito_aplicacion FROM roles_perfiles ORDER BY rol_id ASC`),
    ]);
    return res.render('cruds/planes', {
      title: 'Planes de Afiliación | ConstruGuía',
      navItems: buildNav('planes'),
      planes,
      roles,
    });
  } catch (err) {
    console.error('Error renderPlanes:', err);
    return res.status(500).send('Error cargando Planes de Afiliación.');
  }
}

async function listarPlanes(req, res) {
  try {
    const registros = await queryPlanes();
    return res.json({ ok: true, registros });
  } catch (err) {
    console.error('Error listarPlanes:', err);
    return res.status(500).json({ ok: false, error: 'Error consultando planes.' });
  }
}

function validarPlan(b) {
  const codigo_plan = String(b.codigo_plan || '').trim().toUpperCase();
  const nombre = String(b.nombre || '').trim();
  const tipo_cliente_destino = String(b.tipo_cliente_destino || '').toUpperCase();
  const rol_base_id = Number(b.rol_base_id);
  const precio_mensual = Math.max(0, Number(b.precio_mensual) || 0);
  const precio_anual = Math.max(0, Number(b.precio_anual) || 0);
  const max_publicaciones_mp = Math.max(0, parseInt(b.max_publicaciones_mp, 10) || 0);
  const fecha_desde = toIsoDate(b.fecha_desde);
  const fecha_hasta = toIsoDate(b.fecha_hasta) || null;
  const activo = String(b.activo || 'ACTIVO').toUpperCase();

  if (!codigo_plan || codigo_plan.length > 50) return { error: 'Código del plan obligatorio (máx. 50 caracteres).' };
  if (!nombre || nombre.length > 100) return { error: 'Nombre del plan obligatorio (máx. 100 caracteres).' };
  if (!['NATURAL', 'JURIDICO', 'AMBOS'].includes(tipo_cliente_destino)) return { error: 'Tipo de cliente destino inválido.' };
  if (!Number.isInteger(rol_base_id) || rol_base_id <= 0) return { error: 'Debes seleccionar un Rol Base.' };
  if (!fecha_desde) return { error: 'La fecha de vigencia "Desde" es obligatoria.' };
  if (fecha_hasta && fecha_hasta < fecha_desde) return { error: 'La fecha "Hasta" no puede ser menor que "Desde".' };
  if (!['ACTIVO', 'INACTIVO', 'EN REVISION', 'SUSPENDIDO'].includes(activo)) return { error: 'Estado de plan inválido.' };

  return {
    codigo_plan,
    nombre,
    tipo_cliente_destino,
    rol_base_id,
    precio_mensual,
    precio_anual,
    max_publicaciones_mp,
    permite_sala_interactiva: b.permite_sala_interactiva ? 1 : 0,
    destacado_busquedas: b.destacado_busquedas ? 1 : 0,
    fecha_desde,
    fecha_hasta,
    activo,
    opcion_logotipo: b.opcion_logotipo ? 1 : 0,
    opcion_banner: b.opcion_banner ? 1 : 0,
    opcion_geoloc: b.opcion_geoloc ? 1 : 0,
    opcion_hor_ate: b.opcion_hor_ate ? 1 : 0,
    opcion_gest_vin: b.opcion_gest_vin ? 1 : 0,
    opcion_notifica: b.opcion_notifica ? 1 : 0,
    opcion_catego: Math.max(1, parseInt(b.opcion_catego, 10) || 1),
    opcion_subcat: Math.max(1, parseInt(b.opcion_subcat, 10) || 1),
    opcion_tag: Math.max(1, parseInt(b.opcion_tag, 10) || 3),
    opcion_sedes: Math.max(1, parseInt(b.opcion_sedes, 10) || 1),
    opcion_redes: Math.max(0, parseInt(b.opcion_redes, 10) || 4),
    opcion_catal: Math.max(0, parseInt(b.opcion_catal, 10) || 0),
  };
}

async function crearPlan(req, res) {
  const d = validarPlan(req.body || {});
  if (d.error) return res.status(400).json({ ok: false, error: d.error });

  try {
    const [result] = await pool.query(
      `INSERT INTO planes_afiliacion (
        codigo_plan, nombre, tipo_cliente_destino, rol_base_id,
        precio_mensual, precio_anual, max_publicaciones_mp,
        permite_sala_interactiva, fecha_desde, fecha_hasta,
        destacado_busquedas, activo,
        opcion_logotipo, opcion_banner, opcion_geoloc, opcion_hor_ate,
        opcion_gest_vin, opcion_notifica, opcion_catego, opcion_subcat,
        opcion_tag, opcion_sedes, opcion_redes, opcion_catal
      ) VALUES (?,?,?,?, ?,?,?, ?,?,?, ?,?, ?,?,?,?, ?,?,?,?, ?,?,?,?)`,
      [
        d.codigo_plan, d.nombre, d.tipo_cliente_destino, d.rol_base_id,
        d.precio_mensual, d.precio_anual, d.max_publicaciones_mp,
        d.permite_sala_interactiva, d.fecha_desde, d.fecha_hasta,
        d.destacado_busquedas, d.activo,
        d.opcion_logotipo, d.opcion_banner, d.opcion_geoloc, d.opcion_hor_ate,
        d.opcion_gest_vin, d.opcion_notifica, d.opcion_catego, d.opcion_subcat,
        d.opcion_tag, d.opcion_sedes, d.opcion_redes, d.opcion_catal,
      ]
    );
    return res.status(201).json({ ok: true, id: result.insertId, mensaje: 'Plan de afiliación creado correctamente.' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ ok: false, error: 'Ya existe un plan con ese código (uk_plan_codigo).' });
    }
    console.error('Error crearPlan:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo crear el plan.' });
  }
}

async function actualizarPlan(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ ok: false, error: 'ID inválido.' });

  const d = validarPlan(req.body || {});
  if (d.error) return res.status(400).json({ ok: false, error: d.error });

  try {
    const [result] = await pool.query(
      `UPDATE planes_afiliacion
       SET codigo_plan = ?, nombre = ?, tipo_cliente_destino = ?, rol_base_id = ?,
           precio_mensual = ?, precio_anual = ?, max_publicaciones_mp = ?,
           permite_sala_interactiva = ?, fecha_desde = ?, fecha_hasta = ?,
           destacado_busquedas = ?, activo = ?,
           opcion_logotipo = ?, opcion_banner = ?, opcion_geoloc = ?, opcion_hor_ate = ?,
           opcion_gest_vin = ?, opcion_notifica = ?, opcion_catego = ?, opcion_subcat = ?,
           opcion_tag = ?, opcion_sedes = ?, opcion_redes = ?, opcion_catal = ?
       WHERE plan_id = ?`,
      [
        d.codigo_plan, d.nombre, d.tipo_cliente_destino, d.rol_base_id,
        d.precio_mensual, d.precio_anual, d.max_publicaciones_mp,
        d.permite_sala_interactiva, d.fecha_desde, d.fecha_hasta,
        d.destacado_busquedas, d.activo,
        d.opcion_logotipo, d.opcion_banner, d.opcion_geoloc, d.opcion_hor_ate,
        d.opcion_gest_vin, d.opcion_notifica, d.opcion_catego, d.opcion_subcat,
        d.opcion_tag, d.opcion_sedes, d.opcion_redes, d.opcion_catal,
        id,
      ]
    );
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Plan no encontrado.' });
    return res.json({ ok: true, mensaje: 'Plan de afiliación actualizado correctamente.' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ ok: false, error: 'Ya existe otro plan con ese código.' });
    }
    console.error('Error actualizarPlan:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo actualizar el plan.' });
  }
}

async function cambiarEstadoPlan(req, res) {
  const id = Number(req.params.id);
  const activo = String(req.body?.activo || '').toUpperCase();
  if (!Number.isInteger(id) || !['ACTIVO', 'INACTIVO', 'EN REVISION', 'SUSPENDIDO'].includes(activo)) {
    return res.status(400).json({ ok: false, error: 'Parámetros inválidos.' });
  }

  try {
    const [result] = await pool.query(`UPDATE planes_afiliacion SET activo = ? WHERE plan_id = ?`, [activo, id]);
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Plan no encontrado.' });
    return res.json({ ok: true, mensaje: `Plan marcado como ${activo}.` });
  } catch (err) {
    console.error('Error cambiarEstadoPlan:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo actualizar el estado.' });
  }
}

async function eliminarPlan(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ ok: false, error: 'ID inválido.' });

  try {
    const [result] = await pool.query('DELETE FROM planes_afiliacion WHERE plan_id = ?', [id]);
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Plan no encontrado.' });
    return res.json({ ok: true, mensaje: 'Plan eliminado.' });
  } catch (err) {
    if (err.code === 'ER_ROW_IS_REFERENCED_2') {
      return res.status(409).json({ ok: false, error: 'Tiene suscripciones asociadas. Cámbialo a INACTIVO en su lugar.' });
    }
    console.error('Error eliminarPlan:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo eliminar el plan.' });
  }
}

/* ============================================================================
   2. SUSCRIPCIONES DE CLIENTES (suscripciones_clientes)
   ============================================================================ */
async function querySuscripciones() {
  const [rows] = await pool.query(
    `SELECT sc.*,
            p.codigo_plan,
            p.nombre AS plan_nombre,
            ac.tipo_actor,
            COALESCE(
              cj.razon_social,
              CONCAT(cn.nombres, ' ', cn.apellidos),
              u.nombre_mostrar,
              CONCAT('Actor #', sc.actor_id)
            ) AS cliente_nombre
     FROM suscripciones_clientes sc
     INNER JOIN planes_afiliacion p ON p.plan_id = sc.plan_id
     INNER JOIN actores_comerciales ac ON ac.actor_id = sc.actor_id
     LEFT JOIN clientes_juridicos cj ON cj.actor_id = sc.actor_id
     LEFT JOIN clientes_naturales cn ON cn.actor_id = sc.actor_id
     LEFT JOIN usuarios u ON u.actor_id = sc.actor_id
     GROUP BY sc.suscripcion_id, p.codigo_plan, p.nombre, ac.tipo_actor, cj.razon_social, cn.nombres, cn.apellidos, u.nombre_mostrar
     ORDER BY sc.suscripcion_id DESC`
  );
  return rows.map((r) => ({
    ...r,
    fecha_inicio_local: toDateTimeLocal(r.fecha_inicio),
    fecha_fin_local: toDateTimeLocal(r.fecha_fin),
    ini_corta: toIsoDate(r.fecha_inicio),
    fin_corta: toIsoDate(r.fecha_fin) || 'Vitalicio',
    estado_slug: toSlug(r.estado_suscripcion),
  }));
}

async function renderSuscripciones(req, res) {
  try {
    const [suscripciones, actores, planes] = await Promise.all([
      querySuscripciones(),
      queryActoresLegibles(),
      queryPlanes(),
    ]);
    return res.render('cruds/suscripciones', {
      title: 'Suscripciones de Clientes | ConstruGuía',
      navItems: buildNav('suscripciones'),
      suscripciones,
      actores,
      planes,
    });
  } catch (err) {
    console.error('Error renderSuscripciones:', err);
    return res.status(500).send('Error cargando Suscripciones.');
  }
}

async function listarSuscripciones(req, res) {
  try {
    const registros = await querySuscripciones();
    return res.json({ ok: true, registros });
  } catch (err) {
    console.error('Error listarSuscripciones:', err);
    return res.status(500).json({ ok: false, error: 'Error consultando suscripciones.' });
  }
}

function validarSuscripcion(b) {
  const actor_id = Number(b.actor_id);
  const plan_id = Number(b.plan_id);
  const ciclo_facturacion = String(b.ciclo_facturacion || '').toUpperCase();
  const fecha_inicio = toSqlDateTime(b.fecha_inicio);
  const fecha_fin = toSqlDateTime(b.fecha_fin);
  const estado_suscripcion = String(b.estado_suscripcion || 'PENDIENTE_PAGO').toUpperCase();
  const renovacion_auto = b.renovacion_auto ? 1 : 0;

  if (!Number.isInteger(actor_id) || actor_id <= 0) return { error: 'Debes seleccionar un cliente / actor.' };
  if (!Number.isInteger(plan_id) || plan_id <= 0) return { error: 'Debes seleccionar un plan de afiliación.' };
  if (!['GRATUITO', 'MENSUAL', 'ANUAL'].includes(ciclo_facturacion)) return { error: 'Ciclo de facturación inválido.' };
  if (!fecha_inicio) return { error: 'La fecha de inicio es obligatoria.' };
  if (fecha_fin && fecha_fin < fecha_inicio) return { error: 'La fecha de fin no puede ser anterior al inicio.' };
  if (!['ACTIVA', 'PENDIENTE_PAGO', 'VENCIDA', 'CANCELADA'].includes(estado_suscripcion)) {
    return { error: 'Estado de suscripción inválido.' };
  }

  return { actor_id, plan_id, ciclo_facturacion, fecha_inicio, fecha_fin, estado_suscripcion, renovacion_auto };
}

async function crearSuscripcion(req, res) {
  const d = validarSuscripcion(req.body || {});
  if (d.error) return res.status(400).json({ ok: false, error: d.error });

  try {
    const [result] = await pool.query(
      `INSERT INTO suscripciones_clientes
        (actor_id, plan_id, ciclo_facturacion, fecha_inicio, fecha_fin, estado_suscripcion, renovacion_auto)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [d.actor_id, d.plan_id, d.ciclo_facturacion, d.fecha_inicio, d.fecha_fin, d.estado_suscripcion, d.renovacion_auto]
    );
    return res.status(201).json({ ok: true, id: result.insertId, mensaje: 'Suscripción registrada correctamente.' });
  } catch (err) {
    if (err.code === 'ER_NO_REFERENCED_ROW_2') {
      return res.status(400).json({ ok: false, error: 'El actor o plan seleccionado no existe.' });
    }
    console.error('Error crearSuscripcion:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo registrar la suscripción.' });
  }
}

async function actualizarSuscripcion(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ ok: false, error: 'ID inválido.' });

  const d = validarSuscripcion(req.body || {});
  if (d.error) return res.status(400).json({ ok: false, error: d.error });

  try {
    const [result] = await pool.query(
      `UPDATE suscripciones_clientes
       SET actor_id = ?, plan_id = ?, ciclo_facturacion = ?, fecha_inicio = ?,
           fecha_fin = ?, estado_suscripcion = ?, renovacion_auto = ?
       WHERE suscripcion_id = ?`,
      [d.actor_id, d.plan_id, d.ciclo_facturacion, d.fecha_inicio, d.fecha_fin, d.estado_suscripcion, d.renovacion_auto, id]
    );
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Suscripción no encontrada.' });
    return res.json({ ok: true, mensaje: 'Suscripción actualizada correctamente.' });
  } catch (err) {
    console.error('Error actualizarSuscripcion:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo actualizar la suscripción.' });
  }
}

async function cambiarEstadoSuscripcion(req, res) {
  const id = Number(req.params.id);
  const estado = String(req.body?.estado_suscripcion || '').toUpperCase();
  if (!Number.isInteger(id) || !['ACTIVA', 'PENDIENTE_PAGO', 'VENCIDA', 'CANCELADA'].includes(estado)) {
    return res.status(400).json({ ok: false, error: 'Parámetros inválidos.' });
  }

  try {
    const [result] = await pool.query(
      `UPDATE suscripciones_clientes SET estado_suscripcion = ? WHERE suscripcion_id = ?`,
      [estado, id]
    );
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Suscripción no encontrada.' });
    return res.json({ ok: true, mensaje: `Suscripción actualizada a ${estado}.` });
  } catch (err) {
    console.error('Error cambiarEstadoSuscripcion:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo cambiar el estado.' });
  }
}

async function eliminarSuscripcion(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ ok: false, error: 'ID inválido.' });

  try {
    const [result] = await pool.query('DELETE FROM suscripciones_clientes WHERE suscripcion_id = ?', [id]);
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Suscripción no encontrada.' });
    return res.json({ ok: true, mensaje: 'Suscripción eliminada.' });
  } catch (err) {
    console.error('Error eliminarSuscripcion:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo eliminar la suscripción.' });
  }
}

/* ============================================================================
   3. PERFILES POR CLIENTE (clientes_perfiles)
   ============================================================================ */
async function queryPerfilesClientes() {
  const [rows] = await pool.query(
    `SELECT cp.*,
            r.codigo_rol,
            r.nombre AS rol_nombre,
            p.nombre AS plan_nombre,
            COALESCE(
              cj.razon_social,
              CONCAT(cn.nombres, ' ', cn.apellidos),
              u.nombre_mostrar,
              CONCAT('Actor #', cp.actor_id)
            ) AS cliente_nombre
     FROM clientes_perfiles cp
     INNER JOIN roles_perfiles r ON r.rol_id = cp.rol_id
     LEFT JOIN suscripciones_clientes sc ON sc.suscripcion_id = cp.suscripcion_id
     LEFT JOIN planes_afiliacion p ON p.plan_id = sc.plan_id
     LEFT JOIN clientes_juridicos cj ON cj.actor_id = cp.actor_id
     LEFT JOIN clientes_naturales cn ON cn.actor_id = cp.actor_id
     LEFT JOIN usuarios u ON u.actor_id = cp.actor_id
     GROUP BY cp.cliente_perfil_id, r.codigo_rol, r.nombre, p.nombre, cj.razon_social, cn.nombres, cn.apellidos, u.nombre_mostrar
     ORDER BY cp.cliente_perfil_id DESC`
  );
  return rows.map((r) => ({
    ...r,
    es_activo: Boolean(r.activo),
    suscripcion_texto: r.suscripcion_id
      ? `Suscripción #${r.suscripcion_id}${r.plan_nombre ? ` (${r.plan_nombre})` : ''}`
      : 'Manual (sin suscripción)',
  }));
}

async function renderPerfilesClientes(req, res) {
  try {
    const [perfiles, actores, [roles], suscripciones] = await Promise.all([
      queryPerfilesClientes(),
      queryActoresLegibles(),
      pool.query(`SELECT rol_id, codigo_rol, nombre, ambito_aplicacion FROM roles_perfiles ORDER BY rol_id ASC`),
      querySuscripciones(),
    ]);
    return res.render('cruds/perfiles-clientes', {
      title: 'Perfiles por Cliente | ConstruGuía',
      navItems: buildNav('perfiles-clientes'),
      perfiles,
      actores,
      roles,
      suscripciones,
    });
  } catch (err) {
    console.error('Error renderPerfilesClientes:', err);
    return res.status(500).send('Error cargando Perfiles por Cliente.');
  }
}

async function listarPerfilesClientes(req, res) {
  try {
    const registros = await queryPerfilesClientes();
    return res.json({ ok: true, registros });
  } catch (err) {
    console.error('Error listarPerfilesClientes:', err);
    return res.status(500).json({ ok: false, error: 'Error consultando perfiles de clientes.' });
  }
}

function validarPerfilCliente(b) {
  const actor_id = Number(b.actor_id);
  const rol_id = Number(b.rol_id);
  const origen_asignacion = ['PLAN_SUSCRIPCION', 'ASIGNACION_MANUAL'].includes(b.origen_asignacion)
    ? b.origen_asignacion
    : 'PLAN_SUSCRIPCION';
  const suscripcion_id =
    origen_asignacion === 'PLAN_SUSCRIPCION' && Number(b.suscripcion_id) > 0
      ? Number(b.suscripcion_id)
      : null;
  const activo = b.activo ? 1 : 0;

  if (!Number.isInteger(actor_id) || actor_id <= 0) return { error: 'Debes seleccionar un cliente / actor.' };
  if (!Number.isInteger(rol_id) || rol_id <= 0) return { error: 'Debes seleccionar un rol / perfil.' };

  return { actor_id, rol_id, origen_asignacion, suscripcion_id, activo };
}

async function crearPerfilCliente(req, res) {
  const d = validarPerfilCliente(req.body || {});
  if (d.error) return res.status(400).json({ ok: false, error: d.error });

  try {
    const [result] = await pool.query(
      `INSERT INTO clientes_perfiles (actor_id, rol_id, origen_asignacion, suscripcion_id, activo)
       VALUES (?, ?, ?, ?, ?)`,
      [d.actor_id, d.rol_id, d.origen_asignacion, d.suscripcion_id, d.activo]
    );
    return res.status(201).json({ ok: true, id: result.insertId, mensaje: 'Perfil asignado al cliente correctamente.' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ ok: false, error: 'Ese cliente ya tiene asignado ese mismo rol (uk_cp_actor_rol).' });
    }
    console.error('Error crearPerfilCliente:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo asignar el perfil.' });
  }
}

async function actualizarPerfilCliente(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ ok: false, error: 'ID inválido.' });

  const d = validarPerfilCliente(req.body || {});
  if (d.error) return res.status(400).json({ ok: false, error: d.error });

  try {
    const [result] = await pool.query(
      `UPDATE clientes_perfiles
       SET actor_id = ?, rol_id = ?, origen_asignacion = ?, suscripcion_id = ?, activo = ?
       WHERE cliente_perfil_id = ?`,
      [d.actor_id, d.rol_id, d.origen_asignacion, d.suscripcion_id, d.activo, id]
    );
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Perfil de cliente no encontrado.' });
    return res.json({ ok: true, mensaje: 'Perfil de cliente actualizado correctamente.' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ ok: false, error: 'Ya existe otro registro con ese mismo cliente y rol.' });
    }
    console.error('Error actualizarPerfilCliente:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo actualizar el perfil.' });
  }
}

async function cambiarEstadoPerfilCliente(req, res) {
  const id = Number(req.params.id);
  const activo = req.body?.activo ? 1 : 0;
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ ok: false, error: 'ID inválido.' });

  try {
    const [result] = await pool.query(
      `UPDATE clientes_perfiles SET activo = ? WHERE cliente_perfil_id = ?`,
      [activo, id]
    );
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Registro no encontrado.' });
    return res.json({ ok: true, mensaje: `Perfil ${activo ? 'activado' : 'inactivado'} correctamente.` });
  } catch (err) {
    console.error('Error cambiarEstadoPerfilCliente:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo cambiar el estado.' });
  }
}

async function eliminarPerfilCliente(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ ok: false, error: 'ID inválido.' });

  try {
    const [result] = await pool.query('DELETE FROM clientes_perfiles WHERE cliente_perfil_id = ?', [id]);
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Registro no encontrado.' });
    return res.json({ ok: true, mensaje: 'Perfil de cliente eliminado.' });
  } catch (err) {
    console.error('Error eliminarPerfilCliente:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo eliminar el perfil.' });
  }
}

module.exports = {
  renderPlanes, listarPlanes, crearPlan, actualizarPlan, cambiarEstadoPlan, eliminarPlan,
  renderSuscripciones, listarSuscripciones, crearSuscripcion, actualizarSuscripcion, cambiarEstadoSuscripcion, eliminarSuscripcion,
  renderPerfilesClientes, listarPerfilesClientes, crearPerfilCliente, actualizarPerfilCliente, cambiarEstadoPerfilCliente, eliminarPerfilCliente,
};
const crypto = require('crypto');
const { pool } = require('../../config/db');

let bcrypt;
try {
  bcrypt = require('bcryptjs');
} catch {
  bcrypt = require('bcrypt');
}

const SEGURIDAD_NAV = Object.freeze([
  { slug: 'hub', label: '← Hub CRUDs', href: '/cruds' },
  { slug: 'usuarios', label: 'Usuarios App', href: '/cruds/usuarios' },
  { slug: 'modulos-sistema', label: 'Módulos del Sistema', href: '/cruds/modulos-sistema' },
  { slug: 'roles', label: 'Roles y Perfiles', href: '/cruds/roles' },
  { slug: 'permisos', label: 'Permisos', href: '/cruds/permisos' },
  { slug: 'roles-permisos', label: 'Matriz Roles-Permisos', href: '/cruds/roles-permisos' },
  { slug: 'roles-usuario', label: 'Roles por Usuario', href: '/cruds/roles-usuario' },
]);

const buildNav = (activoSlug) =>
  SEGURIDAD_NAV.map((item) => ({ ...item, activo: item.slug === activoSlug }));

const toSlug = (val) => String(val || '').toLowerCase().trim().replace(/\s+/g, '_');

const ESTADOS_ESTANDAR = ['ACTIVO', 'INACTIVO', 'EN REVISION', 'SUSPENDIDO'];

/* ============================================================================
   1. USUARIOS (usuarios)
   ============================================================================ */
async function queryUsuarios() {
  const [rows] = await pool.query(
    `SELECT usuario_id, actor_id, tipo_documento, numero_documento, tipo_usuario,
            email, nombre_mostrar, email_verificado, requiere_mfa_otp, estado_cuenta,
            intentos_fallidos, ultimo_acceso_en, creado_en
     FROM usuarios
     ORDER BY usuario_id DESC`
  );
  return rows.map((r) => ({
    ...r,
    email_verificado_bool: Boolean(r.email_verificado),
    mfa_bool: Boolean(r.requiere_mfa_otp),
    estado_slug: toSlug(r.estado_cuenta),
    es_bloqueado: r.estado_cuenta === 'BLOQUEADO',
    es_activo: r.estado_cuenta === 'ACTIVO',
  }));
}

async function renderUsuarios(req, res) {
  try {
    const [usuarios, [tiposDoc], [actores]] = await Promise.all([
      queryUsuarios(),
      pool.query(`SELECT codigo, nombre FROM tipo_documento WHERE status = 'ACTIVO' ORDER BY codigo`),
      pool.query(`SELECT actor_id, tipo_actor, estado_comercial FROM actores_comerciales ORDER BY actor_id DESC`),
    ]);
    return res.render('cruds/usuarios', {
      title: 'Usuarios de la Aplicación | ConstruGuía',
      navItems: buildNav('usuarios'),
      usuarios,
      tiposDoc,
      actores,
    });
  } catch (err) {
    console.error('Error renderUsuarios:', err);
    return res.status(500).send('Error cargando Usuarios.');
  }
}

async function listarUsuarios(req, res) {
  try {
    const registros = await queryUsuarios();
    return res.json({ ok: true, registros });
  } catch (err) {
    console.error('Error listarUsuarios:', err);
    return res.status(500).json({ ok: false, error: 'Error consultando usuarios.' });
  }
}

function validarUsuario(b, esCreacion = true) {
  const tipo_documento = String(b.tipo_documento || '').trim().toUpperCase();
  const numero_documento = String(b.numero_documento || '').trim();
  const tipo_usuario = String(b.tipo_usuario || '').toUpperCase();
  const email = String(b.email || '').trim().toLowerCase();
  const nombre_mostrar = String(b.nombre_mostrar || '').trim();
  const password = String(b.password || '').trim();
  const estado_cuenta = String(b.estado_cuenta || 'ACTIVO').toUpperCase();

  const tiposValidos = ['CLIENTE_NATURAL', 'CLIENTE_JURIDICO', 'ADMINISTRADOR', 'OPERADOR', 'ADM_REPORTES'];
  const estadosValidos = ['ACTIVO', 'PENDIENTE_ACTIVACION', 'BLOQUEADO', 'INACTIVO'];

  if (!tipo_documento || !numero_documento) return { error: 'Tipo y número de documento son obligatorios.' };
  if (!tiposValidos.includes(tipo_usuario)) return { error: 'Tipo de usuario inválido.' };
  if (!email || !email.includes('@')) return { error: 'Ingresa un correo electrónico válido.' };
  if (!nombre_mostrar || nombre_mostrar.length > 150) return { error: 'El nombre a mostrar es obligatorio (máx. 150 caracteres).' };
  if (esCreacion && password.length < 6) return { error: 'La contraseña debe tener al menos 6 caracteres.' };
  if (!esCreacion && password && password.length < 6) return { error: 'Si cambias la contraseña, debe tener al menos 6 caracteres.' };
  if (!estadosValidos.includes(estado_cuenta)) return { error: 'Estado de cuenta inválido.' };

  return {
    actor_id: Number(b.actor_id) > 0 ? Number(b.actor_id) : null,
    tipo_documento,
    numero_documento: numero_documento.slice(0, 30),
    tipo_usuario,
    email: email.slice(0, 254),
    nombre_mostrar,
    password: password || null,
    email_verificado: b.email_verificado ? 1 : 0,
    requiere_mfa_otp: b.requiere_mfa_otp ? 1 : 0,
    estado_cuenta,
  };
}

async function crearUsuario(req, res) {
  const d = validarUsuario(req.body || {}, true);
  if (d.error) return res.status(400).json({ ok: false, error: d.error });

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    let actorId = d.actor_id;
    if (!actorId) {
      const tipoActor =
        d.tipo_usuario === 'CLIENTE_NATURAL'
          ? 'NATURAL'
          : d.tipo_usuario === 'CLIENTE_JURIDICO'
          ? 'JURIDICO'
          : 'USUARIO_APP';
      const [actorRes] = await conn.query(
        `INSERT INTO actores_comerciales (tipo_actor, codigo_publico, estado_comercial)
         VALUES (?, ?, 'ACTIVO')`,
        [tipoActor, crypto.randomUUID()]
      );
      actorId = actorRes.insertId;
    }

    const passwordHash = await bcrypt.hash(d.password, 10);

    const [result] = await conn.query(
      `INSERT INTO usuarios (
        actor_id, tipo_documento, numero_documento, tipo_usuario,
        email, password_hash, nombre_mostrar,
        email_verificado, requiere_mfa_otp, estado_cuenta
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        actorId, d.tipo_documento, d.numero_documento, d.tipo_usuario,
        d.email, passwordHash, d.nombre_mostrar,
        d.email_verificado, d.requiere_mfa_otp, d.estado_cuenta,
      ]
    );

    await conn.commit();
    return res.status(201).json({ ok: true, id: result.insertId, mensaje: 'Usuario registrado correctamente.' });
  } catch (err) {
    await conn.rollback();
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ ok: false, error: 'Ya existe un usuario con ese correo o con ese documento y tipo.' });
    }
    if (err.code === 'ER_NO_REFERENCED_ROW_2') {
      return res.status(400).json({ ok: false, error: 'El actor o tipo de documento seleccionado no existe.' });
    }
    console.error('Error crearUsuario:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo registrar el usuario.' });
  } finally {
    conn.release();
  }
}

async function actualizarUsuario(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ ok: false, error: 'ID inválido.' });

  const d = validarUsuario(req.body || {}, false);
  if (d.error) return res.status(400).json({ ok: false, error: d.error });

  try {
    const sets = [
      'tipo_documento = ?',
      'numero_documento = ?',
      'tipo_usuario = ?',
      'email = ?',
      'nombre_mostrar = ?',
      'email_verificado = ?',
      'requiere_mfa_otp = ?',
      'estado_cuenta = ?',
    ];
    const vals = [
      d.tipo_documento,
      d.numero_documento,
      d.tipo_usuario,
      d.email,
      d.nombre_mostrar,
      d.email_verificado,
      d.requiere_mfa_otp,
      d.estado_cuenta,
    ];

    if (d.actor_id) {
      sets.push('actor_id = ?');
      vals.push(d.actor_id);
    }
    if (d.password) {
      const hash = await bcrypt.hash(d.password, 10);
      sets.push('password_hash = ?');
      vals.push(hash);
    }
    if (d.estado_cuenta === 'ACTIVO') {
      sets.push('intentos_fallidos = 0', 'bloqueado_hasta = NULL');
    }

    vals.push(id);
    const [result] = await pool.query(`UPDATE usuarios SET ${sets.join(', ')} WHERE usuario_id = ?`, vals);
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Usuario no encontrado.' });
    return res.json({ ok: true, mensaje: 'Usuario actualizado correctamente.' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ ok: false, error: 'Ese correo o documento ya pertenece a otro usuario.' });
    }
    console.error('Error actualizarUsuario:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo actualizar el usuario.' });
  }
}

async function cambiarEstadoUsuario(req, res) {
  const id = Number(req.params.id);
  const estado = String(req.body?.estado_cuenta || '').toUpperCase();
  if (!Number.isInteger(id) || !['ACTIVO', 'PENDIENTE_ACTIVACION', 'BLOQUEADO', 'INACTIVO'].includes(estado)) {
    return res.status(400).json({ ok: false, error: 'Parámetros inválidos.' });
  }

  try {
    const extra = estado === 'ACTIVO' ? ', intentos_fallidos = 0, bloqueado_hasta = NULL' : '';
    const [result] = await pool.query(
      `UPDATE usuarios SET estado_cuenta = ? ${extra} WHERE usuario_id = ?`,
      [estado, id]
    );
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Usuario no encontrado.' });
    return res.json({ ok: true, mensaje: `Cuenta actualizada a ${estado}.` });
  } catch (err) {
    console.error('Error cambiarEstadoUsuario:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo actualizar el estado.' });
  }
}

async function eliminarUsuario(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ ok: false, error: 'ID inválido.' });

  try {
    const [result] = await pool.query('DELETE FROM usuarios WHERE usuario_id = ?', [id]);
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Usuario no encontrado.' });
    return res.json({ ok: true, mensaje: 'Usuario eliminado.' });
  } catch (err) {
    if (err.code === 'ER_ROW_IS_REFERENCED_2') {
      return res.status(409).json({ ok: false, error: 'Tiene firmas o registros de auditoría asociados. Cambia su estado a INACTIVO o BLOQUEADO.' });
    }
    console.error('Error eliminarUsuario:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo eliminar el usuario.' });
  }
}

/* ============================================================================
   2. MÓDULOS DEL SISTEMA (modulos_sistema)
   ============================================================================ */
async function queryModulos() {
  const [rows] = await pool.query(`SELECT * FROM modulos_sistema ORDER BY modulo_id ASC`);
  return rows.map((r) => ({ ...r, estado_slug: toSlug(r.activo), es_activo: r.activo === 'ACTIVO' }));
}

async function renderModulos(req, res) {
  try {
    const modulos = await queryModulos();
    return res.render('cruds/modulos-sistema', {
      title: 'Módulos del Sistema | ConstruGuía',
      navItems: buildNav('modulos-sistema'),
      modulos,
    });
  } catch (err) {
    console.error('Error renderModulos:', err);
    return res.status(500).send('Error cargando Módulos del Sistema.');
  }
}

async function listarModulos(req, res) {
  try {
    return res.json({ ok: true, registros: await queryModulos() });
  } catch (err) {
    console.error('Error listarModulos:', err);
    return res.status(500).json({ ok: false, error: 'Error consultando módulos.' });
  }
}

async function crearModulo(req, res) {
  const b = req.body || {};
  const codigo = String(b.codigo_modulo || '').trim().toUpperCase();
  const nombre = String(b.nombre || '').trim();
  const descripcion = String(b.descripcion || '').trim() || null;
  const activo = String(b.activo || 'ACTIVO').toUpperCase();

  if (!codigo || codigo.length > 50) return res.status(400).json({ ok: false, error: 'Código obligatorio (máx. 50 caracteres).' });
  if (!nombre || nombre.length > 100) return res.status(400).json({ ok: false, error: 'Nombre obligatorio (máx. 100 caracteres).' });
  if (!ESTADOS_ESTANDAR.includes(activo)) return res.status(400).json({ ok: false, error: 'Estado inválido.' });

  try {
    const [result] = await pool.query(
      `INSERT INTO modulos_sistema (codigo_modulo, nombre, descripcion, activo) VALUES (?, ?, ?, ?)`,
      [codigo, nombre, descripcion ? descripcion.slice(0, 255) : null, activo]
    );
    return res.status(201).json({ ok: true, id: result.insertId, mensaje: 'Módulo creado correctamente.' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ ok: false, error: 'Ya existe un módulo con ese código.' });
    console.error('Error crearModulo:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo crear el módulo.' });
  }
}

async function actualizarModulo(req, res) {
  const id = Number(req.params.id);
  const b = req.body || {};
  const codigo = String(b.codigo_modulo || '').trim().toUpperCase();
  const nombre = String(b.nombre || '').trim();
  const descripcion = String(b.descripcion || '').trim() || null;
  const activo = String(b.activo || 'ACTIVO').toUpperCase();

  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ ok: false, error: 'ID inválido.' });
  if (!codigo || !nombre || !ESTADOS_ESTANDAR.includes(activo)) {
    return res.status(400).json({ ok: false, error: 'Completa los campos obligatorios.' });
  }

  try {
    const [result] = await pool.query(
      `UPDATE modulos_sistema SET codigo_modulo = ?, nombre = ?, descripcion = ?, activo = ? WHERE modulo_id = ?`,
      [codigo.slice(0, 50), nombre.slice(0, 100), descripcion ? descripcion.slice(0, 255) : null, activo, id]
    );
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Módulo no encontrado.' });
    return res.json({ ok: true, mensaje: 'Módulo actualizado correctamente.' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ ok: false, error: 'Ya existe otro módulo con ese código.' });
    console.error('Error actualizarModulo:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo actualizar el módulo.' });
  }
}

async function cambiarEstadoModulo(req, res) {
  const id = Number(req.params.id);
  const activo = String(req.body?.activo || '').toUpperCase();
  if (!Number.isInteger(id) || !ESTADOS_ESTANDAR.includes(activo)) {
    return res.status(400).json({ ok: false, error: 'Parámetros inválidos.' });
  }
  try {
    const [result] = await pool.query(`UPDATE modulos_sistema SET activo = ? WHERE modulo_id = ?`, [activo, id]);
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Módulo no encontrado.' });
    return res.json({ ok: true, mensaje: `Módulo marcado como ${activo}.` });
  } catch (err) {
    console.error('Error cambiarEstadoModulo:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo actualizar el estado.' });
  }
}

async function eliminarModulo(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ ok: false, error: 'ID inválido.' });
  try {
    const [result] = await pool.query('DELETE FROM modulos_sistema WHERE modulo_id = ?', [id]);
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Módulo no encontrado.' });
    return res.json({ ok: true, mensaje: 'Módulo eliminado.' });
  } catch (err) {
    if (err.code === 'ER_ROW_IS_REFERENCED_2') {
      return res.status(409).json({ ok: false, error: 'Tiene permisos asociados. Inactívalo en su lugar.' });
    }
    console.error('Error eliminarModulo:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo eliminar el módulo.' });
  }
}

/* ============================================================================
   3. ROLES Y PERFILES (roles_perfiles)
   ============================================================================ */
async function queryRoles() {
  const [rows] = await pool.query(`SELECT * FROM roles_perfiles ORDER BY rol_id ASC`);
  return rows.map((r) => ({
    ...r,
    es_sistema_bool: Boolean(r.es_rol_sistema),
    estado_slug: toSlug(r.activo),
    es_activo: r.activo === 'ACTIVO',
  }));
}

async function renderRoles(req, res) {
  try {
    const roles = await queryRoles();
    return res.render('cruds/roles', {
      title: 'Roles y Perfiles | ConstruGuía',
      navItems: buildNav('roles'),
      roles,
    });
  } catch (err) {
    console.error('Error renderRoles:', err);
    return res.status(500).send('Error cargando Roles y Perfiles.');
  }
}

async function listarRoles(req, res) {
  try {
    return res.json({ ok: true, registros: await queryRoles() });
  } catch (err) {
    console.error('Error listarRoles:', err);
    return res.status(500).json({ ok: false, error: 'Error consultando roles.' });
  }
}

async function crearRol(req, res) {
  const b = req.body || {};
  const codigo = String(b.codigo_rol || '').trim().toUpperCase();
  const nombre = String(b.nombre || '').trim();
  const ambito = String(b.ambito_aplicacion || '').toUpperCase();
  const esSistema = b.es_rol_sistema ? 1 : 0;
  const descripcion = String(b.descripcion || '').trim() || null;
  const activo = String(b.activo || 'ACTIVO').toUpperCase();

  if (!codigo || codigo.length > 50) return res.status(400).json({ ok: false, error: 'Código de rol obligatorio (máx. 50 caracteres).' });
  if (!nombre || nombre.length > 100) return res.status(400).json({ ok: false, error: 'Nombre obligatorio (máx. 100 caracteres).' });
  if (!['NO_AUTENTICADO', 'CLIENTE_NATURAL', 'CLIENTE_JURIDICO', 'USUARIO_APP'].includes(ambito)) {
    return res.status(400).json({ ok: false, error: 'Ámbito de aplicación inválido.' });
  }
  if (!ESTADOS_ESTANDAR.includes(activo)) return res.status(400).json({ ok: false, error: 'Estado inválido.' });

  try {
    const [result] = await pool.query(
      `INSERT INTO roles_perfiles (codigo_rol, nombre, ambito_aplicacion, es_rol_sistema, descripcion, activo)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [codigo, nombre, ambito, esSistema, descripcion ? descripcion.slice(0, 255) : null, activo]
    );
    return res.status(201).json({ ok: true, id: result.insertId, mensaje: 'Rol creado correctamente.' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ ok: false, error: 'Ya existe un rol con ese código.' });
    console.error('Error crearRol:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo crear el rol.' });
  }
}

async function actualizarRol(req, res) {
  const id = Number(req.params.id);
  const b = req.body || {};
  const codigo = String(b.codigo_rol || '').trim().toUpperCase();
  const nombre = String(b.nombre || '').trim();
  const ambito = String(b.ambito_aplicacion || '').toUpperCase();
  const esSistema = b.es_rol_sistema ? 1 : 0;
  const descripcion = String(b.descripcion || '').trim() || null;
  const activo = String(b.activo || 'ACTIVO').toUpperCase();

  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ ok: false, error: 'ID inválido.' });
  if (!codigo || !nombre || !['NO_AUTENTICADO', 'CLIENTE_NATURAL', 'CLIENTE_JURIDICO', 'USUARIO_APP'].includes(ambito) || !ESTADOS_ESTANDAR.includes(activo)) {
    return res.status(400).json({ ok: false, error: 'Verifica los campos obligatorios del rol.' });
  }

  try {
    const [result] = await pool.query(
      `UPDATE roles_perfiles
       SET codigo_rol = ?, nombre = ?, ambito_aplicacion = ?, es_rol_sistema = ?, descripcion = ?, activo = ?
       WHERE rol_id = ?`,
      [codigo.slice(0, 50), nombre.slice(0, 100), ambito, esSistema, descripcion ? descripcion.slice(0, 255) : null, activo, id]
    );
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Rol no encontrado.' });
    return res.json({ ok: true, mensaje: 'Rol actualizado correctamente.' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ ok: false, error: 'Ya existe otro rol con ese código.' });
    console.error('Error actualizarRol:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo actualizar el rol.' });
  }
}

async function cambiarEstadoRol(req, res) {
  const id = Number(req.params.id);
  const activo = String(req.body?.activo || '').toUpperCase();
  if (!Number.isInteger(id) || !ESTADOS_ESTANDAR.includes(activo)) {
    return res.status(400).json({ ok: false, error: 'Parámetros inválidos.' });
  }
  try {
    const [result] = await pool.query(`UPDATE roles_perfiles SET activo = ? WHERE rol_id = ?`, [activo, id]);
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Rol no encontrado.' });
    return res.json({ ok: true, mensaje: `Rol marcado como ${activo}.` });
  } catch (err) {
    console.error('Error cambiarEstadoRol:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo cambiar el estado.' });
  }
}

async function eliminarRol(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ ok: false, error: 'ID inválido.' });

  try {
    const [[rol]] = await pool.query('SELECT es_rol_sistema FROM roles_perfiles WHERE rol_id = ?', [id]);
    if (!rol) return res.status(404).json({ ok: false, error: 'Rol no encontrado.' });
    if (rol.es_rol_sistema) {
      return res.status(403).json({ ok: false, error: 'Los roles del sistema no pueden eliminarse.' });
    }
    await pool.query('DELETE FROM roles_perfiles WHERE rol_id = ?', [id]);
    return res.json({ ok: true, mensaje: 'Rol eliminado.' });
  } catch (err) {
    if (err.code === 'ER_ROW_IS_REFERENCED_2') {
      return res.status(409).json({ ok: false, error: 'El rol está asignado a planes o usuarios. Inactívalo en su lugar.' });
    }
    console.error('Error eliminarRol:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo eliminar el rol.' });
  }
}

/* ============================================================================
   4. PERMISOS DEL SISTEMA (permisos)
   ============================================================================ */
async function queryPermisos() {
  const [rows] = await pool.query(
    `SELECT p.*, m.codigo_modulo, m.nombre AS modulo_nombre
     FROM permisos p
     INNER JOIN modulos_sistema m ON m.modulo_id = p.modulo_id
     ORDER BY p.permiso_id ASC`
  );
  return rows.map((r) => ({ ...r, estado_slug: toSlug(r.activo), es_activo: r.activo === 'ACTIVO' }));
}

async function renderPermisos(req, res) {
  try {
    const [permisos, modulos] = await Promise.all([queryPermisos(), queryModulos()]);
    return res.render('cruds/permisos', {
      title: 'Permisos del Sistema | ConstruGuía',
      navItems: buildNav('permisos'),
      permisos,
      modulos,
    });
  } catch (err) {
    console.error('Error renderPermisos:', err);
    return res.status(500).send('Error cargando Permisos.');
  }
}

async function listarPermisos(req, res) {
  try {
    return res.json({ ok: true, registros: await queryPermisos() });
  } catch (err) {
    console.error('Error listarPermisos:', err);
    return res.status(500).json({ ok: false, error: 'Error consultando permisos.' });
  }
}

async function crearPermiso(req, res) {
  const b = req.body || {};
  const modulo_id = Number(b.modulo_id);
  const codigo = String(b.codigo_permiso || '').trim().toUpperCase();
  const nombre = String(b.nombre || '').trim();
  const descripcion = String(b.descripcion || '').trim() || null;
  const activo = String(b.activo || 'ACTIVO').toUpperCase();

  if (!Number.isInteger(modulo_id) || modulo_id <= 0) return res.status(400).json({ ok: false, error: 'Debes seleccionar un módulo.' });
  if (!codigo || codigo.length > 80) return res.status(400).json({ ok: false, error: 'Código del permiso obligatorio (máx. 80 caracteres).' });
  if (!nombre || nombre.length > 120) return res.status(400).json({ ok: false, error: 'Nombre del permiso obligatorio (máx. 120 caracteres).' });
  if (!ESTADOS_ESTANDAR.includes(activo)) return res.status(400).json({ ok: false, error: 'Estado inválido.' });

  try {
    const [result] = await pool.query(
      `INSERT INTO permisos (modulo_id, codigo_permiso, nombre, descripcion, activo) VALUES (?, ?, ?, ?, ?)`,
      [modulo_id, codigo, nombre, descripcion ? descripcion.slice(0, 255) : null, activo]
    );
    return res.status(201).json({ ok: true, id: result.insertId, mensaje: 'Permiso creado correctamente.' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ ok: false, error: 'Ya existe un permiso con ese código.' });
    console.error('Error crearPermiso:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo crear el permiso.' });
  }
}

async function actualizarPermiso(req, res) {
  const id = Number(req.params.id);
  const b = req.body || {};
  const modulo_id = Number(b.modulo_id);
  const codigo = String(b.codigo_permiso || '').trim().toUpperCase();
  const nombre = String(b.nombre || '').trim();
  const descripcion = String(b.descripcion || '').trim() || null;
  const activo = String(b.activo || 'ACTIVO').toUpperCase();

  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ ok: false, error: 'ID inválido.' });
  if (!Number.isInteger(modulo_id) || !codigo || !nombre || !ESTADOS_ESTANDAR.includes(activo)) {
    return res.status(400).json({ ok: false, error: 'Completa todos los campos obligatorios.' });
  }

  try {
    const [result] = await pool.query(
      `UPDATE permisos SET modulo_id = ?, codigo_permiso = ?, nombre = ?, descripcion = ?, activo = ? WHERE permiso_id = ?`,
      [modulo_id, codigo.slice(0, 80), nombre.slice(0, 120), descripcion ? descripcion.slice(0, 255) : null, activo, id]
    );
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Permiso no encontrado.' });
    return res.json({ ok: true, mensaje: 'Permiso actualizado correctamente.' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ ok: false, error: 'Ya existe otro permiso con ese código.' });
    console.error('Error actualizarPermiso:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo actualizar el permiso.' });
  }
}

async function cambiarEstadoPermiso(req, res) {
  const id = Number(req.params.id);
  const activo = String(req.body?.activo || '').toUpperCase();
  if (!Number.isInteger(id) || !ESTADOS_ESTANDAR.includes(activo)) {
    return res.status(400).json({ ok: false, error: 'Parámetros inválidos.' });
  }
  try {
    const [result] = await pool.query(`UPDATE permisos SET activo = ? WHERE permiso_id = ?`, [activo, id]);
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Permiso no encontrado.' });
    return res.json({ ok: true, mensaje: `Permiso marcado como ${activo}.` });
  } catch (err) {
    console.error('Error cambiarEstadoPermiso:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo cambiar el estado.' });
  }
}

async function eliminarPermiso(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ ok: false, error: 'ID inválido.' });
  try {
    const [result] = await pool.query('DELETE FROM permisos WHERE permiso_id = ?', [id]);
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Permiso no encontrado.' });
    return res.json({ ok: true, mensaje: 'Permiso eliminado.' });
  } catch (err) {
    console.error('Error eliminarPermiso:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo eliminar el permiso.' });
  }
}

/* ============================================================================
   5. MATRIZ ROLES - PERMISOS (roles_permisos)
   ============================================================================ */
async function queryRolesPermisos() {
  const [rows] = await pool.query(
    `SELECT rp.rol_id, rp.permiso_id, rp.permitido,
            r.codigo_rol, r.nombre AS rol_nombre,
            p.codigo_permiso, p.nombre AS permiso_nombre,
            m.codigo_modulo
     FROM roles_permisos rp
     INNER JOIN roles_perfiles r ON r.rol_id = rp.rol_id
     INNER JOIN permisos p ON p.permiso_id = rp.permiso_id
     INNER JOIN modulos_sistema m ON m.modulo_id = p.modulo_id
     ORDER BY rp.rol_id ASC, rp.permiso_id ASC`
  );
  return rows.map((r) => ({ ...r, es_permitido: Boolean(r.permitido) }));
}

async function renderRolesPermisos(req, res) {
  try {
    const [matriz, roles, permisos] = await Promise.all([
      queryRolesPermisos(),
      queryRoles(),
      queryPermisos(),
    ]);
    return res.render('cruds/roles-permisos', {
      title: 'Matriz de Roles y Permisos | ConstruGuía',
      navItems: buildNav('roles-permisos'),
      matriz,
      roles,
      permisos,
    });
  } catch (err) {
    console.error('Error renderRolesPermisos:', err);
    return res.status(500).send('Error cargando Matriz de Roles y Permisos.');
  }
}

async function listarRolesPermisos(req, res) {
  try {
    return res.json({ ok: true, registros: await queryRolesPermisos() });
  } catch (err) {
    console.error('Error listarRolesPermisos:', err);
    return res.status(500).json({ ok: false, error: 'Error consultando matriz.' });
  }
}

async function guardarRolPermiso(req, res) {
  const rol_id = Number(req.body?.rol_id);
  const permiso_id = Number(req.body?.permiso_id);
  const permitido = Number(req.body?.permitido) === 0 ? 0 : 1;

  if (!Number.isInteger(rol_id) || rol_id <= 0 || !Number.isInteger(permiso_id) || permiso_id <= 0) {
    return res.status(400).json({ ok: false, error: 'Debes seleccionar un rol y un permiso.' });
  }

  try {
    await pool.query(
      `INSERT INTO roles_permisos (rol_id, permiso_id, permitido)
       VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE permitido = VALUES(permitido)`,
      [rol_id, permiso_id, permitido]
    );
    return res.status(201).json({ ok: true, mensaje: 'Regla de autorización guardada correctamente.' });
  } catch (err) {
    console.error('Error guardarRolPermiso:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo guardar la asignación.' });
  }
}

async function cambiarEstadoRolPermiso(req, res) {
  const rolId = Number(req.params.rolId);
  const permisoId = Number(req.params.permisoId);
  const permitido = Number(req.body?.permitido) === 0 ? 0 : 1;

  try {
    const [result] = await pool.query(
      `UPDATE roles_permisos SET permitido = ? WHERE rol_id = ? AND permiso_id = ?`,
      [permitido, rolId, permisoId]
    );
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Regla no encontrada.' });
    return res.json({ ok: true, mensaje: `Permiso ${permitido ? 'concedido' : 'denegado'}.` });
  } catch (err) {
    console.error('Error cambiarEstadoRolPermiso:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo actualizar la regla.' });
  }
}

async function eliminarRolPermiso(req, res) {
  const rolId = Number(req.params.rolId);
  const permisoId = Number(req.params.permisoId);
  try {
    const [result] = await pool.query(
      `DELETE FROM roles_permisos WHERE rol_id = ? AND permiso_id = ?`,
      [rolId, permisoId]
    );
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Regla no encontrada.' });
    return res.json({ ok: true, mensaje: 'Regla eliminada de la matriz.' });
  } catch (err) {
    console.error('Error eliminarRolPermiso:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo eliminar la regla.' });
  }
}

/* ============================================================================
   6. ROLES POR USUARIO APP (usuarios_app_roles)
   ============================================================================ */
async function queryRolesUsuario() {
  const [rows] = await pool.query(
    `SELECT uar.usuario_id, uar.rol_id, uar.asignado_por, uar.asignado_en, uar.activo,
            u.nombre_mostrar AS usuario_nombre, u.email AS usuario_email,
            r.codigo_rol, r.nombre AS rol_nombre,
            asig.nombre_mostrar AS asignador_nombre
     FROM usuarios_app_roles uar
     INNER JOIN usuarios u ON u.usuario_id = uar.usuario_id
     INNER JOIN roles_perfiles r ON r.rol_id = uar.rol_id
     LEFT JOIN usuarios asig ON asig.usuario_id = uar.asignado_por
     ORDER BY uar.asignado_en DESC`
  );
  return rows.map((r) => ({
    ...r,
    es_activo: Boolean(r.activo),
    asignador_texto: r.asignador_nombre || 'Sistema (Automático)',
  }));
}

async function renderRolesUsuario(req, res) {
  try {
    const [asignaciones, usuarios, roles] = await Promise.all([
      queryRolesUsuario(),
      queryUsuarios(),
      queryRoles(),
    ]);
    return res.render('cruds/roles-usuario', {
      title: 'Roles por Usuario | ConstruGuía',
      navItems: buildNav('roles-usuario'),
      asignaciones,
      usuarios,
      roles,
    });
  } catch (err) {
    console.error('Error renderRolesUsuario:', err);
    return res.status(500).send('Error cargando Roles por Usuario.');
  }
}

async function listarRolesUsuario(req, res) {
  try {
    return res.json({ ok: true, registros: await queryRolesUsuario() });
  } catch (err) {
    console.error('Error listarRolesUsuario:', err);
    return res.status(500).json({ ok: false, error: 'Error consultando asignaciones.' });
  }
}

async function guardarRolUsuario(req, res) {
  const usuario_id = Number(req.body?.usuario_id);
  const rol_id = Number(req.body?.rol_id);
  const asignado_por = Number(req.body?.asignado_por) > 0 ? Number(req.body.asignado_por) : null;
  const activo = req.body?.activo ? 1 : 0;

  if (!Number.isInteger(usuario_id) || usuario_id <= 0 || !Number.isInteger(rol_id) || rol_id <= 0) {
    return res.status(400).json({ ok: false, error: 'Debes seleccionar un usuario y un rol.' });
  }

  try {
    await pool.query(
      `INSERT INTO usuarios_app_roles (usuario_id, rol_id, asignado_por, activo)
       VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE asignado_por = VALUES(asignado_por), activo = VALUES(activo)`,
      [usuario_id, rol_id, asignado_por, activo]
    );
    return res.status(201).json({ ok: true, mensaje: 'Rol asignado al usuario correctamente.' });
  } catch (err) {
    console.error('Error guardarRolUsuario:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo guardar la asignación.' });
  }
}

async function cambiarEstadoRolUsuario(req, res) {
  const usuarioId = Number(req.params.usuarioId);
  const rolId = Number(req.params.rolId);
  const activo = req.body?.activo ? 1 : 0;

  try {
    const [result] = await pool.query(
      `UPDATE usuarios_app_roles SET activo = ? WHERE usuario_id = ? AND rol_id = ?`,
      [activo, usuarioId, rolId]
    );
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Asignación no encontrada.' });
    return res.json({ ok: true, mensaje: `Asignación ${activo ? 'activada' : 'inactivada'}.` });
  } catch (err) {
    console.error('Error cambiarEstadoRolUsuario:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo cambiar el estado.' });
  }
}

async function eliminarRolUsuario(req, res) {
  const usuarioId = Number(req.params.usuarioId);
  const rolId = Number(req.params.rolId);

  try {
    const [result] = await pool.query(
      `DELETE FROM usuarios_app_roles WHERE usuario_id = ? AND rol_id = ?`,
      [usuarioId, rolId]
    );
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Asignación no encontrada.' });
    return res.json({ ok: true, mensaje: 'Asignación eliminada.' });
  } catch (err) {
    console.error('Error eliminarRolUsuario:', err);
    return res.status(500).json({ ok: false, error: 'No se pudo eliminar la asignación.' });
  }
}

module.exports = {
  renderUsuarios, listarUsuarios, crearUsuario, actualizarUsuario, cambiarEstadoUsuario, eliminarUsuario,
  renderModulos, listarModulos, crearModulo, actualizarModulo, cambiarEstadoModulo, eliminarModulo,
  renderRoles, listarRoles, crearRol, actualizarRol, cambiarEstadoRol, eliminarRol,
  renderPermisos, listarPermisos, crearPermiso, actualizarPermiso, cambiarEstadoPermiso, eliminarPermiso,
  renderRolesPermisos, listarRolesPermisos, guardarRolPermiso, cambiarEstadoRolPermiso, eliminarRolPermiso,
  renderRolesUsuario, listarRolesUsuario, guardarRolUsuario, cambiarEstadoRolUsuario, eliminarRolUsuario,
};
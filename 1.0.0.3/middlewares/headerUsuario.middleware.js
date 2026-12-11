const getInitials = (text = '') => {
  const parts = String(text || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'CG';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
};

function attachHeaderUsuario(req, res, next) {
  const u = res.locals.user || req.user || null;

  if (!u) {
    res.locals.headerUsuario = null;
    return next();
  }

  const tipoRaw = String(u.tipo_usuario || '').toUpperCase();
  const esAdmin = ['ADMINISTRADOR', 'OPERADOR', 'ADM_REPORTES'].includes(tipoRaw);
  const esJuridico = tipoRaw === 'CLIENTE_JURIDICO';

  let subtituloTipo = 'Persona Natural';
  let subtituloDetalle = u.actor_id ? `(Actor #${u.actor_id})` : '(Cuenta activa)';
  let urlPanel = '/panel/natural';
  let iconoBadge = 'fa fa-user';
  let badgeClass = 'is-natural';

  if (esAdmin) {
    subtituloTipo = 'Usuario de Aplicación';
    subtituloDetalle = `(Rol: ${tipoRaw})`;
    urlPanel = '/panel/usuario-app';
    iconoBadge = 'fa fa-shield';
    badgeClass = 'is-admin';
  } else if (esJuridico) {
    subtituloTipo = 'Actor Jurídico';
    subtituloDetalle = u.actor_id ? `(Actor #${u.actor_id})` : '(Empresa)';
    urlPanel = '/panel/juridico';
    iconoBadge = 'fa fa-building';
    badgeClass = 'is-juridico';
  }

  const nombre = u.nombre_mostrar || u.email || 'Usuario ConstruGuía';

  res.locals.headerUsuario = {
    nombre,
    subtituloTipo,
    subtituloDetalle,
    avatarUrl: u.avatar_url || u.foto_url || '',
    iniciales: getInitials(nombre),
    iconoBadge,
    badgeClass,
    urlPanel,
    esAdmin,
  };

  return next();
}

module.exports = attachHeaderUsuario;
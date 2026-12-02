const express = require('express');
const router = express.Router();
const catalogosCtrl = require('../controllers/cruds.catalogos.controller');
const negocioCtrl = require('../controllers/cruds/negocio.controller');
const planesCtrl = require('../controllers/cruds/planes.controller');

// Hub temporal
router.get('/cruds', catalogosCtrl.renderHub);
const seguridadCtrl = require('../controllers/cruds/seguridad.controller');
const auditoriaCtrl = require('../controllers/cruds/auditoria.controller');

// ==================== FASE 3B: LEGAL Y AUDITORÍA ====================
// Vistas
router.get('/cruds/documentos-legales', auditoriaCtrl.renderDocumentosLegales);
router.get('/cruds/firmas-usuarios', auditoriaCtrl.renderFirmas);
router.get('/cruds/sesiones', auditoriaCtrl.renderSesiones);
router.get('/cruds/tokens-otp', auditoriaCtrl.renderTokensOtp);
router.get('/cruds/historial-passwords', auditoriaCtrl.renderHistorialPasswords);

// API Documentos Legales
router.get('/api/cruds/documentos-legales', auditoriaCtrl.listarDocumentosLegales);
router.post('/api/cruds/documentos-legales', auditoriaCtrl.crearDocumentoLegal);
router.put('/api/cruds/documentos-legales/:id', auditoriaCtrl.actualizarDocumentoLegal);
router.patch('/api/cruds/documentos-legales/:id/status', auditoriaCtrl.cambiarVigenciaDocumento);
router.delete('/api/cruds/documentos-legales/:id', auditoriaCtrl.eliminarDocumentoLegal);

// API Firmas de Usuarios
router.get('/api/cruds/firmas-usuarios', auditoriaCtrl.listarFirmas);
router.post('/api/cruds/firmas-usuarios', auditoriaCtrl.crearFirma);
router.put('/api/cruds/firmas-usuarios/:id', auditoriaCtrl.actualizarFirma);
router.patch('/api/cruds/firmas-usuarios/:id/status', auditoriaCtrl.cambiarEstadoFirma);
router.delete('/api/cruds/firmas-usuarios/:id', auditoriaCtrl.eliminarFirma);

// API Sesiones
router.get('/api/cruds/sesiones', auditoriaCtrl.listarSesiones);
router.post('/api/cruds/sesiones', auditoriaCtrl.crearSesion);
router.put('/api/cruds/sesiones/:id', auditoriaCtrl.actualizarSesion);
router.patch('/api/cruds/sesiones/:id/status', auditoriaCtrl.cambiarEstadoSesion);
router.delete('/api/cruds/sesiones/:id', auditoriaCtrl.eliminarSesion);

// API Tokens OTP
router.get('/api/cruds/tokens-otp', auditoriaCtrl.listarTokensOtp);
router.post('/api/cruds/tokens-otp', auditoriaCtrl.crearTokenOtp);
router.put('/api/cruds/tokens-otp/:id', auditoriaCtrl.actualizarTokenOtp);
router.patch('/api/cruds/tokens-otp/:id/invalidate', auditoriaCtrl.invalidarTokenOtp);
router.delete('/api/cruds/tokens-otp/:id', auditoriaCtrl.eliminarTokenOtp);

// API Historial Passwords (sin DELETE por protección de auditoría)
router.get('/api/cruds/historial-passwords', auditoriaCtrl.listarHistorialPasswords);
router.post('/api/cruds/historial-passwords', auditoriaCtrl.crearHistorialPassword);
router.put('/api/cruds/historial-passwords/:id', auditoriaCtrl.actualizarHistorialPassword);
// ==================== FASE 3A: SEGURIDAD Y RBAC ====================
// Vistas
router.get('/cruds/usuarios', seguridadCtrl.renderUsuarios);
router.get('/cruds/modulos-sistema', seguridadCtrl.renderModulos);
router.get('/cruds/roles', seguridadCtrl.renderRoles);
router.get('/cruds/permisos', seguridadCtrl.renderPermisos);
router.get('/cruds/roles-permisos', seguridadCtrl.renderRolesPermisos);
router.get('/cruds/roles-usuario', seguridadCtrl.renderRolesUsuario);

// API Usuarios
router.get('/api/cruds/usuarios', seguridadCtrl.listarUsuarios);
router.post('/api/cruds/usuarios', seguridadCtrl.crearUsuario);
router.put('/api/cruds/usuarios/:id', seguridadCtrl.actualizarUsuario);
router.patch('/api/cruds/usuarios/:id/status', seguridadCtrl.cambiarEstadoUsuario);
router.delete('/api/cruds/usuarios/:id', seguridadCtrl.eliminarUsuario);

// API Módulos del Sistema
router.get('/api/cruds/modulos-sistema', seguridadCtrl.listarModulos);
router.post('/api/cruds/modulos-sistema', seguridadCtrl.crearModulo);
router.put('/api/cruds/modulos-sistema/:id', seguridadCtrl.actualizarModulo);
router.patch('/api/cruds/modulos-sistema/:id/status', seguridadCtrl.cambiarEstadoModulo);
router.delete('/api/cruds/modulos-sistema/:id', seguridadCtrl.eliminarModulo);

// API Roles y Perfiles
router.get('/api/cruds/roles', seguridadCtrl.listarRoles);
router.post('/api/cruds/roles', seguridadCtrl.crearRol);
router.put('/api/cruds/roles/:id', seguridadCtrl.actualizarRol);
router.patch('/api/cruds/roles/:id/status', seguridadCtrl.cambiarEstadoRol);
router.delete('/api/cruds/roles/:id', seguridadCtrl.eliminarRol);

// API Permisos
router.get('/api/cruds/permisos', seguridadCtrl.listarPermisos);
router.post('/api/cruds/permisos', seguridadCtrl.crearPermiso);
router.put('/api/cruds/permisos/:id', seguridadCtrl.actualizarPermiso);
router.patch('/api/cruds/permisos/:id/status', seguridadCtrl.cambiarEstadoPermiso);
router.delete('/api/cruds/permisos/:id', seguridadCtrl.eliminarPermiso);

// API Matriz Roles - Permisos
router.get('/api/cruds/roles-permisos', seguridadCtrl.listarRolesPermisos);
router.post('/api/cruds/roles-permisos', seguridadCtrl.guardarRolPermiso);
router.patch('/api/cruds/roles-permisos/:rolId/:permisoId/status', seguridadCtrl.cambiarEstadoRolPermiso);
router.delete('/api/cruds/roles-permisos/:rolId/:permisoId', seguridadCtrl.eliminarRolPermiso);

// API Roles por Usuario
router.get('/api/cruds/roles-usuario', seguridadCtrl.listarRolesUsuario);
router.post('/api/cruds/roles-usuario', seguridadCtrl.guardarRolUsuario);
router.patch('/api/cruds/roles-usuario/:usuarioId/:rolId/status', seguridadCtrl.cambiarEstadoRolUsuario);
router.delete('/api/cruds/roles-usuario/:usuarioId/:rolId', seguridadCtrl.eliminarRolUsuario);

// ==================== FASE 2A: CLIENTES Y RELACIONES ====================
router.get('/cruds/actores', negocioCtrl.renderActores);
router.get('/cruds/personas-naturales', negocioCtrl.renderNaturales);
router.get('/cruds/sucursales-juridicas', negocioCtrl.renderSucursales);
router.get('/cruds/vinculos-juridicos', negocioCtrl.renderVinculos);

router.get('/api/cruds/actores', negocioCtrl.listarActores);
router.post('/api/cruds/actores', negocioCtrl.crearActor);
router.put('/api/cruds/actores/:id', negocioCtrl.actualizarActor);
router.delete('/api/cruds/actores/:id', negocioCtrl.eliminarActor);

router.get('/api/cruds/personas-naturales', negocioCtrl.listarNaturales);
router.post('/api/cruds/personas-naturales', negocioCtrl.crearNatural);
router.put('/api/cruds/personas-naturales/:tipo/:numero', negocioCtrl.actualizarNatural);
router.patch('/api/cruds/personas-naturales/:tipo/:numero/status', negocioCtrl.cambiarEstadoNatural);
router.delete('/api/cruds/personas-naturales/:tipo/:numero', negocioCtrl.eliminarNatural);

router.get('/api/cruds/sucursales-juridicas', negocioCtrl.listarSucursales);
router.post('/api/cruds/sucursales-juridicas', negocioCtrl.crearSucursal);
router.put('/api/cruds/sucursales-juridicas/:tipo/:numero/:sucursalId', negocioCtrl.actualizarSucursal);
router.patch('/api/cruds/sucursales-juridicas/:tipo/:numero/:sucursalId/status', negocioCtrl.cambiarEstadoSucursal);
router.delete('/api/cruds/sucursales-juridicas/:tipo/:numero/:sucursalId', negocioCtrl.eliminarSucursal);

router.get('/api/cruds/vinculos-juridicos', negocioCtrl.listarVinculos);
router.post('/api/cruds/vinculos-juridicos', negocioCtrl.crearVinculo);
router.put('/api/cruds/vinculos-juridicos/:id', negocioCtrl.actualizarVinculo);
router.patch('/api/cruds/vinculos-juridicos/:id/status', negocioCtrl.cambiarEstadoVinculo);
router.delete('/api/cruds/vinculos-juridicos/:id', negocioCtrl.eliminarVinculo);

// ==================== FASE 2B: PLANES Y SUSCRIPCIONES ====================
router.get('/cruds/planes', planesCtrl.renderPlanes);
router.get('/cruds/suscripciones', planesCtrl.renderSuscripciones);
router.get('/cruds/perfiles-clientes', planesCtrl.renderPerfilesClientes);

router.get('/api/cruds/planes', planesCtrl.listarPlanes);
router.post('/api/cruds/planes', planesCtrl.crearPlan);
router.put('/api/cruds/planes/:id', planesCtrl.actualizarPlan);
router.patch('/api/cruds/planes/:id/status', planesCtrl.cambiarEstadoPlan);
router.delete('/api/cruds/planes/:id', planesCtrl.eliminarPlan);

router.get('/api/cruds/suscripciones', planesCtrl.listarSuscripciones);
router.post('/api/cruds/suscripciones', planesCtrl.crearSuscripcion);
router.put('/api/cruds/suscripciones/:id', planesCtrl.actualizarSuscripcion);
router.patch('/api/cruds/suscripciones/:id/status', planesCtrl.cambiarEstadoSuscripcion);
router.delete('/api/cruds/suscripciones/:id', planesCtrl.eliminarSuscripcion);

router.get('/api/cruds/perfiles-clientes', planesCtrl.listarPerfilesClientes);
router.post('/api/cruds/perfiles-clientes', planesCtrl.crearPerfilCliente);
router.put('/api/cruds/perfiles-clientes/:id', planesCtrl.actualizarPerfilCliente);
router.patch('/api/cruds/perfiles-clientes/:id/status', planesCtrl.cambiarEstadoPerfilCliente);
router.delete('/api/cruds/perfiles-clientes/:id', planesCtrl.eliminarPerfilCliente);

// ==================== FASE 1: CATÁLOGOS (SIEMPRE AL FINAL) ====================
router.get('/cruds/:entidad', catalogosCtrl.renderCatalogo);
router.get('/api/cruds/:entidad', catalogosCtrl.listar);
router.post('/api/cruds/:entidad', catalogosCtrl.crear);
router.put('/api/cruds/:entidad/:id', catalogosCtrl.actualizar);
router.patch('/api/cruds/:entidad/:id/status', catalogosCtrl.cambiarEstado);
router.delete('/api/cruds/:entidad/:id', catalogosCtrl.eliminar);

module.exports = router;
const express = require('express');
const router = express.Router();
const catalogosCtrl = require('../controllers/cruds.catalogos.controller');
const negocioCtrl = require('../controllers/cruds/negocio.controller');
const planesCtrl = require('../controllers/cruds/planes.controller');

// Hub temporal
router.get('/cruds', catalogosCtrl.renderHub);
const seguridadCtrl = require('../controllers/cruds/seguridad.controller');
const auditoriaCtrl = require('../controllers/cruds/auditoria.controller');

const mpCrudCtrl = require('../controllers/cruds/marketplace.controller');

const mpDetCtrl = require('../controllers/cruds/marketplace-detalle.controller');

const notifCtrl = require('../controllers/cruds/notificaciones.controller');

const favCtrl = require('../controllers/cruds/favoritos.controller');

const cierreCtrl = require('../controllers/cruds/cierre.controller');

const noticiasCtrl = require('../controllers/cruds/noticias.controller');

const publicidadCtrl = require('../controllers/cruds/publicidad.controller');

const calendarioCtrl = require('../controllers/cruds/calendario.controller');

const gpsCtrl = require('../controllers/cruds/geolocalizacion.controller');

// ==================== BLOQUE K: GEOLOCALIZACIÓN GPS ====================
router.get('/cruds/gps-tipos', gpsCtrl.renderTiposUbicacion);
router.get('/cruds/gps-ubicaciones', gpsCtrl.renderUbicacionesGps);
router.get('/cruds/gps-horarios', gpsCtrl.renderHorariosUbicacion);

// ==================== BLOQUE J: CALENDARIO DE EVENTOS ====================
router.get('/cruds/calendario-tipos', calendarioCtrl.renderTiposEvento);
router.get('/cruds/calendario-eventos', calendarioCtrl.renderMaestroEventos);
router.get('/cruds/calendario-suscriptores', calendarioCtrl.renderSuscriptores);
router.get('/cruds/calendario-auditoria', calendarioCtrl.renderAuditoria);

router.get('/cruds/personas-naturales-ads', publicidadCtrl.renderPersonasNaturalesAds);

// ==================== BLOQUE I: PUBLICIDAD Y BANNERS (FRONT DEMO) ====================
router.get('/cruds/banner-campanas', publicidadCtrl.renderBannerCampanas);
router.get('/cruds/banner-programacion', publicidadCtrl.renderBannerProgramacion);
router.get('/panel/mis-campanas', publicidadCtrl.renderMisCampanasCliente);

// ==================== BLOQUE H: NOTICIAS, NOVEDADES Y BLOGS ====================
// Vistas CRUD
router.get('/cruds/noticias-categorias', noticiasCtrl.renderCategorias);
router.get('/cruds/noticias-autores', noticiasCtrl.renderAutores);
router.get('/cruds/noticias-etiquetas', noticiasCtrl.renderEtiquetas);
router.get('/cruds/noticias-articulos', noticiasCtrl.renderArticulos);

// API Categorías
router.get('/api/cruds/noticias-categorias', noticiasCtrl.listarCategorias);
router.post('/api/cruds/noticias-categorias', noticiasCtrl.crearCategoria);
router.put('/api/cruds/noticias-categorias/:id', noticiasCtrl.actualizarCategoria);
router.patch('/api/cruds/noticias-categorias/:id/status', noticiasCtrl.cambiarEstadoCategoria);
router.delete('/api/cruds/noticias-categorias/:id', noticiasCtrl.eliminarCategoria);

// API Autores / Editoriales
router.get('/api/cruds/noticias-autores', noticiasCtrl.listarAutores);
router.post('/api/cruds/noticias-autores', noticiasCtrl.crearAutor);
router.put('/api/cruds/noticias-autores/:id', noticiasCtrl.actualizarAutor);
router.patch('/api/cruds/noticias-autores/:id/status', noticiasCtrl.cambiarEstadoAutor);
router.delete('/api/cruds/noticias-autores/:id', noticiasCtrl.eliminarAutor);

// API Etiquetas
router.get('/api/cruds/noticias-etiquetas', noticiasCtrl.listarEtiquetas);
router.post('/api/cruds/noticias-etiquetas', noticiasCtrl.crearEtiqueta);
router.put('/api/cruds/noticias-etiquetas/:id', noticiasCtrl.actualizarEtiqueta);
router.patch('/api/cruds/noticias-etiquetas/:id/status', noticiasCtrl.cambiarEstadoEtiqueta);
router.delete('/api/cruds/noticias-etiquetas/:id', noticiasCtrl.eliminarEtiqueta);

// API Artículos
router.get('/api/cruds/noticias-articulos', noticiasCtrl.listarArticulos);
router.post('/api/cruds/noticias-articulos', noticiasCtrl.crearArticulo);
router.put('/api/cruds/noticias-articulos/:id', noticiasCtrl.actualizarArticulo);
router.patch('/api/cruds/noticias-articulos/:id/status', noticiasCtrl.cambiarEstadoArticulo);

// ==================== BLOQUE E: PERSONAS JURÍDICAS Y TICKETS CONTÁCTANOS ====================
// Vistas
router.get('/cruds/personas-juridicas', cierreCtrl.renderJuridicos);
router.get('/cruds/contacto-tickets', cierreCtrl.renderTickets);

// API Personas Jurídicas
router.get('/api/cruds/personas-juridicas', cierreCtrl.listarJuridicos);
router.post('/api/cruds/personas-juridicas', cierreCtrl.crearJuridico);
router.put('/api/cruds/personas-juridicas/:actorId', cierreCtrl.actualizarJuridico);
router.patch('/api/cruds/personas-juridicas/:actorId/kyb', cierreCtrl.cambiarKybJuridico);
router.delete('/api/cruds/personas-juridicas/:actorId', cierreCtrl.eliminarJuridico);

// API Tickets de Contáctanos
router.get('/api/cruds/contacto-tickets', cierreCtrl.listarTickets);
router.put('/api/cruds/contacto-tickets/:id', cierreCtrl.actualizarTicket);
router.get('/api/cruds/contacto-tickets/:id/seguimiento', cierreCtrl.listarSeguimientoTicket);
router.post('/api/cruds/contacto-tickets/:id/seguimiento', cierreCtrl.responderTicket);

// ==================== BLOQUE B1: CORE MARKETPLACE ====================
// Vistas
router.get('/cruds/marketplace', mpCrudCtrl.renderMarketplaces);
router.get('/cruds/productos', mpCrudCtrl.renderProductos);
router.get('/cruds/productos-marketplace', mpCrudCtrl.renderPublicaciones);

// API Tiendas Marketplace
router.get('/api/cruds/marketplace', mpCrudCtrl.listarMarketplaces);
router.post('/api/cruds/marketplace', mpCrudCtrl.crearMarketplace);
router.put('/api/cruds/marketplace/:id', mpCrudCtrl.actualizarMarketplace);
router.patch('/api/cruds/marketplace/:id/status', mpCrudCtrl.cambiarEstadoMarketplace);
router.delete('/api/cruds/marketplace/:id', mpCrudCtrl.eliminarMarketplace);

// API Productos e Inventario
router.get('/api/cruds/productos', mpCrudCtrl.listarProductos);
router.post('/api/cruds/productos', mpCrudCtrl.crearProducto);
router.put('/api/cruds/productos/:id', mpCrudCtrl.actualizarProducto);
router.patch('/api/cruds/productos/:id/status', mpCrudCtrl.cambiarEstadoProducto);
router.delete('/api/cruds/productos/:id', mpCrudCtrl.eliminarProducto);

// API Vitrina Marketplace
router.get('/api/cruds/productos-marketplace', mpCrudCtrl.listarPublicaciones);
router.post('/api/cruds/productos-marketplace', mpCrudCtrl.guardarPublicacion);
router.patch('/api/cruds/productos-marketplace/:marketplaceId/:actorId/:productoId/status', mpCrudCtrl.cambiarEstadoPublicacion);
router.delete('/api/cruds/productos-marketplace/:marketplaceId/:actorId/:productoId', mpCrudCtrl.eliminarPublicacion);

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

// ==================== BLOQUE B2: DETALLE Y LOGÍSTICA MARKETPLACE ====================
// Vistas
router.get('/cruds/productos-comentarios', mpDetCtrl.renderComentarios);
router.get('/cruds/productos-imagenes', mpDetCtrl.renderImagenes);
router.get('/cruds/productos-stock-sucursal', mpDetCtrl.renderStockSucursal);
router.get('/cruds/productos-atributos', mpDetCtrl.renderAtributos);

// API Comentarios y Reseñas
router.get('/api/cruds/productos-comentarios', mpDetCtrl.listarComentarios);
router.post('/api/cruds/productos-comentarios', mpDetCtrl.crearComentario);
router.put('/api/cruds/productos-comentarios/:id', mpDetCtrl.actualizarComentario);
router.patch('/api/cruds/productos-comentarios/:id/status', mpDetCtrl.cambiarEstadoComentario);
router.delete('/api/cruds/productos-comentarios/:id', mpDetCtrl.eliminarComentario);

// API Imágenes
router.get('/api/cruds/productos-imagenes', mpDetCtrl.listarImagenes);
router.post('/api/cruds/productos-imagenes', mpDetCtrl.crearImagen);
router.put('/api/cruds/productos-imagenes/:id', mpDetCtrl.actualizarImagen);
router.patch('/api/cruds/productos-imagenes/:id/status', mpDetCtrl.cambiarEstadoImagen);
router.delete('/api/cruds/productos-imagenes/:id', mpDetCtrl.eliminarImagen);

// API Stock por Sucursal
router.get('/api/cruds/productos-stock-sucursal', mpDetCtrl.listarStockSucursal);
router.post('/api/cruds/productos-stock-sucursal', mpDetCtrl.guardarStockSucursal);
router.patch('/api/cruds/productos-stock-sucursal/:productoId/:tipo/:numero/:sucursalId/retiro', mpDetCtrl.cambiarRetiroStockSucursal);
router.delete('/api/cruds/productos-stock-sucursal/:productoId/:tipo/:numero/:sucursalId', mpDetCtrl.eliminarStockSucursal);

// API Atributos Técnicos
router.get('/api/cruds/productos-atributos', mpDetCtrl.listarAtributos);
router.post('/api/cruds/productos-atributos', mpDetCtrl.crearAtributo);
router.put('/api/cruds/productos-atributos/:id', mpDetCtrl.actualizarAtributo);
router.patch('/api/cruds/productos-atributos/:id/status', mpDetCtrl.cambiarEstadoAtributo);
router.delete('/api/cruds/productos-atributos/:id', mpDetCtrl.eliminarAtributo);

// ==================== BLOQUE C: NOTIFICACIONES ====================
// Vistas
router.get('/cruds/notif-eventos', notifCtrl.renderTiposEvento);
router.get('/cruds/notif-preferencias', notifCtrl.renderPreferencias);
router.get('/cruds/notif-bandeja', notifCtrl.renderBandeja);
router.get('/cruds/notif-interacciones', notifCtrl.renderInteracciones);
router.get('/cruds/notif-panel', notifCtrl.renderPanelVertical);

// API Tipos de Evento
router.get('/api/cruds/notif-eventos', notifCtrl.listarTiposEvento);
router.post('/api/cruds/notif-eventos', notifCtrl.crearTipoEvento);
router.put('/api/cruds/notif-eventos/:id', notifCtrl.actualizarTipoEvento);
router.patch('/api/cruds/notif-eventos/:id/status', notifCtrl.cambiarEstadoTipoEvento);
router.delete('/api/cruds/notif-eventos/:id', notifCtrl.eliminarTipoEvento);

// API Preferencias por Actor
router.get('/api/cruds/notif-preferencias', notifCtrl.listarPreferencias);
router.post('/api/cruds/notif-preferencias', notifCtrl.crearPreferencia);
router.put('/api/cruds/notif-preferencias/:id', notifCtrl.actualizarPreferencia);
router.patch('/api/cruds/notif-preferencias/:id/status', notifCtrl.cambiarEstadoPreferencia);
router.delete('/api/cruds/notif-preferencias/:id', notifCtrl.eliminarPreferencia);

// API Bandeja de Notificaciones
router.get('/api/cruds/notif-bandeja', notifCtrl.listarBandeja);
router.post('/api/cruds/notif-bandeja', notifCtrl.crearBandeja);
router.put('/api/cruds/notif-bandeja/:id', notifCtrl.actualizarBandeja);
router.patch('/api/cruds/notif-bandeja/:id/status', notifCtrl.cambiarEstadoBandeja);
router.delete('/api/cruds/notif-bandeja/:id', notifCtrl.eliminarBandeja);

// API Auditoría de Interacciones
router.get('/api/cruds/notif-interacciones', notifCtrl.listarInteracciones);
router.post('/api/cruds/notif-interacciones', notifCtrl.crearInteraccion);
router.put('/api/cruds/notif-interacciones/:id', notifCtrl.actualizarInteraccion);
router.delete('/api/cruds/notif-interacciones/:id', notifCtrl.eliminarInteraccion);

// API Panel Vertical (Vista SQL)
router.get('/api/cruds/notif-panel', notifCtrl.listarPanelVertical);

// ==================== BLOQUE D: FAVORITOS ====================
// Vistas
router.get('/cruds/fav-reglas', favCtrl.renderReglas);
router.get('/cruds/fav-config-actor', favCtrl.renderConfigActor);
router.get('/cruds/fav-listas', favCtrl.renderListas);
router.get('/cruds/fav-items', favCtrl.renderItems);
router.get('/cruds/fav-panel', favCtrl.renderPanelFavoritos);

// API Reglas del Sistema
router.get('/api/cruds/fav-reglas', favCtrl.listarReglas);
router.post('/api/cruds/fav-reglas', favCtrl.crearRegla);
router.put('/api/cruds/fav-reglas/:id', favCtrl.actualizarRegla);
router.patch('/api/cruds/fav-reglas/:id/status', favCtrl.cambiarEstadoRegla);
router.delete('/api/cruds/fav-reglas/:id', favCtrl.eliminarRegla);

// API Configuración por Actor
router.get('/api/cruds/fav-config-actor', favCtrl.listarConfigActor);
router.post('/api/cruds/fav-config-actor', favCtrl.guardarConfigActor);
router.patch('/api/cruds/fav-config-actor/:actorId/reset', favCtrl.restablecerConfigActor);
router.delete('/api/cruds/fav-config-actor/:actorId', favCtrl.eliminarConfigActor);

// API Listas de Favoritos
router.get('/api/cruds/fav-listas', favCtrl.listarListas);
router.post('/api/cruds/fav-listas', favCtrl.crearLista);
router.put('/api/cruds/fav-listas/:id', favCtrl.actualizarLista);
router.patch('/api/cruds/fav-listas/:id/status', favCtrl.cambiarEstadoLista);
router.delete('/api/cruds/fav-listas/:id', favCtrl.eliminarLista);

// API Ítems Favoritos
router.get('/api/cruds/fav-items', favCtrl.listarItems);
router.post('/api/cruds/fav-items', favCtrl.crearItem);
router.put('/api/cruds/fav-items/:id', favCtrl.actualizarItem);
router.patch('/api/cruds/fav-items/:id/status', favCtrl.cambiarEstadoItem);
router.delete('/api/cruds/fav-items/:id', favCtrl.eliminarItem);

// API Panel Vertical (Vista SQL)
router.get('/api/cruds/fav-panel', favCtrl.listarPanelFavoritos);

// ==================== FASE 1: CATÁLOGOS (SIEMPRE AL FINAL) ====================
router.get('/cruds/:entidad', catalogosCtrl.renderCatalogo);
router.get('/api/cruds/:entidad', catalogosCtrl.listar);
router.post('/api/cruds/:entidad', catalogosCtrl.crear);
router.put('/api/cruds/:entidad/:id', catalogosCtrl.actualizar);
router.patch('/api/cruds/:entidad/:id/status', catalogosCtrl.cambiarEstado);
router.delete('/api/cruds/:entidad/:id', catalogosCtrl.eliminar);

module.exports = router;
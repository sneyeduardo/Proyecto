const express = require('express');
const router = express.Router();
const paginasCtrl = require('../controllers/paginas.controller');
const panelesCtrl = require('../controllers/paneles.controller');
const noticiasCtrl = require('../controllers/cruds/noticias.controller');
const calendarioCtrl = require('../controllers/cruds/calendario.controller');
const gpsCtrl = require('../controllers/cruds/geolocalizacion.controller');

router.get('/directorio/mapa-gps', gpsCtrl.renderMapaGeoespacial);

router.get('/calendario', calendarioCtrl.renderCalendarioPublico);

router.get('/panel/perfil/:seccion', panelesCtrl.renderSubpanelActor);
router.get('/legal/:tipo', paginasCtrl.renderDocumentoLegal);

// Portal público de Noticias y Blog Técnico
router.get('/noticias', noticiasCtrl.renderPortalNoticias);
router.get('/blog', noticiasCtrl.renderPortalNoticias);
router.get('/noticias/:slug', noticiasCtrl.renderDetalleNoticia);

// Directorio público
router.get('/directorio/profesionales', paginasCtrl.renderDirectorioProfesionales);
router.get('/directorio/proveedores', paginasCtrl.renderDirectorioProveedores);

// Páginas institucionales y soporte
router.get('/nosotros', paginasCtrl.renderNosotros);
router.get('/faq', paginasCtrl.renderFaq);
router.get('/contactanos', paginasCtrl.renderContactanos);
router.get('/panel/juridico', panelesCtrl.renderPanelJuridico);
router.get('/panel/natural', panelesCtrl.renderPanelNatural);
// Panel de Control — Usuario de la Aplicación y sus 6 subpaneles
router.get('/panel/usuario-app', panelesCtrl.renderPanelUsuarioApp);
router.get('/panel/usuario-app/:seccion', panelesCtrl.renderSubpanelUsuarioApp);

// API envío de solicitudes de contacto
router.post('/api/contactanos', paginasCtrl.crearSolicitudContacto);

module.exports = router;
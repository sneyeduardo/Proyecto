const express = require('express');
const router = express.Router();
const paginasCtrl = require('../controllers/paginas.controller');

// Directorio público
router.get('/directorio/profesionales', paginasCtrl.renderDirectorioProfesionales);
router.get('/directorio/proveedores', paginasCtrl.renderDirectorioProveedores);

// Páginas institucionales y soporte
router.get('/nosotros', paginasCtrl.renderNosotros);
router.get('/faq', paginasCtrl.renderFaq);
router.get('/contactanos', paginasCtrl.renderContactanos);

// API envío de solicitudes de contacto
router.post('/api/contactanos', paginasCtrl.crearSolicitudContacto);

module.exports = router;
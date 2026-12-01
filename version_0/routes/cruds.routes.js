const express = require('express');
const router = express.Router();
const catalogosCtrl = require('../controllers/cruds.catalogos.controller');

// Redirección raíz temporal -> primer catálogo
router.get('/cruds', (req, res) => res.redirect('/cruds/categorias'));

// Vistas HTML dentro del layout de tienda
router.get('/cruds/:entidad', catalogosCtrl.renderCatalogo);

// API REST de los 8 catálogos
router.get('/api/cruds/:entidad', catalogosCtrl.listar);
router.post('/api/cruds/:entidad', catalogosCtrl.crear);
router.put('/api/cruds/:entidad/:id', catalogosCtrl.actualizar);
router.patch('/api/cruds/:entidad/:id/status', catalogosCtrl.cambiarEstado);
router.delete('/api/cruds/:entidad/:id', catalogosCtrl.eliminar);

module.exports = router;
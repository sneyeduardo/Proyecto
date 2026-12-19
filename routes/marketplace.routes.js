const express = require('express');
const router = express.Router();
const mpCtrl = require('../controllers/marketplace.controller');

router.get('/', mpCtrl.renderHome);
router.get('/api/marketplace/productos', mpCtrl.apiListarProductos);
router.get('/api/marketplace/productos/:slug', mpCtrl.apiDetalleProducto);

module.exports = router;
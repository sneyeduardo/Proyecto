const express = require('express');
const router = express.Router();
const onboardingController = require('../controllers/onboarding.controller');

router.get('/catalogos', onboardingController.obtenerCatalogos);
router.get('/naturales', onboardingController.listarNaturales);
router.post('/natural', onboardingController.registrarNatural);

module.exports = router;
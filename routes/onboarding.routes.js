const express = require('express');
const router = express.Router();
const onboardingController = require('../controllers/onboarding.controller');

router.get('/catalogos', onboardingController.obtenerCatalogos);
router.post('/natural', onboardingController.registrarNatural);

module.exports = router;
const express = require('express');
const router = express.Router();
const authController = require('../controllers/auth.controller');

router.post('/login', authController.login);
router.post('/validar-registro', authController.validarRegistro);
router.post('/verify-otp', authController.verificarOtp);
router.post('/resend-otp', authController.reenviarOtp);
router.post('/logout', authController.logout);
router.get('/me', authController.me);
router.post('/forgot-password', authController.solicitarRecuperacion);
router.post('/reset-password', authController.restablecerPassword);

module.exports = router;
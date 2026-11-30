const express = require('express');
const router = express.Router();
const authController = require('../controllers/auth.controller');

router.post('/login', authController.login);
router.post('/verify-otp', authController.verificarOtp);
router.post('/resend-otp', authController.reenviarOtp);
router.post('/logout', authController.logout);
router.get('/me', authController.me);

module.exports = router;
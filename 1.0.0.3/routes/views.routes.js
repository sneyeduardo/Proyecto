const express = require('express');
const router = express.Router();
const authController = require('../controllers/auth.controller');

router.get('/', (req, res) => {
  res.render('home', {
    title: 'ConstruGuía - La Guía de la Construcción en Venezuela',
    isHome: true,
    pageJs: '/js/construguia-home.js',
  });
});

router.get('/Registro_Natural', (req, res) => {
  res.render('registro-natural', {
    title: 'ConstruGuía - Registro de Profesional o Técnico',
    isDirectorio: true,
    pageCss: '/css/registro-natural.css',
    pageJs: '/js/registro-natural.js',
  });
});

router.get('/login', (req, res) => {
  res.render('login', {
    layout: false,
    title: 'ConstruGuía - Iniciar Sesión',
  });
});

router.get('/registro', (req, res) => {
  res.render('registro', {
    layout: false,
    title: 'ConstruGuía - Crear Cuenta',
  });
});

router.get('/Registro_Natural', (req, res) => res.redirect('/registro'));



module.exports = router;
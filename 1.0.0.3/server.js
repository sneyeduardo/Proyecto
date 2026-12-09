const path = require('path');
try {
  require('dotenv').config({ path: path.join(__dirname, '.env') });
} catch {
  // En producción (Render) las variables ya vienen en process.env
}

const express = require('express');
const cookieParser = require('cookie-parser');
const { engine } = require('express-handlebars');
const { testConnection } = require('./config/db');
const { cargarUsuarioSesion } = require('./middlewares/auth.middleware');
const attachHeaderUsuario = require('./middlewares/headerUsuario.middleware');

const authRoutes = require('./routes/auth.routes');
const onboardingRoutes = require('./routes/onboarding.routes');
const marketplaceRoutes = require('./routes/marketplace.routes');
const crudsRoutes = require('./routes/cruds.routes');
const viewsRoutes = require('./routes/views.routes');
const paginasRoutes = require('./routes/paginas.routes');

const app = express();
const PORT = process.env.PORT || 3000;

const rutaAdmin = path.join(__dirname, 'admin');
const rutaTienda = path.join(__dirname, 'tienda');

app.set('trust proxy', 1);

// 1. Motor de vistas Handlebars
app.engine('hbs', engine({
  extname: '.hbs',
  defaultLayout: 'main',
  layoutsDir: path.join(__dirname, 'views', 'layouts'),
  partialsDir: path.join(__dirname, 'views', 'partials'),
}));
app.set('view engine', 'hbs');
app.set('views', path.join(__dirname, 'views'));

// 2. Middlewares globales (SIEMPRE antes de todas las rutas)
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(cargarUsuarioSesion);
app.use(attachHeaderUsuario);

// 3. Archivos estáticos
app.use('/admin', express.static(rutaAdmin));
app.use('/', express.static(rutaTienda, { index: false }));

// 4. Rutas modulares
app.use('/api/auth', authRoutes);
app.use('/api/onboarding', onboardingRoutes);
app.use('/', marketplaceRoutes);
app.use('/', crudsRoutes);
app.use('/', viewsRoutes);
app.use('/', paginasRoutes);

// 5. Arranque
app.listen(PORT, async () => {
  console.log(`Servidor ConstruGuía corriendo en http://localhost:${PORT}`);
  try {
    await testConnection();
    console.log('✅ Conectado correctamente a MySQL en Aiven');
  } catch (err) {
    console.error('❌ Error conectando a MySQL en Aiven:', err.message);
  }
});
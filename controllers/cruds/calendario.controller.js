const TIPOS_EVENTO_DEMO = [
  { id: '01', codigo: 'FERIA_EXPO', nombre: 'Feria y Exposición', colorHex: '#0F766E', iconoUi: 'calendar-star / fairground', orden: 1, estatus: 'ACTIVO', descripcion: 'Ferias comerciales y exhibiciones de materiales y maquinaria de construcción' },
  { id: '02', codigo: 'CONGRESO', nombre: 'Congreso Técnico', colorHex: '#070B57', iconoUi: 'building / podium', orden: 2, estatus: 'ACTIVO', descripcion: 'Congresos técnicos de ingeniería civil, arquitectura y normativas vigentes' },
  { id: '03', codigo: 'WEBINAR_TECNICO', nombre: 'Webinar Técnico', colorHex: '#C91D1D', iconoUi: 'video / laptop', orden: 3, estatus: 'ACTIVO', descripcion: 'Seminarios en línea con especialistas y fabricantes del sector' },
  { id: '04', codigo: 'LANZAMIENTO', nombre: 'Lanzamiento de Producto', colorHex: '#2563EB', iconoUi: 'sparkles / box', orden: 4, estatus: 'ACTIVO', descripcion: 'Presentación de nuevos materiales, equipos y soluciones constructivas' },
  { id: '05', codigo: 'TALLER_OBRA', nombre: 'Taller en Obra', colorHex: '#D97706', iconoUi: 'wrench / hardhat', orden: 5, estatus: 'ACTIVO', descripcion: 'Capacitaciones prácticas de instalación, encofrado y seguridad en sitio' },
];

const EVENTOS_DEMO = [
  {
    id: '120',
    codigo: 'EVT-2026-000120',
    tipo: 'FERIA_EXPO',
    tipoTexto: 'FERIA_EXPO · Feria y Exposición',
    origen: 'PETICION_SUSCRIPTOR',
    actor: '2089 - Aceros del Sur C.A. (J-30491827-4)',
    organizador: 'Aceros del Sur C.A.',
    categoria: 'Acero y Estructuras / Estructuras Metálicas',
    titulo: 'Expo Construcción y Acero Caracas 2026',
    slug: '/eventos/expo-construccion-caracas-2026',
    fechaInicio: '15/05/2026 09:00 AM',
    fechaFin: '17/05/2026 06:00 PM',
    fechaResumen: '15/05/2026 al 17/05/2026',
    zonaHoraria: 'America/Caracas',
    modalidad: 'PRESENCIAL',
    recinto: 'Centro de Convenciones CCCT, Caracas',
    recintoCorto: 'CCCT Caracas',
    tipoAcceso: 'PAGO',
    costoUsd: '$45.00',
    cupoMax: '500',
    estatus: 'PUBLICADO',
    destacado: true,
    descripcion: 'Gran exposición comercial de materiales, estructuras metálicas, acero y maquinaria de construcción en Caracas, con charlas técnicas y networking empresarial.',
  },
  {
    id: '121',
    codigo: 'EVT-2026-000121',
    tipo: 'CONGRESO',
    tipoTexto: 'CONGRESO · Congreso Técnico',
    origen: 'PETICION_SUSCRIPTOR',
    actor: '2095 - Premezclados Centro C.A. (J-30811220-1)',
    organizador: 'Premezclados Centro',
    categoria: 'Materiales de Obra Gris / Concreto Estructural',
    titulo: 'Congreso Nacional de Concreto Estructural',
    slug: '/eventos/congreso-concreto-estructural-2026',
    fechaInicio: '28/06/2026 08:30 AM',
    fechaFin: '30/06/2026 05:30 PM',
    fechaResumen: '28/06/2026 al 30/06/2026',
    zonaHoraria: 'America/Caracas',
    modalidad: 'HÍBRIDO',
    recinto: 'Univ. Central / Online',
    recintoCorto: 'Univ. Central / Online',
    tipoAcceso: 'PAGO',
    costoUsd: '$45.00',
    cupoMax: '350',
    estatus: 'PROGRAMADO',
    destacado: false,
    descripcion: 'Jornadas técnicas sobre dosificación, control de calidad y normativas sismorresistentes.',
  },
  {
    id: '122',
    codigo: 'EVT-2026-000122',
    tipo: 'WEBINAR_TECNICO',
    tipoTexto: 'WEBINAR_TECNICO · Webinar Técnico',
    origen: 'OFICIAL_PORTAL',
    actor: '2041 - Suministros Oriente (J-29841002-7)',
    organizador: 'Suministros Oriente',
    categoria: 'Ingeniería Civil / Normativa Sísmica',
    titulo: 'Webinar Normativa Sísmica en Obras',
    slug: '/eventos/webinar-normativa-sismica-2026',
    fechaInicio: '10/07/2026 03:00 PM',
    fechaFin: '10/07/2026 05:00 PM',
    fechaResumen: '10/07/2026 · 15:00',
    zonaHoraria: 'America/Caracas',
    modalidad: 'VIRTUAL',
    recinto: 'Zoom / Plataforma',
    recintoCorto: 'Zoom / Plataforma',
    tipoAcceso: 'GRATUITO',
    costoUsd: '$0.00',
    cupoMax: '1000',
    estatus: 'PUBLICADO',
    destacado: false,
    descripcion: 'Actualización técnica sobre normativa COVENIN y refuerzo estructural en edificaciones.',
  },
  {
    id: '123',
    codigo: 'EVT-2026-000123',
    tipo: 'TALLER_OBRA',
    tipoTexto: 'TALLER_OBRA · Taller en Obra',
    origen: 'PETICION_SUSCRIPTOR',
    actor: '2112 - Alquileres Andes C.A. (J-40998112-5)',
    organizador: 'Alquileres Andes',
    categoria: 'Ferretería y Maquinaria / Maquinaria Pesada',
    titulo: 'Taller Práctico de Maquinaria Pesada',
    slug: '/eventos/taller-maquinaria-pesada-2026',
    fechaInicio: '22/07/2026 08:00 AM',
    fechaFin: '22/07/2026 04:00 PM',
    fechaResumen: '22/07/2026',
    zonaHoraria: 'America/Caracas',
    modalidad: 'PRESENCIAL',
    recinto: 'Patio de Pruebas, Guarenas',
    recintoCorto: 'Patio de Pruebas, Guarenas',
    tipoAcceso: 'GRATUITO',
    costoUsd: '$0.00',
    cupoMax: '80',
    estatus: 'PUBLICADO',
    destacado: false,
    descripcion: 'Práctica en campo sobre operación segura y mantenimiento preventivo de maquinaria pesada.',
  },
];

const SUSCRIPTORES_DEMO = [
  { idEvento: '0120', idActor: '2089', codigoEvento: 'EVT-2026-000120', tituloEvento: 'Expo Construcción y Acero Caracas 2026', actorTexto: '2089 - Aceros del Sur C.A. (J-30491827-4) • JURIDICO', actorDetalle: 'Aceros del Sur C.A. • JURIDICO', estado: 'ASISTENCIA_CONFIRMADA', recordatorio: 'Sí (Enviado)', recordatorioTexto: 'Recordatorio: Enviado', fechaRegistro: '10/05/2026 10:15:00', ultimaActualizacion: '12/05/2026 16:40:00' },
  { idEvento: '0120', idActor: '1045', codigoEvento: 'EVT-2026-000120', tituloEvento: 'Expo Construcción y Acero Caracas 2026', actorTexto: '1045 - Arq. Carlos Mendoza • NATURAL', actorDetalle: 'Arq. Carlos Mendoza • NATURAL', estado: 'INTERESADO', recordatorio: 'No (Pendiente)', recordatorioTexto: 'Recordatorio: Pendiente', fechaRegistro: '11/05/2026 09:20:00', ultimaActualizacion: '11/05/2026 09:20:00' },
  { idEvento: '0121', idActor: '2110', codigoEvento: 'EVT-2026-000121', tituloEvento: 'Congreso Nacional de Concreto Estructural', actorTexto: '2110 - Constructora Orinoco C.A. • JURIDICO', actorDetalle: 'Constructora Orinoco C.A. • JURIDICO', estado: 'ASISTENCIA_CONFIRMADA', recordatorio: 'Sí (Enviado)', recordatorioTexto: 'Recordatorio: Enviado', fechaRegistro: '12/05/2026 14:00:00', ultimaActualizacion: '13/05/2026 08:30:00' },
  { idEvento: '0122', idActor: '1088', codigoEvento: 'EVT-2026-000122', tituloEvento: 'Webinar Normativa Sísmica en Obras', actorTexto: '1088 - Ing. Carmen Castillo • NATURAL', actorDetalle: 'Ing. Carmen Castillo • NATURAL', estado: 'CANCELADO', recordatorio: 'No aplica', recordatorioTexto: 'Recordatorio: No aplica', fechaRegistro: '13/05/2026 11:05:00', ultimaActualizacion: '14/05/2026 10:00:00' },
];

const AUDITORIA_DEMO = [
  { idAuditoria: '9045', eventoTexto: '#0120 - EVT-2026-000120 Expo Construcción y Acero Caracas 2026', codigoEvento: 'EVT-2026-000120', nombreEvento: 'Expo Construcción y Acero Caracas 2026', usuarioApp: 'User #12 - Admin Sistema', accion: 'CAMBIO_ESTATUS', estatusAnterior: 'PROGRAMADO', estatusNuevo: 'PUBLICADO', transicion: 'PROGRAMADO → PUBLICADO', fechaHora: '13/12/2026 11:20:00', detalle: 'Aprobación y publicación de evento en agenda principal tras validación de recinto y fechas' },
  { idAuditoria: '9044', eventoTexto: '#0120 - EVT-2026-000120 Expo Construcción y Acero Caracas 2026', codigoEvento: 'EVT-2026-000120', nombreEvento: 'Expo Construcción y Acero Caracas 2026', usuarioApp: 'User #12 - Admin Sistema', accion: 'EDITAR', estatusAnterior: 'PROGRAMADO', estatusNuevo: 'PROGRAMADO', transicion: 'Modificación de fechas y aforo', fechaHora: '12/12/2026 16:05:00', detalle: 'Ajuste de horario de cierre y ampliación de cupo máximo a 500 asistentes' },
  { idAuditoria: '9043', eventoTexto: '#0120 - EVT-2026-000120 Expo Construcción y Acero Caracas 2026', codigoEvento: 'EVT-2026-000120', nombreEvento: 'Expo Construcción y Acero Caracas 2026', usuarioApp: 'User #12 - Admin Sistema', accion: 'CREAR', estatusAnterior: 'NULL', estatusNuevo: 'PROGRAMADO', transicion: 'NULL → PROGRAMADO', fechaHora: '10/12/2026 09:45:00', detalle: 'Registro inicial del evento a solicitud del suscriptor Aceros del Sur C.A.' },
  { idAuditoria: '9042', eventoTexto: '#0119 - EVT-2026-000119 Taller Técnico Encofrados Oriente', codigoEvento: 'EVT-2026-000119', nombreEvento: 'Taller Técnico Encofrados Oriente', usuarioApp: 'User #15 - Moderador', accion: 'ELIMINAR_LOGICO', estatusAnterior: 'CANCELADO', estatusNuevo: 'ELIMINADO', transicion: 'CANCELADO → ELIMINADO', fechaHora: '09/12/2026 18:10:00', detalle: 'Inactivación lógica por cancelación definitiva del organizador' },
];

const SEMANAS_CALENDARIO_DEMO = [
  [
    { dia: '', esHoy: false, evento: null },
    { dia: '1', esHoy: false, evento: null },
    { dia: '2', esHoy: false, evento: null },
    { dia: '3', esHoy: false, evento: { id: 'evt-101', categoria: 'webinars', modalidad: 'Virtual', acceso: 'Gratuito', variante: 'blue', icono: '', hora: '15:00', titulo: 'Webinar: Normativa Sísmica', fechaHora: '3 Dic 2026 • 03:00 PM - 05:00 PM', recinto: 'Virtual · Zoom / Plataforma', organizador: 'Suministros Oriente', badgeTipo: 'WEBINAR_TECNICO', vistas: '1,420 vistas', interesados: '284 interesados' } },
    { dia: '4', esHoy: false, evento: null },
    { dia: '5', esHoy: false, evento: null },
    { dia: '6', esHoy: false, evento: null },
  ],
  [
    { dia: '7', esHoy: false, evento: null },
    { dia: '8', esHoy: false, evento: null },
    { dia: '9', esHoy: false, evento: null },
    { dia: '10', esHoy: false, evento: { id: 'evt-102', categoria: 'lanzamientos', modalidad: 'Presencial', acceso: 'Gratuito', variante: 'amber', icono: 'fa fa-clock-o', hora: '14:00', titulo: 'Lanzamiento: Encofrados', fechaHora: '10 Dic 2026 • 02:00 PM - 06:00 PM', recinto: 'Showroom Los Ruices, Caracas', organizador: 'Suministros Oriente', badgeTipo: 'LANZAMIENTO', vistas: '980 vistas', interesados: '165 interesados' } },
    { dia: '11', esHoy: false, evento: null },
    { dia: '12', esHoy: false, evento: null },
    { dia: '13', esHoy: true, evento: null },
  ],
  [
    { dia: '14', esHoy: false, evento: null },
    { dia: '15', esHoy: false, evento: { id: 'evt-103', categoria: 'ferias', modalidad: 'Presencial', acceso: 'Pago', variante: 'teal', icono: 'fa fa-star', hora: '09:00', titulo: 'Expo Construcción y Acero Caracas 2026', fechaHora: '15 - 17 Dic 2026 • 08:00 AM - 06:00 PM', recinto: 'Centro de Convenciones CCCT, Caracas', organizador: 'Aceros del Sur C.A.', badgeTipo: 'FERIA_EXPO', vistas: '4,250 vistas', interesados: '612 interesados' } },
    { dia: '16', esHoy: false, evento: null },
    { dia: '17', esHoy: false, evento: { id: 'evt-104', categoria: 'ferias', modalidad: 'Presencial', acceso: 'Pago', variante: 'teal', icono: 'fa fa-star', hora: '09:00', titulo: 'Expo Construcción Caracas (Cierre)', fechaHora: '17 Dic 2026 • 09:00 AM - 06:00 PM', recinto: 'Centro de Convenciones CCCT, Caracas', organizador: 'Aceros del Sur C.A.', badgeTipo: 'FERIA_EXPO', vistas: '4,250 vistas', interesados: '612 interesados' } },
    { dia: '18', esHoy: false, evento: null },
    { dia: '19', esHoy: false, evento: null },
    { dia: '20', esHoy: false, evento: null },
  ],
  [
    { dia: '21', esHoy: false, evento: { id: 'evt-105', categoria: 'talleres', modalidad: 'Presencial', acceso: 'Gratuito', variante: 'red', icono: 'fa fa-calendar', hora: '08:30', titulo: 'Taller Práctico: Albañilería', fechaHora: '21 Dic 2026 • 08:30 AM - 03:00 PM', recinto: 'Patio Técnico, Guarenas', organizador: 'Constructora Orinoco', badgeTipo: 'TALLER_OBRA', vistas: '760 vistas', interesados: '118 interesados' } },
    { dia: '22', esHoy: false, evento: { id: 'evt-106', categoria: 'congresos', modalidad: 'Híbrido', acceso: 'Pago', variante: 'navy', icono: 'fa fa-star', hora: '09:00', titulo: 'Congreso Concreto Estructural', fechaHora: '22 - 23 Dic 2026 • 09:00 AM - 05:00 PM', recinto: 'Hotel Eurobuilding / Online', organizador: 'Premezcladas Centro', badgeTipo: 'CONGRESO', vistas: '2,180 vistas', interesados: '340 interesados' } },
    { dia: '23', esHoy: false, evento: null },
    { dia: '24', esHoy: false, evento: null },
    { dia: '25', esHoy: false, evento: null },
    { dia: '26', esHoy: false, evento: null },
    { dia: '27', esHoy: false, evento: null },
  ],
  [
    { dia: '28', esHoy: false, evento: null },
    { dia: '29', esHoy: false, evento: null },
    { dia: '30', esHoy: false, evento: null },
    { dia: '31', esHoy: false, evento: null },
    { dia: '', esHoy: false, evento: null },
    { dia: '', esHoy: false, evento: null },
    { dia: '', esHoy: false, evento: null },
  ],
];

function renderCalendarioPublico(req, res) {
  const categoriasFiltro = [
    { clave: 'todos', etiqueta: 'Todos', conteo: 42, activo: true, color: '' },
    { clave: 'ferias', etiqueta: 'Ferias y Exposiciones', conteo: 12, activo: false, color: 'teal' },
    { clave: 'congresos', etiqueta: 'Congresos Técnicos', conteo: 8, activo: false, color: 'navy' },
    { clave: 'webinars', etiqueta: 'Webinars Técnicos', conteo: 11, activo: false, color: 'blue' },
    { clave: 'lanzamientos', etiqueta: 'Lanzamientos', conteo: 6, activo: false, color: 'amber' },
    { clave: 'talleres', etiqueta: 'Talleres en Obra', conteo: 5, activo: false, color: 'red' },
  ];

  const agenda = [
    { id: 'evt-101', categoria: 'webinars', modalidad: 'Virtual', acceso: 'Gratuito', titulo: 'Webinar: Normativa Sísmica en Obras', meta: '10 Dic • Virtual Zoom • Gratis', organizador: 'Suministros Oriente', variante: 'blue' },
    { id: 'evt-106', categoria: 'congresos', modalidad: 'Híbrido', acceso: 'Pago', titulo: 'Congreso Nacional de Concreto Estructural', meta: '22-23 Dic • Híbrido (Eurobuilding) • $45.00', organizador: 'Premezcladas Centro', variante: 'navy' },
    { id: 'evt-105', categoria: 'talleres', modalidad: 'Presencial', acceso: 'Gratuito', titulo: 'Taller Práctico de Acero de Refuerzo', meta: '15 Ene 2027 • En Obra', organizador: 'Constructora Orinoco', variante: 'red' },
  ];

  const eventosMapa = {};
  SEMANAS_CALENDARIO_DEMO.flat().forEach((c) => {
    if (c.evento) eventosMapa[c.evento.id] = c.evento;
  });

  return res.render('paginas/calendario-eventos', {
    title: 'Calendario de Eventos del Sector Construcción | ConstruGuía',
    isCalendario: true,
    categoriasFiltro,
    diasSemana: ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'],
    semanas: SEMANAS_CALENDARIO_DEMO,
    destacado: eventosMapa['evt-103'],
    agenda,
    eventosMapaJson: JSON.stringify(eventosMapa),
  });
}

function renderTiposEvento(req, res) {
  return res.render('cruds/calendario-tipos', {
    title: 'Calendario • Tipos de Evento | ConstruGuía',
    inicial: TIPOS_EVENTO_DEMO[0],
    datosJson: JSON.stringify(TIPOS_EVENTO_DEMO),
  });
}

function renderMaestroEventos(req, res) {
  return res.render('cruds/calendario-eventos', {
    title: 'Calendario • Gestión de Eventos | ConstruGuía',
    inicial: EVENTOS_DEMO[0],
    tipos: TIPOS_EVENTO_DEMO,
    datosJson: JSON.stringify(EVENTOS_DEMO),
  });
}

function renderSuscriptores(req, res) {
  return res.render('cruds/calendario-suscriptores', {
    title: 'Calendario • Suscriptores e Interés | ConstruGuía',
    inicial: SUSCRIPTORES_DEMO[0],
    eventos: EVENTOS_DEMO,
    datosJson: JSON.stringify(SUSCRIPTORES_DEMO),
  });
}

function renderAuditoria(req, res) {
  return res.render('cruds/calendario-auditoria', {
    title: 'Calendario • Auditoría ISO 27000 | ConstruGuía',
    inicial: AUDITORIA_DEMO[0],
    datosJson: JSON.stringify(AUDITORIA_DEMO),
  });
}

module.exports = {
  renderCalendarioPublico,
  renderTiposEvento,
  renderMaestroEventos,
  renderSuscriptores,
  renderAuditoria,
};
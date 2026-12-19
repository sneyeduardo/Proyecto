document.addEventListener('DOMContentLoaded', () => {
  const btnFav = document.getElementById('cgBtnFavoritos');
  const btnNotif = document.getElementById('cgBtnNotificaciones');
  const favDrawer = document.getElementById('cgFavDrawer');
  const favBackdrop = document.getElementById('cgFavBackdrop');
  const favClose = document.getElementById('cgFavClose');
  const notifPopover = document.getElementById('cgNotifPopover');

  const badgeFav = document.getElementById('badgeFavoritos');
  const badgeNotif = document.getElementById('badgeNotificaciones');
  const badgeCarrito = document.getElementById('badgeCarrito');

  if (!btnFav && !btnNotif) return;

  /* ==================== ICONOS SVG PARA PRODUCTOS DEMO ==================== */
  const SVG_THUMBS = {
    cabilla: `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg"><rect width="64" height="64" fill="#eef2f6"/><g stroke="#475569" stroke-width="4" stroke-linecap="round"><line x1="10" y1="52" x2="48" y2="14"/><line x1="16" y1="56" x2="54" y2="18"/><line x1="8" y1="42" x2="38" y2="12"/><line x1="26" y1="56" x2="56" y2="26"/></g><g stroke="#94a3b8" stroke-width="1.5" stroke-dasharray="2 3"><line x1="10" y1="52" x2="48" y2="14"/><line x1="16" y1="56" x2="54" y2="18"/></g></svg>`,
    cemento: `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg"><rect width="64" height="64" fill="#f5f3ef"/><rect x="16" y="10" width="32" height="44" rx="4" fill="#c7b299" stroke="#8c7355" stroke-width="2"/><rect x="20" y="19" width="24" height="14" rx="2" fill="#0b1644"/><text x="32" y="29" text-anchor="middle" fill="#fff" font-size="7" font-family="Arial" font-weight="bold">PORTLAND</text><line x1="21" y1="41" x2="43" y2="41" stroke="#6b563e" stroke-width="2"/></svg>`,
    pvc: `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg"><rect width="64" height="64" fill="#eef2f6"/><rect x="10" y="20" width="38" height="10" rx="5" fill="#cbd5e1" stroke="#64748b" stroke-width="2"/><circle cx="48" cy="25" r="5" fill="#94a3b8" stroke="#475569" stroke-width="2"/><rect x="16" y="34" width="38" height="10" rx="5" fill="#e2e8f0" stroke="#64748b" stroke-width="2"/><circle cx="54" cy="39" r="5" fill="#94a3b8" stroke="#475569" stroke-width="2"/></svg>`,
  };

  /* ==================== DATOS SIMULADOS (FRONT-FIRST) ==================== */
  let favoritos = [
    {
      id: 1,
      lista: 'obra-palos-grandes',
      thumb: SVG_THUMBS.cabilla,
      titulo: 'Cabilla Corrugada 12mm x 6m · SIDOR',
      tienda: 'Ferretería Orinoco C.A.',
      verificado: true,
      disponible: true,
      stockTexto: 'Disponible (450 disp.)',
      usd: 'USD $7.65',
      ves: 'VES 382,50',
      ahorro: '-10% vs $8.50',
      tieneAhorro: true,
      nota: '<strong>Cant: 80</strong> · Nota: Cotizar etapa plomería',
    },
    {
      id: 2,
      lista: 'obra-palos-grandes',
      thumb: SVG_THUMBS.cemento,
      titulo: 'Cemento Portland Tipo I 42.5kg · VENCEMOS',
      tienda: 'Ferretería Orinoco C.A.',
      verificado: true,
      disponible: true,
      stockTexto: 'Disponible (450 disp.)',
      usd: 'USD $7.65',
      ves: 'VES 382,50',
      ahorro: '-10% vs $8.50',
      tieneAhorro: true,
      nota: '<strong>Prioridad:</strong> ALTA',
    },
    {
      id: 3,
      lista: 'obra-palos-grandes',
      thumb: SVG_THUMBS.pvc,
      titulo: 'Tubería PVC Alta Presión 4" x 6m · PAVCO',
      tienda: 'Ferretería Orinoco C.A.',
      verificado: true,
      disponible: true,
      stockTexto: 'Disponible (450 disp.)',
      usd: 'USD $7.65',
      ves: 'VES 382,50',
      ahorro: '-12% vs $8.50',
      tieneAhorro: true,
      nota: '<strong>Cantidad:</strong> 40 und · <strong>Prioridad:</strong> ALTA',
    },
    {
      id: 4,
      lista: 'remodelacion-mercedes',
      thumb: SVG_THUMBS.pvc,
      titulo: 'Luminaria LED Industrial High-Bay 150W',
      tienda: 'ElectroSuministros Caracas C.A.',
      verificado: true,
      disponible: true,
      stockTexto: 'Disponible (85 disp.)',
      usd: 'USD $42.00',
      ves: 'VES 2.100,00',
      ahorro: '-15% vs $49.50',
      tieneAhorro: true,
      nota: '<strong>Cant: 16</strong> · Nota: Iluminación área técnica',
    },
    {
      id: 5,
      lista: 'galpon-guarenas',
      thumb: SVG_THUMBS.cabilla,
      titulo: 'Viga Estructural IPE 200 x 12m',
      tienda: 'Aceros del Sur C.A.',
      verificado: true,
      disponible: false,
      stockTexto: 'Bajo pedido (3 días)',
      usd: 'USD $185.00',
      ves: 'VES 9.250,00',
      ahorro: '',
      tieneAhorro: false,
      nota: '<strong>Cant: 12</strong> · <strong>Prioridad:</strong> MEDIA',
    },
  ];

  let notificaciones = [
    {
      id: 2101,
      emisor: 'Aceros del Sur C.A.',
      emisorTipo: 'JURIDICO',
      categoria: 'SALA_RESPUESTA_PROV',
      grupo: 'sala',
      prioridad: 'ALTA',
      titulo: 'Aceros del Sur C.A. respondió tu solicitud #458',
      mensaje: 'Se envió cotización actualizada para 80 cabillas de 12mm en Caracas.',
      hace: 'Hace 2 min',
      expira: 'Expira 2026-12-18',
      linkTexto: 'Ver solicitud #458',
      linkUrl: '/cruds/pizarra-solicitudes',
      whatsapp: 'https://wa.me/584142209811',
      email: 'mailto:cotizaciones@acerosdelsur.com',
      leida: false,
    },
    {
      id: 2102,
      emisor: 'Sistema ConstruGuía',
      emisorTipo: 'SISTEMA',
      categoria: 'SUSCRIPCION_PLANES',
      grupo: 'sistema',
      prioridad: 'ALTA',
      titulo: 'Campaña Banner PUB-2026-000089 aprobada',
      mensaje: 'Tu campaña publicitaria Gold ya está programada para exhibirse en el carrusel principal.',
      hace: 'Hace 18 min',
      expira: 'Expira 2026-12-25',
      linkTexto: 'Ver mis campañas',
      linkUrl: '/panel/mis-campanas',
      whatsapp: 'https://wa.me/58212979769',
      email: 'mailto:soporte@construguia.com',
      leida: false,
    },
    {
      id: 2103,
      emisor: 'Ferretería Orinoco C.A.',
      emisorTipo: 'JURIDICO',
      categoria: 'ORDEN_DESPACHO',
      grupo: 'sala',
      prioridad: 'MEDIA',
      titulo: 'Orden #9012 confirmada para despacho',
      mensaje: 'Tu pedido de Cemento Portland y Tubería PVC saldrá mañana a las 08:00 AM.',
      hace: 'Hace 1 hora',
      expira: 'Expira 2026-12-20',
      linkTexto: 'Ver orden #9012',
      linkUrl: '/cruds/marketplace',
      whatsapp: 'https://wa.me/584123301122',
      email: 'mailto:ventas@ferreteriaorinoco.com',
      leida: false,
    },
    {
      id: 2104,
      emisor: 'Alertas de Favoritos',
      emisorTipo: 'SISTEMA',
      categoria: 'FAVORITO_BAJA_PRECIO',
      grupo: 'sistema',
      prioridad: 'NORMAL',
      titulo: 'Bajó de precio: Cabilla Corrugada 12mm · SIDOR',
      mensaje: 'Uno de tus productos en "Obra Residencial Los Palos Grandes" bajó 10% hoy.',
      hace: 'Hace 3 horas',
      expira: 'Expira 2026-12-19',
      linkTexto: 'Ver en favoritos',
      linkUrl: '#abrir-favoritos',
      whatsapp: '',
      email: 'mailto:soporte@construguia.com',
      leida: false,
    },
    {
      id: 2105,
      emisor: 'Ing. Carlos Mendoza',
      emisorTipo: 'NATURAL',
      categoria: 'SALA_PREGUNTA_OBRA',
      grupo: 'sala',
      prioridad: 'MEDIA',
      titulo: 'Nueva consulta técnica en Pizarra #461',
      mensaje: 'Solicitan disponibilidad de concreto premezclado f\'c=250 kg/cm² en Chacao.',
      hace: 'Hace 5 horas',
      expira: 'Expira 2026-12-21',
      linkTexto: 'Ver solicitud #461',
      linkUrl: '/cruds/pizarra-solicitudes',
      whatsapp: 'https://wa.me/584145551100',
      email: 'mailto:cmendoza@ingenieria.ve',
      leida: false,
    },
    {
      id: 2106,
      emisor: 'Soporte ConstruGuía',
      emisorTipo: 'SISTEMA',
      categoria: 'TICKET_RESPUESTA',
      grupo: 'sistema',
      prioridad: 'NORMAL',
      titulo: 'Actualización de ticket #CG-2026-0041',
      mensaje: 'El equipo comercial respondió tu consulta sobre actualización a Plan Gold.',
      hace: 'Ayer',
      expira: 'Expira 2026-12-30',
      linkTexto: 'Ver ticket',
      linkUrl: '/cruds/contacto-tickets',
      whatsapp: 'https://wa.me/58212979769',
      email: 'mailto:soporte@construguia.com',
      leida: false,
    },
  ];

  let favFilter = 'all';
  let notifTab = 'all';
  let cartCount = Number(badgeCarrito?.textContent) || 0;

  /* ==================== HELPERS DE APERTURA / CIERRE ==================== */
  const closeFav = () => {
    if (!favDrawer) return;
    favDrawer.hidden = true;
    if (favBackdrop) favBackdrop.hidden = true;
    btnFav?.setAttribute('aria-expanded', 'false');
  };

  const closeNotif = () => {
    if (!notifPopover) return;
    notifPopover.hidden = true;
    btnNotif?.setAttribute('aria-expanded', 'false');
  };

  const openFav = () => {
    closeNotif();
    document.getElementById('cgUserDropdown')?.setAttribute('hidden', '');
    if (!favDrawer) return;
    favDrawer.hidden = false;
    if (favBackdrop) favBackdrop.hidden = false;
    btnFav?.setAttribute('aria-expanded', 'true');
    renderFavoritos();
  };

  const openNotif = () => {
    closeFav();
    document.getElementById('cgUserDropdown')?.setAttribute('hidden', '');
    if (!notifPopover) return;
    notifPopover.hidden = false;
    btnNotif?.setAttribute('aria-expanded', 'true');
    renderNotificaciones();
  };

  /* ==================== RENDER: MIS FAVORITOS ==================== */
  const favListEl = document.getElementById('cgFavItemsList');
  const favSelect = document.getElementById('cgFavListSelect');
  const favSearch = document.getElementById('cgFavSearchInput');
  const favToast = document.getElementById('cgFavToast');

  const showFavToast = (msg) => {
    if (!favToast) return;
    favToast.textContent = msg;
    favToast.hidden = false;
    clearTimeout(showFavToast._t);
    showFavToast._t = setTimeout(() => {
      favToast.hidden = true;
    }, 2400);
  };

  const updateFavBadge = () => {
    if (!badgeFav) return;
    badgeFav.textContent = favoritos.length ? String(favoritos.length) : '';
  };

  const renderFavoritos = () => {
    if (!favListEl) return;
    const lista = favSelect?.value || 'obra-palos-grandes';
    const q = (favSearch?.value || '').trim().toLowerCase();

    const filtrados = favoritos.filter((f) => {
      if (f.lista !== lista) return false;
      if (favFilter === 'savings' && !f.tieneAhorro) return false;
      if (favFilter === 'available' && !f.disponible) return false;
      if (q && !`${f.titulo} ${f.tienda} ${f.nota}`.toLowerCase().includes(q)) return false;
      return true;
    });

    if (!filtrados.length) {
      favListEl.innerHTML = `<div class="cg-panel-empty">No hay productos favoritos con los filtros seleccionados en esta lista.</div>`;
      return;
    }

    favListEl.innerHTML = filtrados
      .map(
        (f) => `
      <article class="cg-fav-card" data-fav-id="${f.id}">
        <div class="cg-fav-card__top">
          <div class="cg-fav-thumb">${f.thumb}</div>
          <div class="cg-fav-info">
            <h3 class="cg-fav-title">${f.titulo}</h3>
            <div class="cg-fav-mid">
              <div class="cg-fav-store-meta">
                <span class="cg-fav-store-name">
                  <i class="fa fa-building-o" aria-hidden="true"></i>
                  <span>${f.tienda}</span>
                  ${f.verificado ? '<i class="fa fa-check-circle cg-fav-verified" title="Proveedor verificado"></i>' : ''}
                </span>
                <span class="cg-fav-stock ${f.disponible ? '' : 'is-low'}">
                  <i class="fa ${f.disponible ? 'fa-check' : 'fa-clock-o'}" aria-hidden="true"></i> ${f.stockTexto}
                </span>
              </div>
              <div class="cg-fav-price-col">
                <span class="cg-fav-price-usd">${f.usd}</span>
                <span class="cg-fav-price-ves">${f.ves}</span>
                ${f.ahorro ? `<span class="cg-fav-saving-pill">${f.ahorro}</span>` : ''}
              </div>
            </div>
          </div>
        </div>
        <div class="cg-fav-note-box">${f.nota}</div>
        <div class="cg-fav-card__actions">
          <button type="button" class="cg-fav-cart-btn" data-fav-action="cart" data-id="${f.id}">Agregar al carrito</button>
          <button type="button" class="cg-fav-heart-btn" data-fav-action="remove" data-id="${f.id}" title="Quitar de favoritos" aria-label="Quitar de favoritos">
            <i class="fa fa-heart-o" aria-hidden="true"></i>
          </button>
        </div>
      </article>`
      )
      .join('');
  };

  /* ==================== RENDER: NOTIFICACIONES ==================== */
  const notifListEl = document.getElementById('cgNotifItemsList');
  const notifUnreadBadge = document.getElementById('cgNotifUnreadBadge');
  const notifMarkAllBtn = document.getElementById('cgNotifMarkAll');

  const updateNotifBadges = () => {
    const unread = notificaciones.filter((n) => !n.leida).length;
    if (badgeNotif) badgeNotif.textContent = unread > 0 ? String(unread) : '';
    if (notifUnreadBadge) notifUnreadBadge.textContent = String(unread);
  };

  const renderNotificaciones = () => {
    if (!notifListEl) return;
    const filtradas = notificaciones.filter((n) => {
      if (notifTab === 'unread') return !n.leida;
      if (notifTab === 'sala') return n.grupo === 'sala';
      return true;
    });

    if (!filtradas.length) {
      notifListEl.innerHTML = `<div class="cg-panel-empty">No tienes notificaciones en esta vista.</div>`;
      return;
    }

    notifListEl.innerHTML = filtradas
      .map((n) => {
        const prioClass = n.prioridad === 'ALTA' ? 'alta' : n.prioridad === 'MEDIA' ? 'media' : 'normal';
        return `
        <article class="cg-notif-item ${n.leida ? '' : 'is-unread'}" data-notif-id="${n.id}">
          <div class="cg-notif-meta">
            <strong>${n.emisor}</strong> · <span>${n.emisorTipo}</span><br>
            <span>${n.categoria}</span>
          </div>
          <span class="cg-notif-priority cg-notif-priority--${prioClass}">${n.prioridad}</span>
          <h3 class="cg-notif-title">${n.titulo}</h3>
          <p class="cg-notif-msg">${n.mensaje}</p>
          <div class="cg-notif-times">
            <span><i class="fa fa-clock-o" aria-hidden="true"></i> ${n.hace}</span>
            <span><i class="fa fa-clock-o" aria-hidden="true"></i> ${n.expira}</span>
          </div>
          <a href="${n.linkUrl}" class="cg-notif-link" data-notif-link="${n.id}">${n.linkTexto}</a>
          <div class="cg-notif-quick-actions">
            <a href="${n.whatsapp || '#'}" target="_blank" rel="noopener" class="cg-notif-qbtn cg-notif-qbtn--wa" title="Contactar por WhatsApp" aria-label="WhatsApp">
              <i class="fa fa-whatsapp" aria-hidden="true"></i>
            </a>
            <a href="${n.email || '#'}" class="cg-notif-qbtn cg-notif-qbtn--mail" title="Enviar correo" aria-label="Correo">
              <i class="fa fa-envelope-o" aria-hidden="true"></i>
            </a>
            <button type="button" class="cg-notif-qbtn cg-notif-qbtn--reply" data-notif-reply="${n.id}" title="Respuesta directa" aria-label="Respuesta directa">
              <i class="fa fa-comment-o" aria-hidden="true"></i>
            </button>
          </div>
          <div class="cg-notif-reply-box" id="cgReplyBox-${n.id}" hidden>
            <input type="text" placeholder="Escribe respuesta rápida...">
            <button type="button" data-send-reply="${n.id}">Enviar</button>
          </div>
        </article>`;
      })
      .join('');
  };

  /* ==================== EVENTOS ==================== */
  btnFav?.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (favDrawer?.hidden) openFav();
    else closeFav();
  });
  const esUsuarioApp =
  btnFav?.dataset.actorTipo === 'USUARIO_APP' ||
  document.body.textContent.includes('Usuario de Aplicación') ||
  window.location.pathname.startsWith('/panel/usuario-app');

if (btnFav && esUsuarioApp) {
  btnFav.classList.add('is-disabled');
  btnFav.setAttribute('aria-disabled', 'true');
  btnFav.title = 'Favoritos no disponible para Usuario de Aplicación';
  if (badgeFav) badgeFav.textContent = '';
}

  btnNotif?.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (notifPopover?.hidden) openNotif();
    else closeNotif();
  });

  favClose?.addEventListener('click', closeFav);
  favBackdrop?.addEventListener('click', closeFav);

  favSelect?.addEventListener('change', renderFavoritos);
  favSearch?.addEventListener('input', renderFavoritos);

  document.querySelectorAll('[data-fav-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-fav-filter]').forEach((b) => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      favFilter = btn.dataset.favFilter;
      renderFavoritos();
    });
  });

  favListEl?.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-fav-action]');
    if (!btn) return;
    const id = Number(btn.dataset.id);
    const item = favoritos.find((f) => f.id === id);
    if (!item) return;

    if (btn.dataset.favAction === 'cart') {
      cartCount += 1;
      if (badgeCarrito) badgeCarrito.textContent = String(cartCount);
      showFavToast(`"${item.titulo}" agregado al carrito.`);
    } else if (btn.dataset.favAction === 'remove') {
      favoritos = favoritos.filter((f) => f.id !== id);
      updateFavBadge();
      renderFavoritos();
      showFavToast('Producto removido de tu lista de favoritos.');
    }
  });

  document.querySelectorAll('[data-notif-tab]').forEach((tab) => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('[data-notif-tab]').forEach((t) => t.classList.remove('is-active'));
      tab.classList.add('is-active');
      notifTab = tab.dataset.notifTab;
      renderNotificaciones();
    });
  });

  notifMarkAllBtn?.addEventListener('click', () => {
    notificaciones = notificaciones.map((n) => ({ ...n, leida: true }));
    updateNotifBadges();
    renderNotificaciones();
  });

  notifListEl?.addEventListener('click', (e) => {
    const replyBtn = e.target.closest('[data-notif-reply]');
    if (replyBtn) {
      const box = document.getElementById(`cgReplyBox-${replyBtn.dataset.notifReply}`);
      if (box) box.hidden = !box.hidden;
      return;
    }

    const sendBtn = e.target.closest('[data-send-reply]');
    if (sendBtn) {
      const id = Number(sendBtn.dataset.sendReply);
      const box = document.getElementById(`cgReplyBox-${id}`);
      const input = box?.querySelector('input');
      if (input && input.value.trim()) {
        const item = notificaciones.find((n) => n.id === id);
        if (item) item.leida = true;
        input.value = '';
        box.hidden = true;
        updateNotifBadges();
        renderNotificaciones();
      }
      return;
    }

    const link = e.target.closest('[data-notif-link]');
    if (link) {
      const id = Number(link.dataset.notifLink);
      const item = notificaciones.find((n) => n.id === id);
      if (item) {
        item.leida = true;
        updateNotifBadges();
      }
      if (link.getAttribute('href') === '#abrir-favoritos') {
        e.preventDefault();
        openFav();
      }
    }
  });

  document.addEventListener('click', (e) => {
    if (notifPopover && !notifPopover.hidden && !notifPopover.contains(e.target) && !btnNotif?.contains(e.target)) {
      closeNotif();
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeFav();
      closeNotif();
    }
  });

  updateFavBadge();
  updateNotifBadges();
});
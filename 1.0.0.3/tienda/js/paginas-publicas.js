document.addEventListener('DOMContentLoaded', () => {
  const main = document.querySelector('.cg-pub-wrapper[data-pagina]');
  if (!main) return;
  const pagina = main.dataset.pagina;

  /* ==================== 1. DIRECTORIOS (A-Z y Paginación) ==================== */
  if (pagina === 'directorio-profesionales' || pagina === 'directorio-proveedores') {
    const form = document.getElementById('dirFilterForm');
    const letraInput = document.getElementById('dirLetraInput');
    const limitInput = document.getElementById('dirLimitInput');
    const pageInput = document.getElementById('dirPageInput');
    const pageSizeSelect = document.getElementById('dirPageSizeSelect');

    if (limitInput && pageSizeSelect) limitInput.value = pageSizeSelect.value;

    document.querySelectorAll('.cg-alpha-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const clicked = btn.dataset.letter;
        letraInput.value = letraInput.value === clicked ? '' : clicked;
        pageInput.value = '1';
        form.submit();
      });
    });

    pageSizeSelect?.addEventListener('change', () => {
      limitInput.value = pageSizeSelect.value;
      pageInput.value = '1';
      form.submit();
    });

    document.querySelectorAll('.cg-page-btn[data-go-page]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.disabled) return;
        pageInput.value = btn.dataset.goPage;
        form.submit();
      });
    });
  }

  /* ==================== 2. FAQ (Buscador, Categorías y Acordeón) ==================== */
  if (pagina === 'faq') {
    const searchInput = document.getElementById('faqSearchInput');
    const catBtns = document.querySelectorAll('.faq-cat-pill');
    const items = document.querySelectorAll('.faq-item');
    const emptyState = document.getElementById('faqEmptyState');
    let activeCat = 'todas';

    const applyFaqFilters = () => {
      const q = (searchInput?.value || '').trim().toLowerCase();
      let visibleCount = 0;

      items.forEach((item) => {
        const matchCat = activeCat === 'todas' || item.dataset.category === activeCat;
        const matchQ = !q || item.textContent.toLowerCase().includes(q);
        const show = matchCat && matchQ;
        item.hidden = !show;
        if (show) visibleCount += 1;
      });

      if (emptyState) emptyState.hidden = visibleCount > 0;
    };

    searchInput?.addEventListener('input', applyFaqFilters);

    catBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        catBtns.forEach((b) => b.classList.remove('is-active'));
        btn.classList.add('is-active');
        activeCat = btn.dataset.category;
        applyFaqFilters();
      });
    });

    items.forEach((item) => {
      const trigger = item.querySelector('.faq-trigger');
      const answer = item.querySelector('.faq-answer');
      const icon = trigger?.querySelector('i');

      trigger?.addEventListener('click', () => {
        const isOpen = item.classList.toggle('is-open');
        trigger.setAttribute('aria-expanded', String(isOpen));
        if (answer) answer.hidden = !isOpen;
        if (icon) {
          icon.classList.toggle('fa-minus', isOpen);
          icon.classList.toggle('fa-plus', !isOpen);
        }
      });
    });
  }

  /* ==================== 3. CONTÁCTANOS (Envío de Ticket) ==================== */
  if (pagina === 'contactanos') {
    const form = document.getElementById('contactRequestForm');
    const feedback = document.getElementById('contactFeedback');
    const submitBtn = document.getElementById('cpSubmitBtn');

    const showMsg = (text, type = 'success') => {
      feedback.textContent = text;
      feedback.className = `cp-feedback is-${type}`;
      feedback.hidden = false;
      feedback.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    };

    form?.addEventListener('submit', async (e) => {
      e.preventDefault();
      submitBtn.disabled = true;
      submitBtn.textContent = 'Enviando solicitud...';

      const payload = {
        nombre_apellido: document.getElementById('cpFullName').value.trim(),
        correo_electronico: document.getElementById('cpEmail').value.trim(),
        telefono_whatsapp: document.getElementById('cpPhone').value.trim(),
        tipo_solicitud_id: document.getElementById('cpRequestType').value,
        asunto: document.getElementById('cpSubject').value.trim(),
        mensaje_detalle: document.getElementById('cpMessage').value.trim(),
      };

      try {
        const res = await fetch('/api/contactanos', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok || !data.ok) throw new Error(data.error || 'No se pudo enviar la solicitud.');

        showMsg(data.mensaje, 'success');
        document.getElementById('cpSubject').value = '';
        document.getElementById('cpMessage').value = '';
      } catch (err) {
        showMsg(err.message, 'error');
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Enviar Solicitud';
      }
    });
  }
});
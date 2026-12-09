document.addEventListener('DOMContentLoaded', () => {
  const wrapper = document.querySelector('[data-pub-modulo]');
  if (!wrapper) return;

  const modulo = wrapper.dataset.pubModulo;
  const tbody = document.getElementById('pubTableBody');
  const searchInput = document.getElementById('pubSearchInput');
  const feedback = document.getElementById('pubFeedback');
  const summary = document.getElementById('pubCountSummary');
  const filterBtns = document.querySelectorAll('[data-pub-filter]');
  const btnNew = document.getElementById('btnPubNew');
  const btnSaveTop = document.getElementById('btnPubSave');
  const btnDeleteTop = document.getElementById('btnPubDelete');

  let items = Array.isArray(window.__PUB_INITIAL__) ? [...window.__PUB_INITIAL__] : [];
  let activeFilter = 'ALL';

  const esc = (s) =>
    String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const showFeedback = (msg, type = 'success') => {
    if (!feedback) return;
    feedback.textContent = msg;
    feedback.className = `cg-crud-feedback is-${type}`;
    feedback.hidden = false;
  };

  const mapVariant = (est = '') => {
    const s = est.toUpperCase();
    if (s === 'ACTIVA' || s === 'ACTIVO') return 'activa';
    if (s === 'PROGRAMADA') return 'programada';
    if (s.includes('PENDIENTE')) return 'pendiente';
    if (s === 'RECHAZADA') return 'rechazada';
    return 'finalizada';
  };

  /* ===================== 1. CAMPAÑAS PUBLICITARIAS ===================== */
  if (modulo === 'banner-campanas') {
    const form = document.getElementById('bannerCampanaForm');
    const idHidden = document.getElementById('bcIdHidden');
    let selectedTipo = 'IMAGEN';

    const updatePreview = () => {
      document.getElementById('bcPreviewTipo').textContent = `${selectedTipo} · ${document.getElementById('bcTiempo').value || 6}s`;
      document.getElementById('bcPreviewTitular').textContent = document.getElementById('bcTitular').value || 'TITULAR DEL BANNER';
      document.getElementById('bcPreviewSub').textContent = document.getElementById('bcSubtitular').value || 'Subtítulo de la campaña';
      document.getElementById('bcPreviewCta').textContent = document.getElementById('bcCta').value || 'Ver más';
    };

    const setTipoArchivo = (tipo) => {
      selectedTipo = tipo;
      document.querySelectorAll('[data-media-type]').forEach((b) => {
        b.classList.toggle('is-active', b.dataset.mediaType === tipo);
      });
      updatePreview();
    };

    document.querySelectorAll('[data-media-type]').forEach((btn) => {
      btn.addEventListener('click', () => setTipoArchivo(btn.dataset.mediaType));
    });
    ['bcTitular', 'bcSubtitular', 'bcCta', 'bcTiempo'].forEach((id) => {
      document.getElementById(id)?.addEventListener('input', updatePreview);
    });

    const loadToForm = (c) => {
      idHidden.value = c.id;
      document.getElementById('bcIdDisplay').value = `#${c.id}`;
      document.getElementById('bcCodigo').value = c.codigo;
      document.getElementById('bcActor').value = c.actorTexto;
      document.getElementById('bcSuscripcionInfo').textContent = c.suscripcionTexto;
      document.getElementById('bcNombre').value = c.nombreCampana;
      document.getElementById('bcTitular').value = c.titularOverlay;
      document.getElementById('bcSubtitular').value = c.subtitularOverlay;
      document.getElementById('bcCta').value = c.textoBotonCta;
      document.getElementById('bcUrlDestino').value = c.urlDestino;
      document.getElementById('bcNuevaPestana').checked = Boolean(c.abrirNuevaPestana);
      document.getElementById('bcTiempo').value = c.tiempoExposicion;
      document.getElementById('bcUrlDesktop').value = c.urlDesktop;
      document.getElementById('bcUrlMovil').value = c.urlMovil;
      document.getElementById('bcMime').value = c.mimeType;
      document.getElementById('bcPeso').value = c.pesoArchivo;
      document.getElementById('bcDesde').value = c.fechaDesde;
      document.getElementById('bcHasta').value = c.fechaHasta;
      document.getElementById('bcEstatus').value = c.estatus;
      document.getElementById('bcModerador').value = c.moderadorId;
      document.getElementById('bcFechaMod').value = c.fechaModeracion;
      setTipoArchivo(c.tipoArchivo || 'IMAGEN');
    };

    const resetForm = () => {
      form.reset();
      idHidden.value = '';
      const nextNum = String(Math.max(94, ...items.map((x) => Number(x.id) || 0)) + 1).padStart(4, '0');
      document.getElementById('bcIdDisplay').value = `#${nextNum}`;
      document.getElementById('bcCodigo').value = `PUB-2026-00${nextNum}`;
      document.getElementById('bcEstatus').value = 'PENDIENTE_APROBACION';
      setTipoArchivo('IMAGEN');
      showFeedback('Formulario listo para registrar una nueva campaña publicitaria.');
    };

    const render = () => {
      const q = (searchInput?.value || '').trim().toLowerCase();
      const filtered = items.filter((c) => {
        const matchTab = activeFilter === 'ALL' || c.estatus === activeFilter;
        const matchQ = !q || `${c.id} ${c.codigo} ${c.anunciante} ${c.nombreCampana}`.toLowerCase().includes(q);
        return matchTab && matchQ;
      });

      tbody.innerHTML = filtered
        .map((c) => `
          <tr>
            <td class="cg-col-id">
              <strong>#${esc(c.id)}</strong><br>
              <span class="cg-mono">${esc(c.codigo)}</span><br>
              <small class="cg-muted">${esc(c.anunciante)}</small>
            </td>
            <td>
              <strong>${esc(c.nombreCampana)}</strong><br>
              <small class="cg-muted">${esc(c.vigencia)}</small><br>
              <small class="cg-muted">${esc(c.especificacion)}</small>
            </td>
            <td>
              <small>${esc(c.impresionesTexto)}</small><br>
              <small>${esc(c.clicsTexto)}</small><br>
              <span class="bc-badge bc-badge--${mapVariant(c.estatus)}">${esc(c.estatus)}</span>
            </td>
            <td class="th-center">
              <div class="cg-row-actions">
                <button type="button" class="cg-action-btn" data-action="edit" data-id="${esc(c.id)}"><i class="fa fa-pencil-square-o"></i><span>Editar</span></button>
                <button type="button" class="cg-action-btn" data-action="toggle" data-id="${esc(c.id)}"><i class="fa ${c.estatus === 'ACTIVA' ? 'fa-pause-circle-o' : 'fa-play-circle-o'}"></i><span>${c.estatus === 'ACTIVA' ? 'Pausar' : 'Activar'}</span></button>
                <button type="button" class="cg-action-btn" data-action="delete" data-id="${esc(c.id)}"><i class="fa fa-trash-o"></i><span>Eliminar</span></button>
              </div>
            </td>
          </tr>`)
        .join('') || '<tr><td colspan="4" class="th-center"><small class="cg-muted">Sin campañas para este filtro.</small></td></tr>';

      if (summary) summary.textContent = `Mostrando ${filtered.length} de ${items.length} campañas (Modo Front Demo)`;
    };

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const nombre = document.getElementById('bcNombre').value.trim();
      const urlDestino = document.getElementById('bcUrlDestino').value.trim();
      if (!nombre || !urlDestino) {
        return showFeedback('Completa el Nombre Comercial y la URL Destino.', 'error');
      }

      const actorTexto = document.getElementById('bcActor').value;
      const anunciante = actorTexto.split('·')[1]?.split('(')[0]?.trim() || actorTexto;
      const editingId = idHidden.value.trim();
      const tiempo = Number(document.getElementById('bcTiempo').value) || 6;
      const mime = document.getElementById('bcMime').value.trim() || 'image/webp';
      const estatus = document.getElementById('bcEstatus').value;

      const record = {
        id: editingId || document.getElementById('bcIdDisplay').value.replace('#', ''),
        codigo: document.getElementById('bcCodigo').value,
        actorTexto,
        suscripcionTexto: document.getElementById('bcSuscripcionInfo').textContent,
        anunciante,
        nombreCampana: nombre,
        titularOverlay: document.getElementById('bcTitular').value.trim(),
        subtitularOverlay: document.getElementById('bcSubtitular').value.trim(),
        textoBotonCta: document.getElementById('bcCta').value.trim() || 'Ver más',
        urlDestino,
        abrirNuevaPestana: document.getElementById('bcNuevaPestana').checked,
        tipoArchivo: selectedTipo,
        tiempoExposicion: tiempo,
        urlDesktop: document.getElementById('bcUrlDesktop').value.trim(),
        urlMovil: document.getElementById('bcUrlMovil').value.trim(),
        mimeType: mime,
        pesoArchivo: document.getElementById('bcPeso').value || '120 KB',
        fechaDesde: document.getElementById('bcDesde').value,
        fechaHasta: document.getElementById('bcHasta').value,
        vigencia: `${(document.getElementById('bcDesde').value || '').slice(0, 10)} al ${(document.getElementById('bcHasta').value || '').slice(0, 10)}`,
        especificacion: `${tiempo} seg · ${selectedTipo} (${mime})`,
        impresionesTexto: 'Impresiones: 0',
        clicsTexto: 'Clics: 0',
        estatus,
        estatusVariante: mapVariant(estatus),
        moderadorId: document.getElementById('bcModerador').value || 'User #12 · Admin Sistema',
        fechaModeracion: document.getElementById('bcFechaMod').value || 'Hoy',
      };

      const idx = items.findIndex((x) => x.id === editingId);
      if (idx >= 0) {
        record.impresionesTexto = items[idx].impresionesTexto;
        record.clicsTexto = items[idx].clicsTexto;
        items[idx] = record;
        showFeedback(`Campaña #${record.id} actualizada en vista previa.`);
      } else {
        items.unshift(record);
        idHidden.value = record.id;
        showFeedback(`Campaña ${record.codigo} creada en vista previa.`);
      }
      render();
    });

    tbody.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-action]');
      if (!btn) return;
      const { action, id } = btn.dataset;
      const item = items.find((x) => x.id === id);
      if (!item) return;

      if (action === 'edit') {
        loadToForm(item);
        showFeedback(`Editando campaña #${item.id} (${item.codigo}).`);
      } else if (action === 'toggle') {
        item.estatus = item.estatus === 'ACTIVA' ? 'PAUSADA_ACTOR' : 'ACTIVA';
        item.estatusVariante = mapVariant(item.estatus);
        showFeedback(`Campaña #${item.id} cambiada a ${item.estatus}.`);
        render();
      } else if (action === 'delete') {
        if (!confirm(`¿Eliminar campaña #${item.id} de la vista previa?`)) return;
        items = items.filter((x) => x.id !== id);
        if (idHidden.value === id) resetForm();
        showFeedback(`Campaña #${id} eliminada.`);
        render();
      }
    });

    btnNew?.addEventListener('click', resetForm);
    btnSaveTop?.addEventListener('click', () => form.requestSubmit());
    btnDeleteTop?.addEventListener('click', () => {
      const id = idHidden.value;
      if (!id || !confirm(`¿Eliminar campaña #${id}?`)) return;
      items = items.filter((x) => x.id !== id);
      resetForm();
      render();
    });

    searchInput?.addEventListener('input', render);
    filterBtns.forEach((b) => b.addEventListener('click', () => {
      filterBtns.forEach((x) => x.classList.remove('is-active'));
      b.classList.add('is-active');
      activeFilter = b.dataset.pubFilter;
      render();
    }));

    render();
    updatePreview();
  }

  /* ===================== 2. PROGRAMACIÓN HORARIA ===================== */
  if (modulo === 'banner-programacion') {
    const form = document.getElementById('bannerProgForm');
    const idHidden = document.getElementById('bpIdHidden');
    const DIAS = { '1': '1 - Lunes', '2': '2 - Martes', '3': '3 - Miércoles', '4': '4 - Jueves', '5': '5 - Viernes', '6': '6 - Sábado', '7': '7 - Domingo' };

    const loadToForm = (f) => {
      idHidden.value = f.id;
      document.getElementById('bpIdDisplay').value = `#${f.id}`;
      document.getElementById('bpCampana').value = f.codigo;
      document.getElementById('bpDia').value = f.diaNumero;
      document.getElementById('bpEstatus').value = f.estatus;
      document.getElementById('bpHoraInicio').value = f.horaInicio;
      document.getElementById('bpHoraFin').value = f.horaFin;
      document.getElementById('bpCreado').value = f.creadoEn;
    };

    const resetForm = () => {
      form.reset();
      idHidden.value = '';
      const nextId = String(Math.max(305, ...items.map((x) => Number(x.id) || 0)) + 1);
      document.getElementById('bpIdDisplay').value = `#${nextId}`;
      document.getElementById('bpHoraInicio').value = '08:00:00';
      document.getElementById('bpHoraFin').value = '18:00:00';
      document.getElementById('bpCreado').value = 'Nuevo registro';
      showFeedback('Formulario listo para registrar una nueva franja horaria.');
    };

    const render = () => {
      const q = (searchInput?.value || '').trim().toLowerCase();
      const filtered = items.filter((f) => {
        const matchTab = activeFilter === 'ALL' || f.estatus === activeFilter;
        const matchQ = !q || `${f.id} ${f.codigo} ${f.nombreCampana} ${f.diaSemana} ${f.horaInicio} ${f.horaFin}`.toLowerCase().includes(q);
        return matchTab && matchQ;
      });

      tbody.innerHTML = filtered
        .map((f) => `
          <tr>
            <td class="cg-col-id">#${esc(f.id)}</td>
            <td>
              <span class="cg-mono">${esc(f.codigo)}</span><br>
              <strong>${esc(f.nombreCampana)}</strong><br>
              <small class="cg-muted">${esc(f.anunciante)}</small>
            </td>
            <td><strong>${esc(f.diaSemana)}</strong></td>
            <td class="cg-mono">${esc(f.horaInicio)} – ${esc(f.horaFin)}</td>
            <td class="th-center"><span class="bc-badge bc-badge--${mapVariant(f.estatus)}">${esc(f.estatus)}</span></td>
            <td class="th-center">
              <div class="cg-row-actions">
                <button type="button" class="cg-action-btn" data-action="edit" data-id="${esc(f.id)}"><i class="fa fa-pencil-square-o"></i><span>Editar</span></button>
                <button type="button" class="cg-action-btn" data-action="toggle" data-id="${esc(f.id)}"><i class="fa ${f.estatus === 'ACTIVO' ? 'fa-pause-circle-o' : 'fa-play-circle-o'}"></i><span>${f.estatus === 'ACTIVO' ? 'Pausar' : 'Activar'}</span></button>
                <button type="button" class="cg-action-btn" data-action="delete" data-id="${esc(f.id)}"><i class="fa fa-trash-o"></i><span>Eliminar</span></button>
              </div>
            </td>
          </tr>`)
        .join('') || '<tr><td colspan="6" class="th-center"><small class="cg-muted">Sin franjas horarias para este filtro.</small></td></tr>';

      if (summary) summary.textContent = `Mostrando ${filtered.length} de ${items.length} franjas horarias (Modo Front Demo)`;
    };

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const hi = document.getElementById('bpHoraInicio').value;
      const hf = document.getElementById('bpHoraFin').value;
      if (!hi || !hf || hf <= hi) {
        return showFeedback('La Hora Fin debe ser mayor a la Hora Inicio.', 'error');
      }

      const sel = document.getElementById('bpCampana');
      const codigo = sel.value;
      const label = sel.selectedOptions[0]?.textContent || codigo;
      const nombreCampana = label.split(' - ')[1]?.split(' (')[0] || label;
      const anunciante = label.match(/\(([^)]+)\)$/)?.[1] || 'Anunciante';
      const diaNumero = document.getElementById('bpDia').value;
      const estatus = document.getElementById('bpEstatus').value;
      const editingId = idHidden.value.trim();

      const record = {
        id: editingId || document.getElementById('bpIdDisplay').value.replace('#', ''),
        codigo,
        nombreCampana,
        anunciante,
        diaNumero,
        diaSemana: DIAS[diaNumero],
        horaInicio: hi.length === 5 ? `${hi}:00` : hi,
        horaFin: hf.length === 5 ? `${hf}:00` : hf,
        estatus,
        estatusVariante: mapVariant(estatus),
        creadoEn: document.getElementById('bpCreado').value || 'Hoy',
      };

      const idx = items.findIndex((x) => x.id === editingId);
      if (idx >= 0) {
        items[idx] = record;
        showFeedback(`Franja #${record.id} actualizada en vista previa.`);
      } else {
        items.unshift(record);
        idHidden.value = record.id;
        showFeedback(`Franja horaria #${record.id} registrada en vista previa.`);
      }
      render();
    });

    tbody.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-action]');
      if (!btn) return;
      const { action, id } = btn.dataset;
      const item = items.find((x) => x.id === id);
      if (!item) return;

      if (action === 'edit') {
        loadToForm(item);
        showFeedback(`Editando franja #${item.id}.`);
      } else if (action === 'toggle') {
        item.estatus = item.estatus === 'ACTIVO' ? 'INACTIVO' : 'ACTIVO';
        item.estatusVariante = mapVariant(item.estatus);
        showFeedback(`Franja #${item.id} marcada como ${item.estatus}.`);
        render();
      } else if (action === 'delete') {
        if (!confirm(`¿Eliminar franja horaria #${item.id}?`)) return;
        items = items.filter((x) => x.id !== id);
        if (idHidden.value === id) resetForm();
        showFeedback(`Franja #${id} eliminada.`);
        render();
      }
    });

    btnNew?.addEventListener('click', resetForm);
    btnSaveTop?.addEventListener('click', () => form.requestSubmit());
    btnDeleteTop?.addEventListener('click', () => {
      const id = idHidden.value;
      if (!id || !confirm(`¿Eliminar franja #${id}?`)) return;
      items = items.filter((x) => x.id !== id);
      resetForm();
      render();
    });

    searchInput?.addEventListener('input', render);
    filterBtns.forEach((b) => b.addEventListener('click', () => {
      filterBtns.forEach((x) => x.classList.remove('is-active'));
      b.classList.add('is-active');
      activeFilter = b.dataset.pubFilter;
      render();
    }));

    render();
  }
});
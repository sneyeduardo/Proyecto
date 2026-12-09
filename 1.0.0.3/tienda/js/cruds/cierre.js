document.addEventListener('DOMContentLoaded', () => {
  const wrapper = document.querySelector('.cg-crud-wrapper[data-modulo]');
  if (!wrapper) return;

  const modulo = wrapper.dataset.modulo;
  const feedback = document.getElementById('crudFeedback');
  const tbody = document.getElementById('cierreTableBody');
  const searchInput = document.getElementById('searchInput');
  const segBtns = document.querySelectorAll('.cg-seg-btn');
  const btnNew = document.getElementById('btnCrudNew');
  const btnSaveTop = document.getElementById('btnCrudSave');
  const btnDeleteTop = document.getElementById('btnCrudDelete');

  let activeFilter = 'ALL';
  let cache = [];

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

  const apiFetch = async (url, options = {}) => {
    const res = await fetch(url, {
      headers: { 'Content-Type': 'application/json' },
      ...options,
    });
    const data = await res.json();
    if (!res.ok || !data.ok) throw new Error(data.error || 'Error en la operación.');
    return data;
  };

  const applyFilters = () => {
    const q = (searchInput?.value || '').trim().toLowerCase();
    tbody?.querySelectorAll('tr').forEach((tr) => {
      const matchQ = !q || tr.textContent.toLowerCase().includes(q);
      let matchTab = true;
      if (activeFilter !== 'ALL') {
        if (activeFilter === 'KYB') matchTab = tr.dataset.kyb === '1';
        else if (activeFilter === 'ANUNCIANTE') matchTab = tr.dataset.anu === '1';
        else if (activeFilter === 'REVISION') matchTab = ['EN_REVISION_TECNICA', 'EN_REVISION_ADMIN', 'PENDIENTE_RESPUESTA_USUARIO'].includes(tr.dataset.status);
        else if (activeFilter === 'CERRADOS') matchTab = tr.dataset.cerrado === '1';
        else matchTab = tr.dataset.status === activeFilter;
      }
      tr.hidden = !(matchQ && matchTab);
    });
  };

  searchInput?.addEventListener('input', applyFilters);
  segBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      segBtns.forEach((b) => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      activeFilter = btn.dataset.statusFilter;
      applyFilters();
    });
  });

  /* ===================== 1. PERSONAS JURÍDICAS ===================== */
  if (modulo === 'personas-juridicas') {
    const form = document.getElementById('juridicoForm');
    const idHidden = document.getElementById('jurActorId');
    const idDisplay = document.getElementById('jurActorDisplay');
    const catSel = document.getElementById('jurCategoria');
    const subSel = document.getElementById('jurSub1');
    const paisSel = document.getElementById('jurPais');
    const estSel = document.getElementById('jurEstado');
    const munSel = document.getElementById('jurMunicipio');
    const kybToggle = document.getElementById('jurKyb');
    const anuToggle = document.getElementById('jurAnunciante');
    const anuBox = document.getElementById('jurAnuBox');

    const syncToggles = () => {
      document.getElementById('jurKybText').textContent = kybToggle.checked ? 'Verificado' : 'Pendiente';
      document.getElementById('jurAnuText').textContent = anuToggle.checked ? 'Sí' : 'No';
      anuBox.hidden = !anuToggle.checked;
    };
    kybToggle.addEventListener('change', syncToggles);
    anuToggle.addEventListener('change', syncToggles);

    const filterSub = (keep = '') => {
      const cat = catSel.value;
      Array.from(subSel.options).forEach((o) => {
        if (!o.value) return;
        o.hidden = Boolean(cat && o.dataset.cat !== cat);
      });
      if (keep) subSel.value = keep;
      else if (subSel.selectedOptions[0]?.hidden) subSel.value = '';
    };

    const filterEstados = (keep = '') => {
      const pais = paisSel.value;
      Array.from(estSel.options).forEach((o) => {
        if (!o.value) return;
        o.hidden = Boolean(pais && o.dataset.pais !== pais);
      });
      if (keep) estSel.value = keep;
      else if (estSel.selectedOptions[0]?.hidden) estSel.value = '';
    };

    const filterMunicipios = (keep = '') => {
      const est = estSel.value;
      Array.from(munSel.options).forEach((o) => {
        if (!o.value) return;
        o.hidden = Boolean(est && o.dataset.estado !== est);
      });
      if (keep) munSel.value = keep;
      else if (munSel.selectedOptions[0]?.hidden) munSel.value = '';
    };

    catSel.addEventListener('change', () => filterSub());
    paisSel.addEventListener('change', () => { filterEstados(); filterMunicipios(); });
    estSel.addEventListener('change', () => filterMunicipios());

    const reset = () => {
      form.reset();
      idHidden.value = '';
      idDisplay.value = 'Automático';
      kybToggle.checked = false;
      anuToggle.checked = false;
      btnDeleteTop.disabled = true;
      syncToggles();
      filterSub();
      filterEstados();
      filterMunicipios();
    };

    const reload = async () => {
      const { registros } = await apiFetch('/api/cruds/personas-juridicas');
      cache = registros;
      tbody.innerHTML = registros
        .map((r) => `
          <tr data-status="${esc(r.estado_comercial)}" data-kyb="${r.verificado_bool ? '1' : '0'}" data-anu="${r.anunciante_bool ? '1' : '0'}">
            <td class="cg-col-id">#${r.actor_id}<br><small class="cg-muted">${esc(r.tipo_identificacion)}-${esc(r.numero_identificacion)}</small></td>
            <td><strong>${esc(r.razon_social)}</strong><br><small class="cg-muted">${esc(r.tag_seo1 || '')} • ${esc(r.categoria_nombre || '')}</small></td>
            <td><small>${esc(r.estado_nombre || '')}, ${esc(r.municipio_nombre || '')}</small><br><small class="cg-muted">${esc(r.telefono_corporativo || '')}</small></td>
            <td class="th-center">
              <span class="cg-badge badge-${esc(r.estado_slug)}">${esc(r.estado_comercial)}</span><br>
              <small class="cg-muted">${r.verificado_bool ? '✓ KYB' : 'Sin KYB'}${r.anunciante_bool ? ' • Anunciante' : ''}</small>
            </td>
            <td class="th-center">
              <div class="cg-row-actions">
                <button type="button" class="cg-action-btn" data-action="edit" data-id="${r.actor_id}"><i class="fa fa-pencil-square-o"></i><span>Editar</span></button>
                <button type="button" class="cg-action-btn" data-action="toggle-kyb" data-id="${r.actor_id}" data-kyb="${r.verificado_bool ? '1' : '0'}"><i class="fa fa-check-circle-o"></i><span>${r.verificado_bool ? 'Quitar KYB' : 'Verificar'}</span></button>
                <button type="button" class="cg-action-btn" data-action="delete" data-id="${r.actor_id}"><i class="fa fa-trash-o"></i><span>Eliminar</span></button>
              </div>
            </td>
          </tr>`)
        .join('');
      applyFilters();
    };

    reload().catch(() => {});
    btnNew?.addEventListener('click', reset);
    btnSaveTop?.addEventListener('click', () => form.requestSubmit());

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const editing = idHidden.value.trim();
      const payload = {
        tipo_identificacion: document.getElementById('jurTipoId').value,
        numero_identificacion: document.getElementById('jurNumId').value.trim(),
        razon_social: document.getElementById('jurRazon').value.trim(),
        nombre_comercial: document.getElementById('jurComercial').value.trim(),
        telefono_corporativo: document.getElementById('jurTelefono').value.trim(),
        correo_e: document.getElementById('jurCorreo').value.trim(),
        tipo_comercio_id: document.getElementById('jurTipoComercio').value,
        categoria_id: catSel.value,
        subespecialidad1_id: subSel.value,
        pais_id: paisSel.value,
        estado_id: estSel.value,
        municipio_id: munSel.value,
        zona_cobertura_id: document.getElementById('jurZona').value || null,
        direccion_oficina: document.getElementById('jurDireccion').value.trim(),
        tag_seo1: document.getElementById('jurTag1').value.trim(),
        tag_seo2: document.getElementById('jurTag2').value.trim(),
        sector_construccion: document.getElementById('jurSector').value.trim(),
        sitio_web: document.getElementById('jurWeb').value.trim(),
        id_ig: document.getElementById('jurIg').value.trim(),
        id_linkedin: document.getElementById('jurLinkedin').value.trim(),
        resena_corp: document.getElementById('jurResena').value.trim(),
        estado_comercial: document.getElementById('jurEstadoCom').value,
        verificado_kyb: kybToggle.checked,
        anunciante: anuToggle.checked,
        anu_tipo_emp_id: document.getElementById('jurAnuTipo').value || null,
        anu_ano_fund: document.getElementById('jurAnuFund').value || null,
        anu_ano_func: document.getElementById('jurAnuFunc').value || null,
        anu_certificaciones: document.getElementById('jurAnuCert').value.trim(),
        anu_persona_contacto: document.getElementById('jurAnuContacto').value.trim(),
        anu_modalidad_aten: document.getElementById('jurAnuModalidad').value || null,
        anu_hora_aten_desde: document.getElementById('jurAnuDesde').value || null,
        anu_hora_aten_hasta: document.getElementById('jurAnuHasta').value || null,
      };

      try {
        const res = await apiFetch(editing ? `/api/cruds/personas-juridicas/${editing}` : '/api/cruds/personas-juridicas', {
          method: editing ? 'PUT' : 'POST',
          body: JSON.stringify(payload),
        });
        showFeedback(res.mensaje);
        reset();
        await reload();
      } catch (err) { showFeedback(err.message, 'error'); }
    });

    tbody.addEventListener('click', async (e) => {
      const btn = e.target.closest('button[data-action]');
      if (!btn) return;
      const { action, id } = btn.dataset;

      if (action === 'edit') {
        const r = cache.find((x) => String(x.actor_id) === id);
        if (!r) return;
        idHidden.value = r.actor_id;
        idDisplay.value = `#${r.actor_id}`;
        document.getElementById('jurTipoId').value = r.tipo_identificacion;
        document.getElementById('jurNumId').value = r.numero_identificacion;
        document.getElementById('jurRazon').value = r.razon_social;
        document.getElementById('jurComercial').value = r.nombre_comercial || '';
        document.getElementById('jurTelefono').value = r.telefono_corporativo || '';
        document.getElementById('jurCorreo').value = r.correo_e || '';
        document.getElementById('jurTipoComercio').value = r.tipo_comercio_id || '';
        catSel.value = r.categoria_id || '';
        filterSub(String(r.subespecialidad1_id || ''));
        paisSel.value = r.pais_id || '';
        filterEstados(String(r.estado_id || ''));
        filterMunicipios(String(r.municipio_id || ''));
        document.getElementById('jurZona').value = r.zona_cobertura_id || '';
        document.getElementById('jurDireccion').value = r.direccion_oficina || '';
        document.getElementById('jurTag1').value = r.tag_seo1 || '';
        document.getElementById('jurTag2').value = r.tag_seo2 || '';
        document.getElementById('jurSector').value = r.sector_construccion || '';
        document.getElementById('jurWeb').value = r.sitio_web || '';
        document.getElementById('jurIg').value = r.id_ig || '';
        document.getElementById('jurLinkedin').value = r.id_linkedin || '';
        document.getElementById('jurResena').value = r.resena_corp || '';
        document.getElementById('jurEstadoCom').value = r.estado_comercial || 'ACTIVO';
        kybToggle.checked = Boolean(r.verificado_bool);
        anuToggle.checked = Boolean(r.anunciante_bool);
        document.getElementById('jurAnuTipo').value = r.anu_tipo_emp_id || '';
        document.getElementById('jurAnuFund').value = r.anu_ano_fund || '';
        document.getElementById('jurAnuFunc').value = r.anu_ano_func || '';
        document.getElementById('jurAnuCert').value = r.anu_certificaciones || '';
        document.getElementById('jurAnuContacto').value = r.anu_persona_contacto || '';
        document.getElementById('jurAnuModalidad').value = r.anu_modalidad_aten || '';
        document.getElementById('jurAnuDesde').value = r.hora_desde_corto || '';
        document.getElementById('jurAnuHasta').value = r.hora_hasta_corto || '';
        btnDeleteTop.disabled = false;
        syncToggles();
      } else if (action === 'toggle-kyb') {
        const nextKyb = btn.dataset.kyb !== '1';
        try {
          const res = await apiFetch(`/api/cruds/personas-juridicas/${id}/kyb`, {
            method: 'PATCH',
            body: JSON.stringify({ verificado_kyb: nextKyb }),
          });
          showFeedback(res.mensaje);
          await reload();
        } catch (err) { showFeedback(err.message, 'error'); }
      } else if (action === 'delete') {
        if (!confirm(`¿Eliminar empresa Actor #${id}?`)) return;
        try {
          const res = await apiFetch(`/api/cruds/personas-juridicas/${id}`, { method: 'DELETE' });
          showFeedback(res.mensaje);
          if (idHidden.value === id) reset();
          await reload();
        } catch (err) { showFeedback(err.message, 'error'); }
      }
    });

    btnDeleteTop?.addEventListener('click', async () => {
      if (!idHidden.value || !confirm(`¿Eliminar empresa Actor #${idHidden.value}?`)) return;
      try {
        const res = await apiFetch(`/api/cruds/personas-juridicas/${idHidden.value}`, { method: 'DELETE' });
        showFeedback(res.mensaje);
        reset();
        await reload();
      } catch (err) { showFeedback(err.message, 'error'); }
    });
  }

  /* ===================== 2. TICKETS DE CONTÁCTANOS ===================== */
  if (modulo === 'contacto-tickets') {
    const updateForm = document.getElementById('ticketUpdateForm');
    const replyForm = document.getElementById('ticketReplyForm');
    const idHidden = document.getElementById('tkIdHidden');
    const btnSave = document.getElementById('btnSaveTicket');
    const btnReply = document.getElementById('btnSendReply');
    const threadBox = document.getElementById('tkThreadBox');
    const btnRefresh = document.getElementById('btnRefreshTickets');

    const loadThread = async (ticketId) => {
      try {
        const { mensajes } = await apiFetch(`/api/cruds/contacto-tickets/${ticketId}/seguimiento`);
        if (!mensajes.length) {
          threadBox.innerHTML = '<small class="cg-muted">Sin seguimientos registrados todavía.</small>';
          return;
        }
        threadBox.innerHTML = mensajes
          .map((m) => `
            <div class="cg-thread-item">
              <div class="cg-thread-head">
                <strong>${esc(m.origen_mensaje)}</strong> • ${esc(m.tipo_interaccion)}
                <span>${esc(m.creado_fmt)}</span>
              </div>
              <div class="cg-thread-body">${esc(m.mensaje_respuesta)}</div>
            </div>`)
          .join('');
      } catch {
        threadBox.innerHTML = '<small class="cg-muted">No se pudo cargar el historial.</small>';
      }
    };

    const loadTicket = async (r) => {
      idHidden.value = r.solicitud_id;
      document.getElementById('tkCodigo').value = `${r.codigo_ticket} (SLA: ${r.sla_fmt})`;
      document.getElementById('tkArea').value = `${r.tipo_solicitud_nombre} • ${r.area_responsable}`;
      document.getElementById('tkRemitente').value = `${r.remitente_nombre} • ${r.remitente_correo || '-'}${r.remitente_telefono ? ` • ${r.remitente_telefono}` : ''}`;
      document.getElementById('tkAsunto').value = r.asunto;
      document.getElementById('tkDetalle').value = r.mensaje_detalle;
      document.getElementById('tkEstado').value = r.estado_ticket;
      document.getElementById('tkPrioridad').value = r.prioridad;
      document.getElementById('tkAgente').value = r.usuario_asignado_id || '';
      document.getElementById('tkEstatusReg').value = r.estatus_registro;
      btnSave.disabled = false;
      btnReply.disabled = false;
      await loadThread(r.solicitud_id);
    };

    const reload = async () => {
      const { registros } = await apiFetch('/api/cruds/contacto-tickets');
      cache = registros;
      tbody.innerHTML = registros
        .map((r) => `
          <tr data-status="${esc(r.estado_ticket)}" data-cerrado="${r.es_cerrado ? '1' : '0'}">
            <td class="cg-col-id"><span class="cg-mono">${esc(r.codigo_ticket)}</span><br><small class="cg-muted">${esc(r.creado_fmt)}</small></td>
            <td><strong>${esc(r.asunto)}</strong><br><small class="cg-muted">${esc(r.remitente_nombre)} (${esc(r.remitente_correo || '')})</small></td>
            <td><strong>${esc(r.area_responsable)}</strong><br><small class="cg-muted">Prioridad: ${esc(r.prioridad)} • ${r.total_mensajes} msg</small></td>
            <td class="th-center"><span class="cg-badge badge-${esc(r.estado_slug)}">${esc(r.estado_ticket)}</span></td>
            <td class="th-center">
              <div class="cg-row-actions">
                <button type="button" class="cg-action-btn" data-action="inspect" data-id="${r.solicitud_id}"><i class="fa fa-eye"></i><span>Atender</span></button>
              </div>
            </td>
          </tr>`)
        .join('');
      applyFilters();
    };

    reload().catch(() => {});
    btnRefresh?.addEventListener('click', () => reload().then(() => showFeedback('Bandeja actualizada.')));

    tbody.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-action="inspect"]');
      if (!btn) return;
      const r = cache.find((x) => String(x.solicitud_id) === btn.dataset.id);
      if (r) loadTicket(r);
    });

    updateForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const id = idHidden.value;
      if (!id) return;
      try {
        const res = await apiFetch(`/api/cruds/contacto-tickets/${id}`, {
          method: 'PUT',
          body: JSON.stringify({
            estado_ticket: document.getElementById('tkEstado').value,
            prioridad: document.getElementById('tkPrioridad').value,
            usuario_asignado_id: document.getElementById('tkAgente').value || null,
            estatus_registro: document.getElementById('tkEstatusReg').value,
          }),
        });
        showFeedback(res.mensaje);
        await reload();
      } catch (err) { showFeedback(err.message, 'error'); }
    });

    replyForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const id = idHidden.value;
      if (!id) return;
      try {
        const res = await apiFetch(`/api/cruds/contacto-tickets/${id}/seguimiento`, {
          method: 'POST',
          body: JSON.stringify({
            origen_mensaje: document.getElementById('tkReplyOrigen').value,
            tipo_interaccion: document.getElementById('tkReplyTipo').value,
            mensaje_respuesta: document.getElementById('tkReplyMsg').value.trim(),
          }),
        });
        showFeedback(res.mensaje);
        document.getElementById('tkReplyMsg').value = '';
        await Promise.all([loadThread(id), reload()]);
      } catch (err) { showFeedback(err.message, 'error'); }
    });
  }
});
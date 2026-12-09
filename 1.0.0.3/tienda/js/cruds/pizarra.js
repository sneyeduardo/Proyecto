document.addEventListener('DOMContentLoaded', () => {
  const wrapper = document.querySelector('.cg-crud-wrapper[data-modulo]');
  if (!wrapper) return;

  const modulo = wrapper.dataset.modulo;
  const feedback = document.getElementById('crudFeedback');
  const tbody = document.getElementById('pizarraTableBody');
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
      const matchTab = activeFilter === 'ALL' || tr.dataset.status === activeFilter;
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

  /* ===================== 1. PIZARRA INTERACTIVA ===================== */
  if (modulo === 'pizarra-solicitudes') {
    const form = document.getElementById('pizarraForm');
    const idHidden = document.getElementById('pzIdHidden');
    const codigoDisplay = document.getElementById('pzCodigoDisplay');
    const catSel = document.getElementById('pzCategoria');
    const subSel = document.getElementById('pzSubesp');
    const paisSel = document.getElementById('pzPais');
    const estSel = document.getElementById('pzEstado');
    const munSel = document.getElementById('pzMunicipio');
    const lifeBox = document.getElementById('pzLifecycleBox');
    const statusBadge = document.getElementById('pzCurrentStatusBadge');
    const matchesBox = document.getElementById('pzMatchesList');
    const respBox = document.getElementById('pzRespuestasList');
    const respForm = document.getElementById('pzRespuestaForm');
    const btnSaveSticker = document.getElementById('btnSaveSticker');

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
      const p = paisSel.value;
      Array.from(estSel.options).forEach((o) => {
        if (!o.value) return;
        o.hidden = Boolean(p && o.dataset.pais !== p);
      });
      if (keep) estSel.value = keep;
      else if (estSel.selectedOptions[0]?.hidden) estSel.value = '';
    };

    const filterMunicipios = (keep = '') => {
      const e = estSel.value;
      Array.from(munSel.options).forEach((o) => {
        if (!o.value) return;
        o.hidden = Boolean(e && o.dataset.estado !== e);
      });
      if (keep) munSel.value = keep;
      else if (munSel.selectedOptions[0]?.hidden) munSel.value = '';
    };

    catSel.addEventListener('change', () => filterSub());
    paisSel.addEventListener('change', () => { filterEstados(); filterMunicipios(); });
    estSel.addEventListener('change', () => filterMunicipios());

    const loadDetail = async (id) => {
      try {
        const { matches, respuestas } = await apiFetch(`/api/cruds/pizarra-solicitudes/${id}/detalle`);
        matchesBox.innerHTML = matches.length
          ? matches.map((m) => `
              <div class="cg-thread-item">
                <div class="cg-thread-head">
                  <strong>${esc(m.proveedor_nombre)}</strong>
                  <span>${esc(m.tipo_actor_proveedor)} • Score ${esc(m.score_relevancia)}</span>
                </div>
                <div class="cg-thread-body">
                  ${esc(m.criterio_seleccion)} • Estado: <strong>${esc(m.estado_atencion)}</strong>
                  ${m.verificado_bool ? ' • ✓ Verificado' : ''}
                </div>
              </div>`).join('')
          : '<small class="cg-muted">Sin proveedores emparejados todavía (activa el sticker para ejecutar el matching).</small>';

        respBox.innerHTML = respuestas.length
          ? respuestas.map((r) => `
              <div class="cg-thread-item">
                <div class="cg-thread-head">
                  <strong>${esc(r.proveedor_nombre)}</strong>
                  <span>${r.precio_fmt ? `$${esc(r.precio_fmt)} • ` : ''}${esc(r.creado_fmt)}</span>
                </div>
                <div class="cg-thread-body">
                  ${esc(r.mensaje_respuesta)}
                  ${r.tiempo_entrega ? `<br><small class="cg-muted">Entrega: ${esc(r.tiempo_entrega)}</small>` : ''}
                </div>
              </div>`).join('')
          : '<small class="cg-muted">Sin respuestas registradas todavía.</small>';
      } catch {
        matchesBox.innerHTML = '<small class="cg-muted">No se pudo cargar el matching.</small>';
      }
    };

    const reset = () => {
      form.reset();
      idHidden.value = '';
      codigoDisplay.value = 'Automático (nace CREADA)';
      lifeBox.hidden = true;
      btnSaveSticker.disabled = false;
      filterSub();
      filterEstados();
      filterMunicipios();
    };

    const selectSticker = async (r) => {
      idHidden.value = r.solicitud_id;
      codigoDisplay.value = `${r.codigo_sticker} (#${r.solicitud_id})`;
      document.getElementById('pzSolicitante').value = r.actor_solicitante_id;
      document.getElementById('pzTipoReq').value = r.tipo_requerimiento;
      catSel.value = r.categoria_id;
      filterSub(String(r.subespecialidad_id));
      document.getElementById('pzProducto').value = r.producto_id || '';
      document.getElementById('pzColor').value = r.color_sticker_ui || '#FFF59D';
      document.getElementById('pzTitulo').value = r.titulo_sticker;
      document.getElementById('pzCondiciones').value = r.cantidad_condiciones;
      document.getElementById('pzDesc').value = r.descripcion_solicitud;
      paisSel.value = r.pais_id;
      filterEstados(String(r.estado_id));
      filterMunicipios(String(r.municipio_id));

      lifeBox.hidden = false;
      statusBadge.textContent = r.estatus;
      statusBadge.className = `cg-badge badge-${r.estado_slug}`;
      btnSaveSticker.disabled = Boolean(r.es_cerrada);
      document.querySelectorAll('[data-state-change]').forEach((b) => {
        b.disabled = Boolean(r.es_cerrada || b.dataset.stateChange === r.estatus);
      });
      await loadDetail(r.solicitud_id);
    };

    const reload = async (keepId = '') => {
      const { registros } = await apiFetch('/api/cruds/pizarra-solicitudes');
      cache = registros;
      tbody.innerHTML = registros
        .map((r) => `
          <tr data-status="${esc(r.estatus)}">
            <td class="cg-col-id">
              <span class="cg-sticker-dot" style="background:${esc(r.color_sticker_ui)};"></span>
              <span class="cg-mono">${esc(r.codigo_sticker)}</span><br>
              <small class="cg-muted">${esc(r.tipo_requerimiento)} • ${esc(r.creado_fmt)}</small>
            </td>
            <td><strong>${esc(r.titulo_sticker)}</strong><br><small class="cg-muted">${esc(r.solicitante_nombre)} (${esc(r.solicitante_tipo)})</small></td>
            <td><small><strong>${esc(r.taxonomia_resumen)}</strong></small><br><small class="cg-muted">${esc(r.ubicacion_resumen)}</small></td>
            <td class="th-center"><span class="cg-badge badge-${esc(r.estado_slug)}">${esc(r.estatus)}</span><br><small class="cg-muted">${r.total_proveedores_notificados} match • ${r.total_respuestas_recibidas} resp.</small></td>
            <td class="th-center">
              <div class="cg-row-actions">
                <button type="button" class="cg-action-btn" data-action="edit" data-id="${r.solicitud_id}"><i class="fa fa-pencil-square-o"></i><span>Gestionar</span></button>
                ${r.es_cerrada ? '' : `
                  <button type="button" class="cg-action-btn" data-action="${r.es_activa ? 'quick-inactivar' : 'quick-activar'}" data-id="${r.solicitud_id}">
                    <i class="fa ${r.es_activa ? 'fa-pause-circle-o' : 'fa-play-circle-o'}"></i><span>${r.es_activa ? 'Pausar' : 'Activar'}</span>
                  </button>`}
              </div>
            </td>
          </tr>`)
        .join('');
      applyFilters();
      if (keepId) {
        const found = cache.find((x) => String(x.solicitud_id) === String(keepId));
        if (found) await selectSticker(found);
      }
    };

    const urlId = new URLSearchParams(window.location.search).get('id');
    reload(urlId || '').catch(() => {});
    btnNew?.addEventListener('click', reset);
    btnSaveTop?.addEventListener('click', () => form.requestSubmit());

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const editing = idHidden.value.trim();
      const payload = {
        actor_solicitante_id: document.getElementById('pzSolicitante').value,
        tipo_requerimiento: document.getElementById('pzTipoReq').value,
        categoria_id: catSel.value,
        subespecialidad_id: subSel.value,
        producto_id: document.getElementById('pzProducto').value || null,
        color_sticker_ui: document.getElementById('pzColor').value,
        titulo_sticker: document.getElementById('pzTitulo').value.trim(),
        cantidad_condiciones: document.getElementById('pzCondiciones').value.trim(),
        descripcion_solicitud: document.getElementById('pzDesc').value.trim(),
        pais_id: paisSel.value,
        estado_id: estSel.value,
        municipio_id: munSel.value,
      };
      try {
        const res = await apiFetch(editing ? `/api/cruds/pizarra-solicitudes/${editing}` : '/api/cruds/pizarra-solicitudes', {
          method: editing ? 'PUT' : 'POST',
          body: JSON.stringify(payload),
        });
        showFeedback(res.mensaje);
        await reload(editing || res.id);
      } catch (err) { showFeedback(err.message, 'error'); }
    });

    document.querySelectorAll('[data-state-change]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = idHidden.value;
        const target = btn.dataset.stateChange;
        if (!id) return;
        if (target === 'CERRADA' && !confirm('El estado CERRADA es definitivo e irreversible. ¿Deseas cerrar este sticker?')) return;
        try {
          const res = await apiFetch(`/api/cruds/pizarra-solicitudes/${id}/estado`, {
            method: 'PATCH',
            body: JSON.stringify({
              estatus: target,
              motivo_cierre: target === 'CERRADA' ? document.getElementById('pzMotivoCierre').value : null,
            }),
          });
          showFeedback(res.mensaje);
          await reload(id);
        } catch (err) { showFeedback(err.message, 'error'); }
      });
    });

    respForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const id = idHidden.value;
      if (!id) return;
      try {
        const res = await apiFetch(`/api/cruds/pizarra-solicitudes/${id}/respuestas`, {
          method: 'POST',
          body: JSON.stringify({
            actor_proveedor_id: document.getElementById('pzRespProv').value,
            precio_referencial_dolar: document.getElementById('pzRespPrecio').value,
            tiempo_entrega: document.getElementById('pzRespTiempo').value.trim(),
            mensaje_respuesta: document.getElementById('pzRespMsg').value.trim(),
          }),
        });
        showFeedback(res.mensaje);
        document.getElementById('pzRespMsg').value = '';
        await reload(id);
      } catch (err) { showFeedback(err.message, 'error'); }
    });

    tbody.addEventListener('click', async (e) => {
      const btn = e.target.closest('button[data-action]');
      if (!btn) return;
      const { action, id } = btn.dataset;

      if (action === 'edit') {
        const r = cache.find((x) => String(x.solicitud_id) === id);
        if (r) await selectSticker(r);
      } else if (action === 'quick-activar' || action === 'quick-inactivar') {
        try {
          const res = await apiFetch(`/api/cruds/pizarra-solicitudes/${id}/estado`, {
            method: 'PATCH',
            body: JSON.stringify({ estatus: action === 'quick-activar' ? 'ACTIVA' : 'INACTIVA' }),
          });
          showFeedback(res.mensaje);
          await reload(idHidden.value === id ? id : '');
        } catch (err) { showFeedback(err.message, 'error'); }
      }
    });
  }

  /* ===================== 2. TIPOS DE CONTACTO ===================== */
  if (modulo === 'contacto-tipos') {
    const form = document.getElementById('tipoContactoForm');
    const idHidden = document.getElementById('ctIdHidden');
    const idDisplay = document.getElementById('ctIdDisplay');

    const reset = () => {
      form.reset();
      idHidden.value = '';
      idDisplay.value = 'Automático';
      btnDeleteTop.disabled = true;
    };

    const reload = async () => {
      const { registros } = await apiFetch('/api/cruds/contacto-tipos');
      cache = registros;
      tbody.innerHTML = registros
        .map((r) => `
          <tr data-status="${esc(r.estatus)}">
            <td class="cg-col-id">#${r.tipo_solicitud_id} • <span class="cg-mono">${esc(r.codigo_tipo)}</span><br><small class="cg-muted">Orden: ${r.orden_visualizacion}</small></td>
            <td><strong>${esc(r.descripcion)}</strong><br><small class="cg-muted">${esc(r.area_responsable)}</small></td>
            <td><strong>${esc(r.email_destino_area)}</strong><br><small class="cg-muted">SLA: ${r.sla_respuesta_horas}h</small></td>
            <td class="th-center"><span class="cg-badge badge-${esc(r.estado_slug)}">${esc(r.estatus)}</span></td>
            <td class="th-center">
              <div class="cg-row-actions">
                <button type="button" class="cg-action-btn" data-action="edit" data-id="${r.tipo_solicitud_id}"><i class="fa fa-pencil-square-o"></i><span>Editar</span></button>
                <button type="button" class="cg-action-btn" data-action="${r.es_activo ? 'deactivate' : 'activate'}" data-id="${r.tipo_solicitud_id}">
                  <i class="fa ${r.es_activo ? 'fa-times-circle-o' : 'fa-check-circle-o'}"></i><span>${r.es_activo ? 'Inactivar' : 'Activar'}</span>
                </button>
                <button type="button" class="cg-action-btn" data-action="delete" data-id="${r.tipo_solicitud_id}"><i class="fa fa-trash-o"></i><span>Eliminar</span></button>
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
        codigo_tipo: document.getElementById('ctCodigo').value.trim(),
        descripcion: document.getElementById('ctDesc').value.trim(),
        area_responsable: document.getElementById('ctArea').value,
        email_destino_area: document.getElementById('ctEmail').value.trim(),
        sla_respuesta_horas: document.getElementById('ctSla').value,
        orden_visualizacion: document.getElementById('ctOrden').value,
        estatus: document.getElementById('ctEstatus').value,
      };
      try {
        const res = await apiFetch(editing ? `/api/cruds/contacto-tipos/${editing}` : '/api/cruds/contacto-tipos', {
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
        const r = cache.find((x) => String(x.tipo_solicitud_id) === id);
        if (!r) return;
        idHidden.value = r.tipo_solicitud_id;
        idDisplay.value = `#${r.tipo_solicitud_id}`;
        document.getElementById('ctCodigo').value = r.codigo_tipo;
        document.getElementById('ctDesc').value = r.descripcion;
        document.getElementById('ctArea').value = r.area_responsable;
        document.getElementById('ctEmail').value = r.email_destino_area;
        document.getElementById('ctSla').value = r.sla_respuesta_horas;
        document.getElementById('ctOrden').value = r.orden_visualizacion;
        document.getElementById('ctEstatus').value = r.estatus;
        btnDeleteTop.disabled = false;
      } else if (action === 'activate' || action === 'deactivate') {
        try {
          const res = await apiFetch(`/api/cruds/contacto-tipos/${id}/status`, {
            method: 'PATCH',
            body: JSON.stringify({ estatus: action === 'activate' ? 'ACTIVO' : 'INACTIVO' }),
          });
          showFeedback(res.mensaje);
          await reload();
        } catch (err) { showFeedback(err.message, 'error'); }
      } else if (action === 'delete') {
        if (!confirm(`¿Eliminar tipo de solicitud #${id}?`)) return;
        try {
          const res = await apiFetch(`/api/cruds/contacto-tipos/${id}`, { method: 'DELETE' });
          showFeedback(res.mensaje);
          if (idHidden.value === id) reset();
          await reload();
        } catch (err) { showFeedback(err.message, 'error'); }
      }
    });

    btnDeleteTop?.addEventListener('click', async () => {
      if (!idHidden.value || !confirm(`¿Eliminar tipo de solicitud #${idHidden.value}?`)) return;
      try {
        const res = await apiFetch(`/api/cruds/contacto-tipos/${idHidden.value}`, { method: 'DELETE' });
        showFeedback(res.mensaje);
        reset();
        await reload();
      } catch (err) { showFeedback(err.message, 'error'); }
    });
  }
});
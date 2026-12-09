document.addEventListener('DOMContentLoaded', () => {
  const wrapper = document.querySelector('.cg-crud-wrapper[data-modulo]');
  if (!wrapper) return;

  const modulo = wrapper.dataset.modulo;
  const feedback = document.getElementById('crudFeedback');
  const tbody = document.getElementById('planesTableBody');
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
        if (activeFilter === 'PLAN_SUSCRIPCION' || activeFilter === 'ASIGNACION_MANUAL') {
          matchTab = tr.dataset.origen === activeFilter;
        } else {
          matchTab = tr.dataset.status === activeFilter;
        }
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

  /* ===================== 1. PLANES DE AFILIACIÓN ===================== */
  if (modulo === 'planes') {
    const form = document.getElementById('planForm');
    const idHidden = document.getElementById('planIdHidden');
    const idDisplay = document.getElementById('planIdDisplay');
    const tipoInput = document.getElementById('planTipoCliente');
    const tipoBtns = document.querySelectorAll('#planTipoGroup .cg-seg3-btn');

    const setTipo = (val) => {
      tipoInput.value = val;
      tipoBtns.forEach((b) => b.classList.toggle('is-selected', b.dataset.val === val));
    };
    tipoBtns.forEach((b) => b.addEventListener('click', () => setTipo(b.dataset.val)));

    const reset = () => {
      form.reset();
      idHidden.value = '';
      idDisplay.value = 'Automático';
      setTipo('NATURAL');
      document.getElementById('planDesde').value = new Date().toISOString().slice(0, 10);
      btnDeleteTop.disabled = true;
    };

    const reload = async () => {
      const { registros } = await apiFetch('/api/cruds/planes');
      cache = registros;
      tbody.innerHTML = registros
        .map((r) => `
          <tr data-status="${esc(r.activo)}">
            <td class="cg-col-id">#${r.plan_id}</td>
            <td><strong>${esc(r.codigo_plan)}</strong> • ${esc(r.nombre)}<br><small class="cg-muted">Rol: ${esc(r.codigo_rol)} • Máx MP: ${r.max_publicaciones_mp}</small></td>
            <td><strong>${esc(r.tipo_cliente_destino)}</strong><br><small class="cg-muted">$${r.precio_mensual}/mes • $${r.precio_anual}/año</small></td>
            <td class="th-center"><span class="cg-badge badge-${esc(r.estado_slug)}">${esc(r.activo)}</span></td>
            <td class="th-center">
              <div class="cg-row-actions">
                <button type="button" class="cg-action-btn" data-action="edit" data-id="${r.plan_id}"><i class="fa fa-pencil-square-o"></i><span>Editar</span></button>
                <button type="button" class="cg-action-btn" data-action="${r.es_activo ? 'deactivate' : 'activate'}" data-id="${r.plan_id}">
                  <i class="fa ${r.es_activo ? 'fa-times-circle-o' : 'fa-check-circle-o'}"></i><span>${r.es_activo ? 'Inactivar' : 'Activar'}</span>
                </button>
                <button type="button" class="cg-action-btn" data-action="delete" data-id="${r.plan_id}"><i class="fa fa-trash-o"></i><span>Eliminar</span></button>
              </div>
            </td>
          </tr>`)
        .join('');
      applyFilters();
    };

    reset();
    reload().catch(() => {});
    btnNew?.addEventListener('click', reset);
    btnSaveTop?.addEventListener('click', () => form.requestSubmit());

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const editing = idHidden.value.trim();
      const payload = {
        codigo_plan: document.getElementById('planCodigo').value.trim(),
        nombre: document.getElementById('planNombre').value.trim(),
        tipo_cliente_destino: tipoInput.value,
        rol_base_id: document.getElementById('planRolBase').value,
        precio_mensual: document.getElementById('planPrecioMensual').value,
        precio_anual: document.getElementById('planPrecioAnual').value,
        max_publicaciones_mp: document.getElementById('planMaxPub').value,
        fecha_desde: document.getElementById('planDesde').value,
        fecha_hasta: document.getElementById('planHasta').value || null,
        permite_sala_interactiva: document.getElementById('planSala').checked,
        destacado_busquedas: document.getElementById('planDestacado').checked,
        activo: document.getElementById('planEstado').value,
        opcion_catego: document.getElementById('opCatego').value,
        opcion_subcat: document.getElementById('opSubcat').value,
        opcion_tag: document.getElementById('opTag').value,
        opcion_sedes: document.getElementById('opSedes').value,
        opcion_redes: document.getElementById('opRedes').value,
        opcion_catal: document.getElementById('opCatal').value,
        opcion_logotipo: document.getElementById('opLogotipo').checked,
        opcion_banner: document.getElementById('opBanner').checked,
        opcion_geoloc: document.getElementById('opGeoloc').checked,
        opcion_hor_ate: document.getElementById('opHorAte').checked,
        opcion_gest_vin: document.getElementById('opGestVin').checked,
        opcion_notifica: document.getElementById('opNotifica').checked,
      };
      try {
        const res = await apiFetch(editing ? `/api/cruds/planes/${editing}` : '/api/cruds/planes', {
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
        const r = cache.find((x) => String(x.plan_id) === id);
        if (!r) return;
        idHidden.value = r.plan_id;
        idDisplay.value = `#${r.plan_id}`;
        document.getElementById('planCodigo').value = r.codigo_plan;
        document.getElementById('planNombre').value = r.nombre;
        setTipo(r.tipo_cliente_destino);
        document.getElementById('planRolBase').value = r.rol_base_id;
        document.getElementById('planPrecioMensual').value = r.precio_mensual;
        document.getElementById('planPrecioAnual').value = r.precio_anual;
        document.getElementById('planMaxPub').value = r.max_publicaciones_mp;
        document.getElementById('planDesde').value = r.fecha_desde_iso;
        document.getElementById('planHasta').value = r.fecha_hasta_iso || '';
        document.getElementById('planSala').checked = Boolean(r.permite_sala_interactiva);
        document.getElementById('planDestacado').checked = Boolean(r.destacado_busquedas);
        document.getElementById('planEstado').value = r.activo;
        document.getElementById('opCatego').value = r.opcion_catego;
        document.getElementById('opSubcat').value = r.opcion_subcat;
        document.getElementById('opTag').value = r.opcion_tag;
        document.getElementById('opSedes').value = r.opcion_sedes;
        document.getElementById('opRedes').value = r.opcion_redes;
        document.getElementById('opCatal').value = r.opcion_catal;
        document.getElementById('opLogotipo').checked = Boolean(r.opcion_logotipo);
        document.getElementById('opBanner').checked = Boolean(r.opcion_banner);
        document.getElementById('opGeoloc').checked = Boolean(r.opcion_geoloc);
        document.getElementById('opHorAte').checked = Boolean(r.opcion_hor_ate);
        document.getElementById('opGestVin').checked = Boolean(r.opcion_gest_vin);
        document.getElementById('opNotifica').checked = Boolean(r.opcion_notifica);
        btnDeleteTop.disabled = false;
      } else if (action === 'activate' || action === 'deactivate') {
        try {
          const res = await apiFetch(`/api/cruds/planes/${id}/status`, {
            method: 'PATCH',
            body: JSON.stringify({ activo: action === 'activate' ? 'ACTIVO' : 'INACTIVO' }),
          });
          showFeedback(res.mensaje);
          await reload();
        } catch (err) { showFeedback(err.message, 'error'); }
      } else if (action === 'delete') {
        if (!confirm(`¿Eliminar plan #${id}?`)) return;
        try {
          const res = await apiFetch(`/api/cruds/planes/${id}`, { method: 'DELETE' });
          showFeedback(res.mensaje);
          if (idHidden.value === id) reset();
          await reload();
        } catch (err) { showFeedback(err.message, 'error'); }
      }
    });

    btnDeleteTop?.addEventListener('click', async () => {
      if (!idHidden.value || !confirm(`¿Eliminar plan #${idHidden.value}?`)) return;
      try {
        const res = await apiFetch(`/api/cruds/planes/${idHidden.value}`, { method: 'DELETE' });
        showFeedback(res.mensaje);
        reset();
        await reload();
      } catch (err) { showFeedback(err.message, 'error'); }
    });
  }

  /* ===================== 2. SUSCRIPCIONES ===================== */
  if (modulo === 'suscripciones') {
    const form = document.getElementById('suscripcionForm');
    const idHidden = document.getElementById('subIdHidden');
    const idDisplay = document.getElementById('subIdDisplay');
    const renovToggle = document.getElementById('subRenovacion');
    const renovText = document.getElementById('subRenovacionText');
    const estadosCiclo = ['ACTIVA', 'PENDIENTE_PAGO', 'VENCIDA', 'CANCELADA'];

    const syncRenov = () => {
      renovText.textContent = renovToggle.checked ? 'SÍ / Activa' : 'NO / Manual';
    };
    renovToggle.addEventListener('change', syncRenov);

    const reset = () => {
      form.reset();
      idHidden.value = '';
      idDisplay.value = 'Nuevo (Automático)';
      document.getElementById('subInicio').value = new Date().toISOString().slice(0, 16);
      renovToggle.checked = true;
      btnDeleteTop.disabled = true;
      syncRenov();
    };

    const reload = async () => {
      const { registros } = await apiFetch('/api/cruds/suscripciones');
      cache = registros;
      tbody.innerHTML = registros
        .map((r) => `
          <tr data-status="${esc(r.estado_suscripcion)}">
            <td class="cg-col-id">#${r.suscripcion_id}</td>
            <td><strong>${esc(r.cliente_nombre)}</strong><br><small class="cg-muted">${esc(r.plan_nombre)}</small></td>
            <td><strong>${esc(r.ciclo_facturacion)}</strong><br><small class="cg-muted">${esc(r.ini_corta)} → ${esc(r.fin_corta)}</small></td>
            <td class="th-center"><span class="cg-badge badge-${esc(r.estado_slug)}">${esc(r.estado_suscripcion)}</span></td>
            <td class="th-center">
              <div class="cg-row-actions">
                <button type="button" class="cg-action-btn" data-action="edit" data-id="${r.suscripcion_id}"><i class="fa fa-pencil-square-o"></i><span>Editar</span></button>
                <button type="button" class="cg-action-btn" data-action="cycle" data-id="${r.suscripcion_id}"><i class="fa fa-refresh"></i><span>Estado</span></button>
                <button type="button" class="cg-action-btn" data-action="delete" data-id="${r.suscripcion_id}"><i class="fa fa-trash-o"></i><span>Eliminar</span></button>
              </div>
            </td>
          </tr>`)
        .join('');
      applyFilters();
    };

    reset();
    reload().catch(() => {});
    btnNew?.addEventListener('click', reset);
    btnSaveTop?.addEventListener('click', () => form.requestSubmit());

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const editing = idHidden.value.trim();
      const payload = {
        actor_id: document.getElementById('subActor').value,
        plan_id: document.getElementById('subPlan').value,
        ciclo_facturacion: document.getElementById('subCiclo').value,
        estado_suscripcion: document.getElementById('subEstado').value,
        fecha_inicio: document.getElementById('subInicio').value,
        fecha_fin: document.getElementById('subFin').value || null,
        renovacion_auto: renovToggle.checked,
      };
      try {
        const res = await apiFetch(editing ? `/api/cruds/suscripciones/${editing}` : '/api/cruds/suscripciones', {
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
      const r = cache.find((x) => String(x.suscripcion_id) === id);

      if (action === 'edit' && r) {
        idHidden.value = r.suscripcion_id;
        idDisplay.value = `#${r.suscripcion_id}`;
        document.getElementById('subActor').value = r.actor_id;
        document.getElementById('subPlan').value = r.plan_id;
        document.getElementById('subCiclo').value = r.ciclo_facturacion;
        document.getElementById('subEstado').value = r.estado_suscripcion;
        document.getElementById('subInicio').value = r.fecha_inicio_local;
        document.getElementById('subFin').value = r.fecha_fin_local || '';
        renovToggle.checked = Boolean(r.renovacion_auto);
        btnDeleteTop.disabled = false;
        syncRenov();
      } else if (action === 'cycle' && r) {
        const next = estadosCiclo[(estadosCiclo.indexOf(r.estado_suscripcion) + 1) % estadosCiclo.length];
        try {
          const res = await apiFetch(`/api/cruds/suscripciones/${id}/status`, {
            method: 'PATCH',
            body: JSON.stringify({ estado_suscripcion: next }),
          });
          showFeedback(res.mensaje);
          await reload();
        } catch (err) { showFeedback(err.message, 'error'); }
      } else if (action === 'delete') {
        if (!confirm(`¿Eliminar suscripción #${id}?`)) return;
        try {
          const res = await apiFetch(`/api/cruds/suscripciones/${id}`, { method: 'DELETE' });
          showFeedback(res.mensaje);
          if (idHidden.value === id) reset();
          await reload();
        } catch (err) { showFeedback(err.message, 'error'); }
      }
    });

    btnDeleteTop?.addEventListener('click', async () => {
      if (!idHidden.value || !confirm(`¿Eliminar suscripción #${idHidden.value}?`)) return;
      try {
        const res = await apiFetch(`/api/cruds/suscripciones/${idHidden.value}`, { method: 'DELETE' });
        showFeedback(res.mensaje);
        reset();
        await reload();
      } catch (err) { showFeedback(err.message, 'error'); }
    });
  }

  /* ===================== 3. PERFILES POR CLIENTE ===================== */
  if (modulo === 'perfiles-clientes') {
    const form = document.getElementById('perfilClienteForm');
    const idHidden = document.getElementById('cpIdHidden');
    const idDisplay = document.getElementById('cpIdDisplay');
    const origenSel = document.getElementById('cpOrigen');
    const subSel = document.getElementById('cpSuscripcion');
    const activoToggle = document.getElementById('cpActivo');
    const activoText = document.getElementById('cpActivoText');

    const syncOrigen = () => {
      const esManual = origenSel.value === 'ASIGNACION_MANUAL';
      subSel.disabled = esManual;
      if (esManual) subSel.value = '';
    };
    const syncActivo = () => {
      activoText.textContent = activoToggle.checked ? 'ACTIVO' : 'INACTIVO';
    };

    origenSel.addEventListener('change', syncOrigen);
    activoToggle.addEventListener('change', syncActivo);

    const reset = () => {
      form.reset();
      idHidden.value = '';
      idDisplay.value = 'Nuevo (Automático)';
      activoToggle.checked = true;
      btnDeleteTop.disabled = true;
      syncOrigen();
      syncActivo();
    };

    const reload = async () => {
      const { registros } = await apiFetch('/api/cruds/perfiles-clientes');
      cache = registros;
      tbody.innerHTML = registros
        .map((r) => `
          <tr data-status="${r.es_activo ? 'ACTIVO' : 'INACTIVO'}" data-origen="${esc(r.origen_asignacion)}">
            <td class="cg-col-id">#${r.cliente_perfil_id}</td>
            <td><strong>${esc(r.cliente_nombre)}</strong><br><small class="cg-muted">${esc(r.codigo_rol)}</small></td>
            <td><strong>${esc(r.origen_asignacion)}</strong><br><small class="cg-muted">${esc(r.suscripcion_texto)}</small></td>
            <td class="th-center"><span class="cg-badge ${r.es_activo ? 'badge-activa' : 'badge-inactiva'}">${r.es_activo ? 'ACTIVO' : 'INACTIVO'}</span></td>
            <td class="th-center">
              <div class="cg-row-actions">
                <button type="button" class="cg-action-btn" data-action="edit" data-id="${r.cliente_perfil_id}"><i class="fa fa-pencil-square-o"></i><span>Editar</span></button>
                <button type="button" class="cg-action-btn" data-action="${r.es_activo ? 'deactivate' : 'activate'}" data-id="${r.cliente_perfil_id}">
                  <i class="fa ${r.es_activo ? 'fa-times-circle-o' : 'fa-check-circle-o'}"></i><span>${r.es_activo ? 'Inactivar' : 'Activar'}</span>
                </button>
                <button type="button" class="cg-action-btn" data-action="delete" data-id="${r.cliente_perfil_id}"><i class="fa fa-trash-o"></i><span>Eliminar</span></button>
              </div>
            </td>
          </tr>`)
        .join('');
      applyFilters();
    };

    reset();
    reload().catch(() => {});
    btnNew?.addEventListener('click', reset);
    btnSaveTop?.addEventListener('click', () => form.requestSubmit());

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const editing = idHidden.value.trim();
      const payload = {
        actor_id: document.getElementById('cpActor').value,
        rol_id: document.getElementById('cpRol').value,
        origen_asignacion: origenSel.value,
        suscripcion_id: subSel.disabled ? null : (subSel.value || null),
        activo: activoToggle.checked,
      };
      try {
        const res = await apiFetch(editing ? `/api/cruds/perfiles-clientes/${editing}` : '/api/cruds/perfiles-clientes', {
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
        const r = cache.find((x) => String(x.cliente_perfil_id) === id);
        if (!r) return;
        idHidden.value = r.cliente_perfil_id;
        idDisplay.value = `#${r.cliente_perfil_id}`;
        document.getElementById('cpActor').value = r.actor_id;
        document.getElementById('cpRol').value = r.rol_id;
        origenSel.value = r.origen_asignacion;
        syncOrigen();
        subSel.value = r.suscripcion_id || '';
        activoToggle.checked = Boolean(r.es_activo);
        btnDeleteTop.disabled = false;
        syncActivo();
      } else if (action === 'activate' || action === 'deactivate') {
        try {
          const res = await apiFetch(`/api/cruds/perfiles-clientes/${id}/status`, {
            method: 'PATCH',
            body: JSON.stringify({ activo: action === 'activate' }),
          });
          showFeedback(res.mensaje);
          await reload();
        } catch (err) { showFeedback(err.message, 'error'); }
      } else if (action === 'delete') {
        if (!confirm(`¿Eliminar perfil #${id}?`)) return;
        try {
          const res = await apiFetch(`/api/cruds/perfiles-clientes/${id}`, { method: 'DELETE' });
          showFeedback(res.mensaje);
          if (idHidden.value === id) reset();
          await reload();
        } catch (err) { showFeedback(err.message, 'error'); }
      }
    });

    btnDeleteTop?.addEventListener('click', async () => {
      if (!idHidden.value || !confirm(`¿Eliminar perfil #${idHidden.value}?`)) return;
      try {
        const res = await apiFetch(`/api/cruds/perfiles-clientes/${idHidden.value}`, { method: 'DELETE' });
        showFeedback(res.mensaje);
        reset();
        await reload();
      } catch (err) { showFeedback(err.message, 'error'); }
    });
  }
});
document.addEventListener('DOMContentLoaded', () => {
  const wrapper = document.querySelector('.cg-crud-wrapper[data-modulo]');
  if (!wrapper) return;

  const modulo = wrapper.dataset.modulo;
  const feedback = document.getElementById('crudFeedback');
  const tbody = document.getElementById('notifTableBody');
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

  const nowLocal = (addDays = 0) => {
    const d = new Date(Date.now() + addDays * 86400000);
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };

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
        if (activeFilter === 'CRITICO_ALTO') matchTab = tr.dataset.alta === '1';
        else if (activeFilter === 'WHATSAPP') matchTab = tr.dataset.wa === '1';
        else if (activeFilter === 'NO_LEIDA') matchTab = tr.dataset.leida === '0';
        else if (activeFilter === 'LEIDA') matchTab = tr.dataset.leida === '1';
        else if (activeFilter === 'HISTORIAL') matchTab = ['EXPIRADA', 'ARCHIVADA_USUARIO', 'OCULTA_MODERACION'].includes(tr.dataset.status);
        else if (activeFilter === 'MENSAJERIA' || activeFilter === 'SOCIAL') matchTab = tr.dataset.grupo === activeFilter;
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

  /* ===================== 1. TIPOS DE EVENTO ===================== */
  if (modulo === 'notif-eventos') {
    const form = document.getElementById('eventoForm');
    const idHidden = document.getElementById('evIdHidden');
    const idDisplay = document.getElementById('evIdDisplay');
    const respToggle = document.getElementById('evRespDirecta');
    const obligToggle = document.getElementById('evObligatoria');

    const syncToggles = () => {
      document.getElementById('evRespDirectaText').textContent = respToggle.checked ? 'Sí' : 'No';
      document.getElementById('evObligatoriaText').textContent = obligToggle.checked ? 'Sí' : 'No';
    };
    respToggle.addEventListener('change', syncToggles);
    obligToggle.addEventListener('change', syncToggles);

    const reset = () => {
      form.reset();
      idHidden.value = '';
      idDisplay.value = 'Automático';
      respToggle.checked = true;
      obligToggle.checked = false;
      btnDeleteTop.disabled = true;
      syncToggles();
    };

    const reload = async () => {
      const { registros } = await apiFetch('/api/cruds/notif-eventos');
      cache = registros;
      tbody.innerHTML = registros
        .map((r) => `
          <tr data-status="${esc(r.estatus)}" data-alta="${r.es_prioridad_alta ? '1' : '0'}">
            <td class="cg-col-id">#${r.tipo_evento_id}</td>
            <td><strong>${esc(r.codigo_evento)}</strong><br><small class="cg-muted">${esc(r.categoria_evento)} • ${esc(r.nombre_evento)}</small></td>
            <td><strong>${esc(r.nivel_prioridad)}</strong> • ${esc(r.titulo_template)}<br><small class="cg-muted">${esc(r.cuerpo_corto)}</small></td>
            <td class="th-center"><span class="cg-badge badge-${esc(r.estado_slug)}">${esc(r.estatus)}</span><br><small class="cg-muted">${r.dias_vigencia_default} días</small></td>
            <td class="th-center">
              <div class="cg-row-actions">
                <button type="button" class="cg-action-btn" data-action="edit" data-id="${r.tipo_evento_id}"><i class="fa fa-pencil-square-o"></i><span>Editar</span></button>
                <button type="button" class="cg-action-btn" data-action="${r.es_activo ? 'deactivate' : 'activate'}" data-id="${r.tipo_evento_id}">
                  <i class="fa ${r.es_activo ? 'fa-times-circle-o' : 'fa-check-circle-o'}"></i><span>${r.es_activo ? 'Inactivar' : 'Activar'}</span>
                </button>
                <button type="button" class="cg-action-btn" data-action="delete" data-id="${r.tipo_evento_id}"><i class="fa fa-trash-o"></i><span>Eliminar</span></button>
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
        codigo_evento: document.getElementById('evCodigo').value.trim(),
        categoria_evento: document.getElementById('evCategoria').value,
        nombre_evento: document.getElementById('evNombre').value.trim(),
        descripcion: document.getElementById('evDesc').value.trim(),
        titulo_template: document.getElementById('evTituloTpl').value.trim(),
        cuerpo_template: document.getElementById('evCuerpoTpl').value.trim(),
        icono_ui: document.getElementById('evIcono').value.trim(),
        nivel_prioridad: document.getElementById('evPrioridad').value,
        dias_vigencia_default: document.getElementById('evVigencia').value,
        permite_respuesta_directa: respToggle.checked,
        es_obligatoria: obligToggle.checked,
        estatus: document.getElementById('evEstatus').value,
      };
      try {
        const res = await apiFetch(editing ? `/api/cruds/notif-eventos/${editing}` : '/api/cruds/notif-eventos', {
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
        const r = cache.find((x) => String(x.tipo_evento_id) === id);
        if (!r) return;
        idHidden.value = r.tipo_evento_id;
        idDisplay.value = `#${r.tipo_evento_id}`;
        document.getElementById('evCodigo').value = r.codigo_evento;
        document.getElementById('evCategoria').value = r.categoria_evento;
        document.getElementById('evNombre').value = r.nombre_evento;
        document.getElementById('evDesc').value = r.descripcion || '';
        document.getElementById('evTituloTpl').value = r.titulo_template;
        document.getElementById('evCuerpoTpl').value = r.cuerpo_template;
        document.getElementById('evIcono').value = r.icono_ui;
        document.getElementById('evPrioridad').value = r.nivel_prioridad;
        document.getElementById('evVigencia').value = r.dias_vigencia_default;
        respToggle.checked = Boolean(r.permite_resp_bool);
        obligToggle.checked = Boolean(r.es_obligatoria_bool);
        document.getElementById('evEstatus').value = r.estatus;
        btnDeleteTop.disabled = false;
        syncToggles();
      } else if (action === 'activate' || action === 'deactivate') {
        try {
          const res = await apiFetch(`/api/cruds/notif-eventos/${id}/status`, {
            method: 'PATCH',
            body: JSON.stringify({ estatus: action === 'activate' ? 'ACTIVO' : 'INACTIVO' }),
          });
          showFeedback(res.mensaje);
          await reload();
        } catch (err) { showFeedback(err.message, 'error'); }
      } else if (action === 'delete') {
        if (!confirm(`¿Eliminar tipo de evento #${id}?`)) return;
        try {
          const res = await apiFetch(`/api/cruds/notif-eventos/${id}`, { method: 'DELETE' });
          showFeedback(res.mensaje);
          if (idHidden.value === id) reset();
          await reload();
        } catch (err) { showFeedback(err.message, 'error'); }
      }
    });

    btnDeleteTop?.addEventListener('click', async () => {
      if (!idHidden.value || !confirm(`¿Eliminar tipo de evento #${idHidden.value}?`)) return;
      try {
        const res = await apiFetch(`/api/cruds/notif-eventos/${idHidden.value}`, { method: 'DELETE' });
        showFeedback(res.mensaje);
        reset();
        await reload();
      } catch (err) { showFeedback(err.message, 'error'); }
    });
  }

  /* ===================== 2. PREFERENCIAS POR ACTOR ===================== */
  if (modulo === 'notif-preferencias') {
    const form = document.getElementById('prefForm');
    const idHidden = document.getElementById('prefIdHidden');
    const idDisplay = document.getElementById('prefIdDisplay');

    const reset = () => {
      form.reset();
      idHidden.value = '';
      idDisplay.value = 'Automático';
      document.getElementById('prefInApp').checked = true;
      document.getElementById('prefEmail').checked = true;
      document.getElementById('prefWhatsapp').checked = false;
      btnDeleteTop.disabled = true;
    };

    const reload = async () => {
      const { registros } = await apiFetch('/api/cruds/notif-preferencias');
      cache = registros;
      tbody.innerHTML = registros
        .map((r) => `
          <tr data-status="${esc(r.estatus)}" data-wa="${r.whatsapp_bool ? '1' : '0'}">
            <td><strong>#${r.preferencia_id} • ${esc(r.actor_nombre)}</strong><br><small class="cg-muted">${esc(r.tipo_actor)}</small></td>
            <td><strong>${esc(r.codigo_evento)}</strong><br><small class="cg-muted">${esc(r.categoria_evento)}</small></td>
            <td><strong>${esc(r.canales_resumen)}</strong><br><small class="cg-muted">${esc(r.silencio_resumen)}</small></td>
            <td class="th-center"><span class="cg-badge badge-${esc(r.estado_slug)}">${esc(r.estatus)}</span></td>
            <td class="th-center">
              <div class="cg-row-actions">
                <button type="button" class="cg-action-btn" data-action="edit" data-id="${r.preferencia_id}"><i class="fa fa-pencil-square-o"></i><span>Editar</span></button>
                <button type="button" class="cg-action-btn" data-action="${r.es_activo ? 'deactivate' : 'activate'}" data-id="${r.preferencia_id}">
                  <i class="fa ${r.es_activo ? 'fa-times-circle-o' : 'fa-check-circle-o'}"></i><span>${r.es_activo ? 'Inactivar' : 'Activar'}</span>
                </button>
                <button type="button" class="cg-action-btn" data-action="delete" data-id="${r.preferencia_id}"><i class="fa fa-trash-o"></i><span>Eliminar</span></button>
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
        actor_id: document.getElementById('prefActor').value,
        tipo_evento_id: document.getElementById('prefEvento').value,
        canal_in_app: document.getElementById('prefInApp').checked,
        canal_email: document.getElementById('prefEmail').checked,
        canal_whatsapp: document.getElementById('prefWhatsapp').checked,
        silenciar_desde: document.getElementById('prefDesde').value || null,
        silenciar_hasta: document.getElementById('prefHasta').value || null,
        estatus: document.getElementById('prefEstatus').value,
      };
      try {
        const res = await apiFetch(editing ? `/api/cruds/notif-preferencias/${editing}` : '/api/cruds/notif-preferencias', {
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
        const r = cache.find((x) => String(x.preferencia_id) === id);
        if (!r) return;
        idHidden.value = r.preferencia_id;
        idDisplay.value = `#${r.preferencia_id}`;
        document.getElementById('prefActor').value = r.actor_id;
        document.getElementById('prefEvento').value = r.tipo_evento_id;
        document.getElementById('prefInApp').checked = Boolean(r.in_app_bool);
        document.getElementById('prefEmail').checked = Boolean(r.email_bool);
        document.getElementById('prefWhatsapp').checked = Boolean(r.whatsapp_bool);
        document.getElementById('prefDesde').value = r.desde_corto || '';
        document.getElementById('prefHasta').value = r.hasta_corto || '';
        document.getElementById('prefEstatus').value = r.estatus;
        btnDeleteTop.disabled = false;
      } else if (action === 'activate' || action === 'deactivate') {
        try {
          const res = await apiFetch(`/api/cruds/notif-preferencias/${id}/status`, {
            method: 'PATCH',
            body: JSON.stringify({ estatus: action === 'activate' ? 'ACTIVO' : 'INACTIVO' }),
          });
          showFeedback(res.mensaje);
          await reload();
        } catch (err) { showFeedback(err.message, 'error'); }
      } else if (action === 'delete') {
        if (!confirm(`¿Eliminar preferencia #${id}?`)) return;
        try {
          const res = await apiFetch(`/api/cruds/notif-preferencias/${id}`, { method: 'DELETE' });
          showFeedback(res.mensaje);
          if (idHidden.value === id) reset();
          await reload();
        } catch (err) { showFeedback(err.message, 'error'); }
      }
    });

    btnDeleteTop?.addEventListener('click', async () => {
      if (!idHidden.value || !confirm(`¿Eliminar preferencia #${idHidden.value}?`)) return;
      try {
        const res = await apiFetch(`/api/cruds/notif-preferencias/${idHidden.value}`, { method: 'DELETE' });
        showFeedback(res.mensaje);
        reset();
        await reload();
      } catch (err) { showFeedback(err.message, 'error'); }
    });
  }

  /* ===================== 3. BANDEJA DE NOTIFICACIONES ===================== */
  if (modulo === 'notif-bandeja') {
    const form = document.getElementById('bandejaForm');
    const idHidden = document.getElementById('nbIdHidden');
    const idDisplay = document.getElementById('nbIdDisplay');
    const eventoSel = document.getElementById('nbEvento');

    eventoSel.addEventListener('change', () => {
      if (idHidden.value) return;
      const dias = Number(eventoSel.selectedOptions[0]?.dataset.dias) || 15;
      document.getElementById('nbInicio').value = nowLocal(0);
      document.getElementById('nbExpira').value = nowLocal(dias);
    });

    const reset = () => {
      form.reset();
      idHidden.value = '';
      idDisplay.value = 'Automático';
      document.getElementById('nbInicio').value = nowLocal(0);
      document.getElementById('nbExpira').value = nowLocal(15);
      btnDeleteTop.disabled = true;
    };

    const reload = async () => {
      const { registros } = await apiFetch('/api/cruds/notif-bandeja');
      cache = registros;
      tbody.innerHTML = registros
        .map((r) => `
          <tr data-status="${esc(r.estatus_bandeja)}" data-leida="${r.leida_bool ? '1' : '0'}">
            <td class="cg-col-id">#${r.notificacion_id}</td>
            <td><strong>${esc(r.receptor_nombre)}</strong><br><small class="cg-muted">De: ${esc(r.emisor_nombre)}</small></td>
            <td><strong>${esc(r.titulo)}</strong><br><small class="cg-muted">${esc(r.origen_resumen)} • ${r.leida_bool ? 'Leída' : 'No leída'}</small></td>
            <td class="th-center"><span class="cg-badge badge-${esc(r.estado_slug)}">${esc(r.estatus_bandeja)}</span><br><small class="cg-muted">${esc(r.expira_fmt)}</small></td>
            <td class="th-center">
              <div class="cg-row-actions">
                <button type="button" class="cg-action-btn" data-action="edit" data-id="${r.notificacion_id}"><i class="fa fa-pencil-square-o"></i><span>Editar</span></button>
                <button type="button" class="cg-action-btn" data-action="archive" data-id="${r.notificacion_id}"><i class="fa fa-archive"></i><span>Archivar</span></button>
                <button type="button" class="cg-action-btn" data-action="delete" data-id="${r.notificacion_id}"><i class="fa fa-trash-o"></i><span>Eliminar</span></button>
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
        tipo_evento_id: eventoSel.value,
        actor_receptor_id: document.getElementById('nbReceptor').value,
        actor_emisor_id: document.getElementById('nbEmisor').value || null,
        titulo: document.getElementById('nbTitulo').value.trim(),
        mensaje: document.getElementById('nbMensaje').value.trim(),
        entidad_origen_tipo: document.getElementById('nbOrigenTipo').value,
        entidad_origen_id: document.getElementById('nbOrigenId').value || null,
        url_accion_interna: document.getElementById('nbUrl').value.trim(),
        metadata_json: document.getElementById('nbMetadata').value.trim(),
        fecha_inicio_vigencia: document.getElementById('nbInicio').value,
        fecha_expiracion: document.getElementById('nbExpira').value,
        leida: document.getElementById('nbLeida').value,
        estatus_bandeja: document.getElementById('nbEstatus').value,
      };
      try {
        const res = await apiFetch(editing ? `/api/cruds/notif-bandeja/${editing}` : '/api/cruds/notif-bandeja', {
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
        const r = cache.find((x) => String(x.notificacion_id) === id);
        if (!r) return;
        idHidden.value = r.notificacion_id;
        idDisplay.value = `#${r.notificacion_id} • ${r.uuid_corto}`;
        eventoSel.value = r.tipo_evento_id;
        document.getElementById('nbReceptor').value = r.actor_receptor_id;
        document.getElementById('nbEmisor').value = r.actor_emisor_id || '';
        document.getElementById('nbTitulo').value = r.titulo;
        document.getElementById('nbMensaje').value = r.mensaje;
        document.getElementById('nbOrigenTipo').value = r.entidad_origen_tipo;
        document.getElementById('nbOrigenId').value = r.entidad_origen_id || '';
        document.getElementById('nbUrl').value = r.url_accion_interna || '';
        document.getElementById('nbMetadata').value = r.metadata_str || '';
        document.getElementById('nbInicio').value = r.inicio_local;
        document.getElementById('nbExpira').value = r.expira_local;
        document.getElementById('nbLeida').value = r.leida_bool ? '1' : '0';
        document.getElementById('nbEstatus').value = r.estatus_bandeja;
        btnDeleteTop.disabled = false;
      } else if (action === 'archive') {
        try {
          const res = await apiFetch(`/api/cruds/notif-bandeja/${id}/status`, {
            method: 'PATCH',
            body: JSON.stringify({ estatus_bandeja: 'ARCHIVADA_USUARIO' }),
          });
          showFeedback(res.mensaje);
          await reload();
        } catch (err) { showFeedback(err.message, 'error'); }
      } else if (action === 'delete') {
        if (!confirm(`¿Eliminar notificación #${id}?`)) return;
        try {
          const res = await apiFetch(`/api/cruds/notif-bandeja/${id}`, { method: 'DELETE' });
          showFeedback(res.mensaje);
          if (idHidden.value === id) reset();
          await reload();
        } catch (err) { showFeedback(err.message, 'error'); }
      }
    });

    btnDeleteTop?.addEventListener('click', async () => {
      if (!idHidden.value || !confirm(`¿Eliminar notificación #${idHidden.value}?`)) return;
      try {
        const res = await apiFetch(`/api/cruds/notif-bandeja/${idHidden.value}`, { method: 'DELETE' });
        showFeedback(res.mensaje);
        reset();
        await reload();
      } catch (err) { showFeedback(err.message, 'error'); }
    });
  }

  /* ===================== 4. AUDITORÍA DE INTERACCIONES ===================== */
  if (modulo === 'notif-interacciones') {
    const form = document.getElementById('interaccionForm');
    const idHidden = document.getElementById('niIdHidden');
    const idDisplay = document.getElementById('niIdDisplay');

    const reset = () => {
      form.reset();
      idHidden.value = '';
      idDisplay.value = 'Automático';
      btnDeleteTop.disabled = true;
    };

    const reload = async () => {
      const { registros } = await apiFetch('/api/cruds/notif-interacciones');
      cache = registros;
      tbody.innerHTML = registros
        .map((r) => `
          <tr data-grupo="${esc(r.grupo_canal)}">
            <td class="cg-col-id">#${r.interaccion_id}</td>
            <td><strong>${esc(r.responde_nombre)}</strong><br><small class="cg-muted">A: ${esc(r.destino_nombre)} (Notif #${r.notificacion_id})</small></td>
            <td><strong>${esc(r.canal_utilizado)}</strong> ${r.destino_contacto_usado ? `• ${esc(r.destino_contacto_usado)}` : ''}<br><small class="cg-muted">${esc(r.extracto)}</small></td>
            <td><span class="cg-mono">${esc(r.ip_origen)}</span><br><small class="cg-muted">${esc(r.creado_fmt)}</small></td>
            <td class="th-center">
              <div class="cg-row-actions">
                <button type="button" class="cg-action-btn" data-action="edit" data-id="${r.interaccion_id}"><i class="fa fa-pencil-square-o"></i><span>Editar</span></button>
                <button type="button" class="cg-action-btn" data-action="delete" data-id="${r.interaccion_id}"><i class="fa fa-trash-o"></i><span>Eliminar</span></button>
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
        notificacion_id: document.getElementById('niNotif').value,
        actor_responde_id: document.getElementById('niResponde').value,
        actor_destino_id: document.getElementById('niDestino').value,
        canal_utilizado: document.getElementById('niCanal').value,
        destino_contacto_usado: document.getElementById('niContacto').value.trim(),
        mensaje_respuesta: document.getElementById('niMensaje').value.trim(),
        ip_origen: document.getElementById('niIp').value.trim(),
      };
      try {
        const res = await apiFetch(editing ? `/api/cruds/notif-interacciones/${editing}` : '/api/cruds/notif-interacciones', {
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
        const r = cache.find((x) => String(x.interaccion_id) === id);
        if (!r) return;
        idHidden.value = r.interaccion_id;
        idDisplay.value = `#${r.interaccion_id}`;
        document.getElementById('niNotif').value = r.notificacion_id;
        document.getElementById('niResponde').value = r.actor_responde_id;
        document.getElementById('niDestino').value = r.actor_destino_id;
        document.getElementById('niCanal').value = r.canal_utilizado;
        document.getElementById('niContacto').value = r.destino_contacto_usado || '';
        document.getElementById('niMensaje').value = r.mensaje_respuesta || '';
        document.getElementById('niIp').value = r.ip_origen || '';
        btnDeleteTop.disabled = false;
      } else if (action === 'delete') {
        if (!confirm(`¿Eliminar interacción #${id}?`)) return;
        try {
          const res = await apiFetch(`/api/cruds/notif-interacciones/${id}`, { method: 'DELETE' });
          showFeedback(res.mensaje);
          if (idHidden.value === id) reset();
          await reload();
        } catch (err) { showFeedback(err.message, 'error'); }
      }
    });

    btnDeleteTop?.addEventListener('click', async () => {
      if (!idHidden.value || !confirm(`¿Eliminar interacción #${idHidden.value}?`)) return;
      try {
        const res = await apiFetch(`/api/cruds/notif-interacciones/${idHidden.value}`, { method: 'DELETE' });
        showFeedback(res.mensaje);
        reset();
        await reload();
      } catch (err) { showFeedback(err.message, 'error'); }
    });
  }

  /* ===================== 5. PANEL VERTICAL ===================== */
  if (modulo === 'notif-panel') {
    const form = document.getElementById('panelReplyForm');
    const btnSend = document.getElementById('btnEnviarRespuesta');
    const btnRefresh = document.getElementById('btnRefreshPanel');

    const loadInspector = (r) => {
      document.getElementById('npNotifId').value = r.notificacion_id;
      document.getElementById('npReceptorId').value = r.actor_receptor_id;
      document.getElementById('npEmisorId').value = r.actor_emisor_id || '';
      document.getElementById('npIdCode').value = `#${r.notificacion_id} • ${r.codigo_evento}`;
      document.getElementById('npPrioIcono').value = `${r.nivel_prioridad} • ${r.categoria_evento}`;
      document.getElementById('npTitulo').value = r.titulo;
      document.getElementById('npMensaje').value = r.mensaje;
      document.getElementById('npEmisor').value = `${r.emisor_nombre_mostrar} (${r.emisor_tipo_texto})`;
      document.getElementById('npOrigenUrl').value = r.origen_resumen;
      document.getElementById('npContacto').value = r.contacto_resumen;
      document.getElementById('npDestinoReply').value = r.emisor_telefono || r.emisor_correo || '';
      document.getElementById('npMsgReply').value = '';
      btnSend.disabled = !r.puede_responder;
      btnSend.textContent = r.puede_responder
        ? 'Registrar Respuesta Directa'
        : 'Notificación de Sistema (Sin Respuesta Directa)';
    };

    const reload = async () => {
      const { registros } = await apiFetch('/api/cruds/notif-panel');
      cache = registros;
      tbody.innerHTML = registros
        .map((r) => `
          <tr data-leida="${r.leida_bool ? '1' : '0'}">
            <td class="cg-col-id">#${r.notificacion_id}<br><small class="cg-muted">${esc(r.codigo_evento)}</small></td>
            <td><strong>${esc(r.emisor_nombre_mostrar)}</strong><br><small class="cg-muted">${esc(r.emisor_tipo_texto)}</small></td>
            <td><strong>${esc(r.titulo)}</strong><br><small class="cg-muted">${esc(r.url_accion_interna || '')}</small></td>
            <td class="th-center"><span class="cg-badge ${r.leida_bool ? 'badge-inactiva' : 'badge-activa'}">${r.leida_bool ? 'LEÍDA' : 'NO LEÍDA'}</span><br><small class="cg-muted">${esc(r.expira_fmt)}</small></td>
            <td class="th-center">
              <div class="cg-row-actions">
                <button type="button" class="cg-action-btn" data-action="inspect" data-id="${r.notificacion_id}"><i class="fa fa-eye"></i><span>Ver</span></button>
                <button type="button" class="cg-action-btn" data-action="${r.leida_bool ? 'unread' : 'read'}" data-id="${r.notificacion_id}"><i class="fa fa-check-circle-o"></i><span>${r.leida_bool ? 'No leída' : 'Leída'}</span></button>
                <button type="button" class="cg-action-btn" data-action="archive" data-id="${r.notificacion_id}"><i class="fa fa-archive"></i><span>Archivar</span></button>
              </div>
            </td>
          </tr>`)
        .join('');
      applyFilters();
    };

    reload().catch(() => {});
    btnRefresh?.addEventListener('click', () => reload().then(() => showFeedback('Vista actualizada.')));

    tbody.addEventListener('click', async (e) => {
      const btn = e.target.closest('button[data-action]');
      if (!btn) return;
      const { action, id } = btn.dataset;

      if (action === 'inspect') {
        const r = cache.find((x) => String(x.notificacion_id) === id);
        if (r) loadInspector(r);
      } else if (action === 'read' || action === 'unread') {
        try {
          const res = await apiFetch(`/api/cruds/notif-bandeja/${id}/status`, {
            method: 'PATCH',
            body: JSON.stringify({ leida: action === 'read' }),
          });
          showFeedback(res.mensaje);
          await reload();
        } catch (err) { showFeedback(err.message, 'error'); }
      } else if (action === 'archive') {
        try {
          const res = await apiFetch(`/api/cruds/notif-bandeja/${id}/status`, {
            method: 'PATCH',
            body: JSON.stringify({ estatus_bandeja: 'ARCHIVADA_USUARIO' }),
          });
          showFeedback('Notificación archivada.');
          await reload();
        } catch (err) { showFeedback(err.message, 'error'); }
      }
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const notifId = document.getElementById('npNotifId').value;
      const emisorId = document.getElementById('npEmisorId').value;
      const receptorId = document.getElementById('npReceptorId').value;
      if (!notifId || !emisorId) return;

      try {
        const res = await apiFetch('/api/cruds/notif-interacciones', {
          method: 'POST',
          body: JSON.stringify({
            notificacion_id: notifId,
            actor_responde_id: receptorId,
            actor_destino_id: emisorId,
            canal_utilizado: document.getElementById('npCanalReply').value,
            destino_contacto_usado: document.getElementById('npDestinoReply').value.trim(),
            mensaje_respuesta: document.getElementById('npMsgReply').value.trim(),
          }),
        });
        showFeedback(res.mensaje);
        document.getElementById('npMsgReply').value = '';
      } catch (err) { showFeedback(err.message, 'error'); }
    });
  }
});
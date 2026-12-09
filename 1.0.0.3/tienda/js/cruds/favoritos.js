document.addEventListener('DOMContentLoaded', () => {
  const wrapper = document.querySelector('.cg-crud-wrapper[data-modulo]');
  if (!wrapper) return;

  const modulo = wrapper.dataset.modulo;
  const feedback = document.getElementById('crudFeedback');
  const tbody = document.getElementById('favTableBody');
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
        if (activeFilter === 'COMPARTIDAS') matchTab = tr.dataset.compartidas === '1';
        else if (activeFilter === 'PRECIO') matchTab = tr.dataset.precio === '1';
        else if (activeFilter === 'STOCK') matchTab = tr.dataset.stock === '1';
        else if (activeFilter === 'PRIVADA') matchTab = tr.dataset.privada === '1';
        else if (activeFilter === 'COMPARTIDA') matchTab = tr.dataset.compartida === '1';
        else if (activeFilter === 'ALTA') matchTab = tr.dataset.alta === '1' || tr.dataset.prioridad === 'ALTA';
        else if (activeFilter === 'AHORRO') matchTab = tr.dataset.ahorro === '1';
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

  /* ===================== 1. REGLAS DEL SISTEMA ===================== */
  if (modulo === 'fav-reglas') {
    const form = document.getElementById('favReglaForm');
    const idHidden = document.getElementById('frIdHidden');
    const idDisplay = document.getElementById('frIdDisplay');
    const compToggle = document.getElementById('frCompartidas');
    const compText = document.getElementById('frCompartidasText');

    const syncToggle = () => {
      compText.textContent = compToggle.checked ? 'Habilitadas' : 'Deshabilitadas';
    };
    compToggle.addEventListener('change', syncToggle);

    const reset = () => {
      form.reset();
      idHidden.value = '';
      idDisplay.value = 'Automático';
      compToggle.checked = true;
      btnDeleteTop.disabled = true;
      syncToggle();
    };

    const reload = async () => {
      const { registros } = await apiFetch('/api/cruds/fav-reglas');
      cache = registros;
      tbody.innerHTML = registros
        .map((r) => `
          <tr data-status="${esc(r.estatus)}" data-compartidas="${r.compartidas_bool ? '1' : '0'}">
            <td class="cg-col-id">#${r.regla_id}</td>
            <td><strong>Gratis: ${r.max_listas_plan_gratis} • Pago: ${r.max_listas_plan_pago}</strong><br><small class="cg-muted">Máx. ${r.max_items_por_lista} ítems por lista</small></td>
            <td><strong>Mín. ${esc(r.porcentaje_fmt)}%</strong><br><small class="cg-muted">Retención: ${r.dias_retencion_inactivos} días</small></td>
            <td class="th-center"><span class="cg-badge badge-${esc(r.estado_slug)}">${esc(r.estatus)}</span><br><small class="cg-muted">${r.compartidas_bool ? 'Compartir Sí' : 'Compartir No'}</small></td>
            <td class="th-center">
              <div class="cg-row-actions">
                <button type="button" class="cg-action-btn" data-action="edit" data-id="${r.regla_id}"><i class="fa fa-pencil-square-o"></i><span>Editar</span></button>
                <button type="button" class="cg-action-btn" data-action="${r.es_activo ? 'deactivate' : 'activate'}" data-id="${r.regla_id}">
                  <i class="fa ${r.es_activo ? 'fa-times-circle-o' : 'fa-check-circle-o'}"></i><span>${r.es_activo ? 'Inactivar' : 'Activar'}</span>
                </button>
                <button type="button" class="cg-action-btn" data-action="delete" data-id="${r.regla_id}"><i class="fa fa-trash-o"></i><span>Eliminar</span></button>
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
        max_listas_plan_gratis: document.getElementById('frGratis').value,
        max_listas_plan_pago: document.getElementById('frPago').value,
        max_items_por_lista: document.getElementById('frMaxItems').value,
        porcentaje_min_bajada_precio: document.getElementById('frPorcentaje').value,
        dias_retencion_inactivos: document.getElementById('frRetencion').value,
        permitir_listas_compartidas: compToggle.checked,
        estatus: document.getElementById('frEstatus').value,
      };
      try {
        const res = await apiFetch(editing ? `/api/cruds/fav-reglas/${editing}` : '/api/cruds/fav-reglas', {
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
        const r = cache.find((x) => String(x.regla_id) === id);
        if (!r) return;
        idHidden.value = r.regla_id;
        idDisplay.value = `#${r.regla_id}`;
        document.getElementById('frGratis').value = r.max_listas_plan_gratis;
        document.getElementById('frPago').value = r.max_listas_plan_pago;
        document.getElementById('frMaxItems').value = r.max_items_por_lista;
        document.getElementById('frPorcentaje').value = r.porcentaje_fmt;
        document.getElementById('frRetencion').value = r.dias_retencion_inactivos;
        compToggle.checked = Boolean(r.compartidas_bool);
        document.getElementById('frEstatus').value = r.estatus;
        btnDeleteTop.disabled = false;
        syncToggle();
      } else if (action === 'activate' || action === 'deactivate') {
        try {
          const res = await apiFetch(`/api/cruds/fav-reglas/${id}/status`, {
            method: 'PATCH',
            body: JSON.stringify({ estatus: action === 'activate' ? 'ACTIVO' : 'INACTIVO' }),
          });
          showFeedback(res.mensaje);
          await reload();
        } catch (err) { showFeedback(err.message, 'error'); }
      } else if (action === 'delete') {
        if (!confirm(`¿Eliminar regla #${id}?`)) return;
        try {
          const res = await apiFetch(`/api/cruds/fav-reglas/${id}`, { method: 'DELETE' });
          showFeedback(res.mensaje);
          if (idHidden.value === id) reset();
          await reload();
        } catch (err) { showFeedback(err.message, 'error'); }
      }
    });

    btnDeleteTop?.addEventListener('click', async () => {
      if (!idHidden.value || !confirm(`¿Eliminar regla #${idHidden.value}?`)) return;
      try {
        const res = await apiFetch(`/api/cruds/fav-reglas/${idHidden.value}`, { method: 'DELETE' });
        showFeedback(res.mensaje);
        reset();
        await reload();
      } catch (err) { showFeedback(err.message, 'error'); }
    });
  }

  /* ===================== 2. CONFIGURACIÓN POR ACTOR ===================== */
  if (modulo === 'fav-config-actor') {
    const form = document.getElementById('favConfigForm');
    const bajada = document.getElementById('fcBajada');
    const reposicion = document.getElementById('fcReposicion');
    const pocas = document.getElementById('fcPocas');
    const privada = document.getElementById('fcPrivada');

    const syncToggles = () => {
      document.getElementById('fcBajadaText').textContent = bajada.checked ? 'Activado' : 'Desactivado';
      document.getElementById('fcReposicionText').textContent = reposicion.checked ? 'Activado' : 'Desactivado';
      document.getElementById('fcPocasText').textContent = pocas.checked ? 'Activado' : 'Desactivado';
      document.getElementById('fcPrivadaText').textContent = privada.checked ? 'Privada' : 'Pública';
    };
    [bajada, reposicion, pocas, privada].forEach((el) => el.addEventListener('change', syncToggles));

    const reset = () => {
      form.reset();
      bajada.checked = true;
      reposicion.checked = true;
      pocas.checked = true;
      privada.checked = true;
      document.getElementById('fcPorcentaje').value = '5.00';
      syncToggles();
    };

    const reload = async () => {
      const { registros } = await apiFetch('/api/cruds/fav-config-actor');
      cache = registros;
      tbody.innerHTML = registros
        .map((r) => `
          <tr data-precio="${r.alerta_precio_bool ? '1' : '0'}" data-stock="${r.reposicion_bool ? '1' : '0'}" data-privada="${r.privada_bool ? '1' : '0'}">
            <td><strong>#${r.actor_id} • ${esc(r.actor_nombre)}</strong><br><small class="cg-muted">${esc(r.tipo_actor)}</small></td>
            <td><strong>${r.alerta_precio_bool ? 'Precio ✓' : 'Precio ✕'}</strong><br><small class="cg-muted">Umbral: ${esc(r.porcentaje_fmt)}%</small></td>
            <td><small>Reposición: ${r.reposicion_bool ? 'Sí' : 'No'} • Pocas: ${r.pocas_bool ? 'Sí' : 'No'}</small><br><small class="cg-muted">Lista default: ${r.privada_bool ? 'Privada' : 'Pública'}</small></td>
            <td><small class="cg-muted">${esc(r.actualizado_fmt)}</small></td>
            <td class="th-center">
              <div class="cg-row-actions">
                <button type="button" class="cg-action-btn" data-action="edit" data-id="${r.actor_id}"><i class="fa fa-pencil-square-o"></i><span>Editar</span></button>
                <button type="button" class="cg-action-btn" data-action="reset" data-id="${r.actor_id}"><i class="fa fa-refresh"></i><span>Reset</span></button>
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
      try {
        const res = await apiFetch('/api/cruds/fav-config-actor', {
          method: 'POST',
          body: JSON.stringify({
            actor_id: document.getElementById('fcActor').value,
            alertar_bajada_precio: bajada.checked,
            porcentaje_descuento_alerta: document.getElementById('fcPorcentaje').value,
            alertar_reposicion_stock: reposicion.checked,
            alertar_pocas_unidades: pocas.checked,
            lista_defecto_privada: privada.checked,
          }),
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
        document.getElementById('fcActor').value = r.actor_id;
        bajada.checked = Boolean(r.alerta_precio_bool);
        document.getElementById('fcPorcentaje').value = r.porcentaje_fmt;
        reposicion.checked = Boolean(r.reposicion_bool);
        pocas.checked = Boolean(r.pocas_bool);
        privada.checked = Boolean(r.privada_bool);
        syncToggles();
      } else if (action === 'reset') {
        try {
          const res = await apiFetch(`/api/cruds/fav-config-actor/${id}/reset`, { method: 'PATCH' });
          showFeedback(res.mensaje);
          await reload();
        } catch (err) { showFeedback(err.message, 'error'); }
      } else if (action === 'delete') {
        if (!confirm(`¿Eliminar configuración del actor #${id}?`)) return;
        try {
          const res = await apiFetch(`/api/cruds/fav-config-actor/${id}`, { method: 'DELETE' });
          showFeedback(res.mensaje);
          await reload();
        } catch (err) { showFeedback(err.message, 'error'); }
      }
    });
  }

  /* ===================== 3. LISTAS DE FAVORITOS ===================== */
  if (modulo === 'fav-listas') {
    const form = document.getElementById('favListaForm');
    const idHidden = document.getElementById('flIdHidden');
    const idDisplay = document.getElementById('flIdDisplay');
    const defToggle = document.getElementById('flDefault');
    const defText = document.getElementById('flDefaultText');
    const visSelect = document.getElementById('flVisibilidad');
    const codigoInput = document.getElementById('flCodigo');
    const btnCopy = document.getElementById('btnCopyShareCode');

    const syncUI = () => {
      defText.textContent = defToggle.checked ? '★ Lista principal' : 'Secundaria';
      const isShared = visSelect.value === 'COMPARTIDA_ENLACE';
      if (!isShared) codigoInput.value = '';
      btnCopy.disabled = !codigoInput.value;
    };
    defToggle.addEventListener('change', syncUI);
    visSelect.addEventListener('change', syncUI);

    btnCopy?.addEventListener('click', async () => {
      if (!codigoInput.value) return;
      try {
        await navigator.clipboard.writeText(codigoInput.value);
        showFeedback('Código para compartir copiado al portapapeles.');
      } catch {
        showFeedback('No se pudo copiar automáticamente.', 'error');
      }
    });

    const reset = () => {
      form.reset();
      idHidden.value = '';
      idDisplay.value = 'Automático';
      defToggle.checked = false;
      codigoInput.value = '';
      document.getElementById('flTotalItems').value = '0';
      btnDeleteTop.disabled = true;
      syncUI();
    };

    const reload = async () => {
      const { registros } = await apiFetch('/api/cruds/fav-listas');
      cache = registros;
      tbody.innerHTML = registros
        .map((r) => `
          <tr data-status="${esc(r.estatus)}" data-compartida="${r.es_compartida ? '1' : '0'}">
            <td><strong>#${r.lista_id} • ${esc(r.nombre_lista)}</strong><br><small class="cg-muted">${r.default_bool ? '★ Lista principal' : 'Carpeta de proyecto'}</small></td>
            <td><strong>${esc(r.propietario_nombre)}</strong><br><small class="cg-muted">${esc(r.tipo_actor)}</small></td>
            <td><strong>${esc(r.visibilidad)}</strong><br><small class="cg-muted">${r.total_items_activos} ítems activos</small></td>
            <td class="th-center"><span class="cg-badge badge-${esc(r.estado_slug)}">${esc(r.estatus)}</span></td>
            <td class="th-center">
              <div class="cg-row-actions">
                <button type="button" class="cg-action-btn" data-action="edit" data-id="${r.lista_id}"><i class="fa fa-pencil-square-o"></i><span>Editar</span></button>
                <button type="button" class="cg-action-btn" data-action="${r.es_activo ? 'archive' : 'restore'}" data-id="${r.lista_id}">
                  <i class="fa ${r.es_activo ? 'fa-archive' : 'fa-check-circle-o'}"></i><span>${r.es_activo ? 'Archivar' : 'Activar'}</span>
                </button>
                <button type="button" class="cg-action-btn" data-action="delete" data-id="${r.lista_id}"><i class="fa fa-trash-o"></i><span>Eliminar</span></button>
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
        actor_id: document.getElementById('flActor').value,
        nombre_lista: document.getElementById('flNombre').value.trim(),
        descripcion_lista: document.getElementById('flDesc').value.trim(),
        es_lista_default: defToggle.checked,
        visibilidad: visSelect.value,
        codigo_compartir: codigoInput.value.trim(),
        estatus: document.getElementById('flEstatus').value,
      };
      try {
        const res = await apiFetch(editing ? `/api/cruds/fav-listas/${editing}` : '/api/cruds/fav-listas', {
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
        const r = cache.find((x) => String(x.lista_id) === id);
        if (!r) return;
        idHidden.value = r.lista_id;
        idDisplay.value = `#${r.lista_id}`;
        document.getElementById('flActor').value = r.actor_id;
        document.getElementById('flNombre').value = r.nombre_lista;
        document.getElementById('flDesc').value = r.descripcion_lista || '';
        defToggle.checked = Boolean(r.default_bool);
        visSelect.value = r.visibilidad;
        codigoInput.value = r.codigo_compartir || '';
        document.getElementById('flTotalItems').value = r.total_items_activos;
        document.getElementById('flEstatus').value = r.estatus;
        btnDeleteTop.disabled = false;
        syncUI();
      } else if (action === 'archive' || action === 'restore') {
        try {
          const res = await apiFetch(`/api/cruds/fav-listas/${id}/status`, {
            method: 'PATCH',
            body: JSON.stringify({ estatus: action === 'restore' ? 'ACTIVO' : 'ARCHIVADO' }),
          });
          showFeedback(res.mensaje);
          await reload();
        } catch (err) { showFeedback(err.message, 'error'); }
      } else if (action === 'delete') {
        if (!confirm(`¿Eliminar lista #${id}?`)) return;
        try {
          const res = await apiFetch(`/api/cruds/fav-listas/${id}`, { method: 'DELETE' });
          showFeedback(res.mensaje);
          if (idHidden.value === id) reset();
          await reload();
        } catch (err) { showFeedback(err.message, 'error'); }
      }
    });

    btnDeleteTop?.addEventListener('click', async () => {
      if (!idHidden.value || !confirm(`¿Eliminar lista #${idHidden.value}?`)) return;
      try {
        const res = await apiFetch(`/api/cruds/fav-listas/${idHidden.value}`, { method: 'DELETE' });
        showFeedback(res.mensaje);
        reset();
        await reload();
      } catch (err) { showFeedback(err.message, 'error'); }
    });
  }

  /* ===================== 4. ÍTEMS DE FAVORITOS ===================== */
  if (modulo === 'fav-items') {
    const form = document.getElementById('favItemForm');
    const idHidden = document.getElementById('fiIdHidden');
    const idDisplay = document.getElementById('fiIdDisplay');
    const actorSelect = document.getElementById('fiActor');
    const listaSelect = document.getElementById('fiLista');
    const prodSelect = document.getElementById('fiProducto');
    const precioInput = document.getElementById('fiPrecio');

    const filterListasByActor = (keepVal = '') => {
      const actorId = actorSelect.value;
      Array.from(listaSelect.options).forEach((opt) => {
        if (!opt.value) return;
        opt.hidden = Boolean(actorId && opt.dataset.actor !== actorId);
      });
      if (keepVal) listaSelect.value = keepVal;
      else if (listaSelect.selectedOptions[0]?.hidden) listaSelect.value = '';
    };
    actorSelect.addEventListener('change', () => filterListasByActor());

    prodSelect.addEventListener('change', () => {
      if (idHidden.value) return;
      const precio = prodSelect.selectedOptions[0]?.dataset.precio;
      if (precio) precioInput.value = precio;
    });

    const reset = () => {
      form.reset();
      idHidden.value = '';
      idDisplay.value = 'Automático';
      btnDeleteTop.disabled = true;
      filterListasByActor();
    };

    const reload = async () => {
      const { registros } = await apiFetch('/api/cruds/fav-items');
      cache = registros;
      tbody.innerHTML = registros
        .map((r) => `
          <tr data-status="${esc(r.estatus)}" data-alta="${r.es_alta ? '1' : '0'}">
            <td><strong>#${r.favorito_id} • ${esc(r.nombre_producto)}</strong><br><small class="cg-muted">SKU: ${esc(r.sku_interno)}</small></td>
            <td><strong>${esc(r.nombre_lista)}</strong><br><small class="cg-muted">${esc(r.actor_nombre)}</small></td>
            <td><strong>$${esc(r.precio_fmt)} • Cant: ${r.cantidad_deseada}</strong><br><small class="cg-muted">Prioridad: ${esc(r.prioridad)} • ${r.veces_guardado}x</small></td>
            <td class="th-center"><span class="cg-badge badge-${esc(r.estado_slug)}">${esc(r.estatus)}</span></td>
            <td class="th-center">
              <div class="cg-row-actions">
                <button type="button" class="cg-action-btn" data-action="edit" data-id="${r.favorito_id}"><i class="fa fa-pencil-square-o"></i><span>Editar</span></button>
                <button type="button" class="cg-action-btn" data-action="${r.es_activo ? 'remove' : 'activate'}" data-id="${r.favorito_id}">
                  <i class="fa ${r.es_activo ? 'fa-minus-circle' : 'fa-plus-circle'}"></i><span>${r.es_activo ? 'Remover' : 'Activar'}</span>
                </button>
                <button type="button" class="cg-action-btn" data-action="delete" data-id="${r.favorito_id}"><i class="fa fa-trash-o"></i><span>Eliminar</span></button>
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
        actor_id: actorSelect.value,
        lista_id: listaSelect.value,
        producto_id: prodSelect.value,
        precio_guardado_dolar: precioInput.value,
        cantidad_deseada: document.getElementById('fiCantidad').value,
        prioridad: document.getElementById('fiPrioridad').value,
        estatus: document.getElementById('fiEstatus').value,
        nota_personal: document.getElementById('fiNota').value.trim(),
      };
      try {
        const res = await apiFetch(editing ? `/api/cruds/fav-items/${editing}` : '/api/cruds/fav-items', {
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
        const r = cache.find((x) => String(x.favorito_id) === id);
        if (!r) return;
        idHidden.value = r.favorito_id;
        idDisplay.value = `#${r.favorito_id}`;
        actorSelect.value = r.actor_id;
        filterListasByActor(String(r.lista_id));
        prodSelect.value = r.producto_id;
        precioInput.value = r.precio_guardado_dolar;
        document.getElementById('fiCantidad').value = r.cantidad_deseada;
        document.getElementById('fiPrioridad').value = r.prioridad;
        document.getElementById('fiEstatus').value = r.estatus;
        document.getElementById('fiNota').value = r.nota_personal || '';
        btnDeleteTop.disabled = false;
      } else if (action === 'remove' || action === 'activate') {
        try {
          const res = await apiFetch(`/api/cruds/fav-items/${id}/status`, {
            method: 'PATCH',
            body: JSON.stringify({ estatus: action === 'activate' ? 'ACTIVO' : 'REMOVIDO' }),
          });
          showFeedback(res.mensaje);
          await reload();
        } catch (err) { showFeedback(err.message, 'error'); }
      } else if (action === 'delete') {
        if (!confirm(`¿Eliminar ítem favorito #${id}?`)) return;
        try {
          const res = await apiFetch(`/api/cruds/fav-items/${id}`, { method: 'DELETE' });
          showFeedback(res.mensaje);
          if (idHidden.value === id) reset();
          await reload();
        } catch (err) { showFeedback(err.message, 'error'); }
      }
    });

    btnDeleteTop?.addEventListener('click', async () => {
      if (!idHidden.value || !confirm(`¿Eliminar ítem favorito #${idHidden.value}?`)) return;
      try {
        const res = await apiFetch(`/api/cruds/fav-items/${idHidden.value}`, { method: 'DELETE' });
        showFeedback(res.mensaje);
        reset();
        await reload();
      } catch (err) { showFeedback(err.message, 'error'); }
    });
  }

  /* ===================== 5. PANEL VERTICAL ===================== */
  if (modulo === 'fav-panel') {
    const btnRefresh = document.getElementById('btnRefreshPanel');
    const ahorroPill = document.getElementById('fpAhorroPill');

    const loadInspector = (r) => {
      document.getElementById('fpActorLista').value = `Actor #${r.actor_id} • Lista #${r.lista_id}: ${r.nombre_lista}`;
      document.getElementById('fpProducto').value = `#${r.producto_id} • ${r.nombre_producto} (${r.marca || 'Sin marca'} • ${r.tipo_producto})`;
      document.getElementById('fpStock').value = `${r.estatus_producto} • Disp: ${r.cantidad_disp} und. • ★ ${r.estrellas_fmt}`;
      document.getElementById('fpPrecios').value = `$${r.precio_guardado_fmt} guardado → $${r.precio_actual_fmt} actual`;
      document.getElementById('fpMeta').value = `Cant: ${r.cantidad_deseada} • Prioridad: ${r.prioridad} • ${r.guardado_fmt}`;
      document.getElementById('fpTienda').value = `#${r.marketplace_id} • ${r.nombre_tienda} (/tienda/${r.slug_tienda})`;
      document.getElementById('fpImagen').value = r.url_imagen_principal || 'Sin imagen activa';
      document.getElementById('fpNota').value = r.nota_personal || 'Sin nota personal';
      ahorroPill.textContent = r.ahorro_texto;
      ahorroPill.className = `cg-badge ${r.tiene_ahorro ? 'badge-activa' : 'badge-inactiva'}`;
    };

    const reload = async () => {
      const { registros } = await apiFetch('/api/cruds/fav-panel');
      cache = registros;
      tbody.innerHTML = registros
        .map((r) => `
          <tr data-ahorro="${r.tiene_ahorro ? '1' : '0'}" data-prioridad="${esc(r.prioridad)}">
            <td><strong>#${r.favorito_id} • ${esc(r.nombre_producto)}</strong><br><small class="cg-muted">${esc(r.marca || '')} • ${esc(r.estatus_producto)} (${r.cantidad_disp} und.)</small></td>
            <td><strong>${esc(r.nombre_lista)}</strong><br><small class="cg-muted">${esc(r.nombre_tienda)}</small></td>
            <td><strong>$${esc(r.precio_guardado_fmt)} → $${esc(r.precio_actual_fmt)}</strong><br><small class="cg-muted">Cant: ${r.cantidad_deseada} • ${esc(r.prioridad)}</small></td>
            <td class="th-center"><span class="cg-badge ${r.tiene_ahorro ? 'badge-activa' : 'badge-inactiva'}">${esc(r.ahorro_texto)}</span></td>
            <td class="th-center">
              <div class="cg-row-actions">
                <button type="button" class="cg-action-btn" data-action="inspect" data-id="${r.favorito_id}"><i class="fa fa-eye"></i><span>Ver</span></button>
                <button type="button" class="cg-action-btn" data-action="remove" data-id="${r.favorito_id}"><i class="fa fa-minus-circle"></i><span>Remover</span></button>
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
        const r = cache.find((x) => String(x.favorito_id) === id);
        if (r) loadInspector(r);
      } else if (action === 'remove') {
        try {
          const res = await apiFetch(`/api/cruds/fav-items/${id}/status`, {
            method: 'PATCH',
            body: JSON.stringify({ estatus: 'REMOVIDO' }),
          });
          showFeedback('Ítem removido del panel de favoritos.');
          await reload();
        } catch (err) { showFeedback(err.message, 'error'); }
      }
    });
  }
});
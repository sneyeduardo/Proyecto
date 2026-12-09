document.addEventListener('DOMContentLoaded', () => {
  const wrapper = document.querySelector('.cg-crud-wrapper[data-modulo]');
  if (!wrapper) return;

  const modulo = wrapper.dataset.modulo;
  const feedback = document.getElementById('crudFeedback');
  const tbody = document.getElementById('mpDetTableBody');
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
        if (activeFilter === 'VERIFICADA') matchTab = tr.dataset.verificada === '1';
        else if (activeFilter === 'MODERACION') matchTab = ['OCULTO_MODERACION', 'REPORTADO'].includes(tr.dataset.status);
        else if (activeFilter === 'PRINCIPAL') matchTab = tr.dataset.principal === '1';
        else if (activeFilter === 'RETIRO_SI') matchTab = tr.dataset.retiro === '1';
        else if (activeFilter === 'CON_STOCK') matchTab = tr.dataset.stock === '1';
        else if (activeFilter === 'SIN_STOCK') matchTab = tr.dataset.stock === '0';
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

  /* ===================== 1. COMENTARIOS Y RESEÑAS ===================== */
  if (modulo === 'productos-comentarios') {
    const form = document.getElementById('comentarioForm');
    const idHidden = document.getElementById('comIdHidden');
    const idDisplay = document.getElementById('comIdDisplay');
    const prodSelect = document.getElementById('comProducto');
    const taxDisplay = document.getElementById('comTaxonomiaDisplay');
    const verifToggle = document.getElementById('comVerificada');
    const verifText = document.getElementById('comVerificadaText');

    const syncTax = () => {
      const opt = prodSelect.selectedOptions[0];
      taxDisplay.value = opt?.dataset.cat
        ? `${opt.dataset.cat} / ${opt.dataset.sub}`
        : 'Se completa según el producto';
    };
    const syncVerif = () => {
      verifText.textContent = verifToggle.checked ? 'Compra verificada' : 'No verificada';
    };

    prodSelect.addEventListener('change', syncTax);
    verifToggle.addEventListener('change', syncVerif);

    const reset = () => {
      form.reset();
      idHidden.value = '';
      idDisplay.value = 'Automático';
      verifToggle.checked = false;
      btnDeleteTop.disabled = true;
      syncTax();
      syncVerif();
    };

    const reload = async () => {
      const { registros } = await apiFetch('/api/cruds/productos-comentarios');
      cache = registros;
      tbody.innerHTML = registros
        .map((r) => `
          <tr data-status="${esc(r.estatus)}" data-verificada="${r.es_verificada ? '1' : '0'}">
            <td class="cg-col-id">#${r.comentario_id}</td>
            <td><strong>${esc(r.nombre_producto)}</strong><br><small class="cg-muted">${esc(r.autor_nombre)} (${esc(r.tipo_actor)})</small></td>
            <td><strong>${esc(r.estrellas_visuales)} (${r.calificacion_estrellas}/5)</strong><br><small class="cg-muted">${esc(r.extracto)}</small></td>
            <td class="th-center">
              <span class="cg-badge badge-${esc(r.estado_slug)}">${esc(r.estatus)}</span>
              ${r.es_verificada ? '<br><small class="cg-muted">✓ Verificada</small>' : ''}
            </td>
            <td class="th-center">
              <div class="cg-row-actions">
                <button type="button" class="cg-action-btn" data-action="edit" data-id="${r.comentario_id}"><i class="fa fa-pencil-square-o"></i><span>Editar</span></button>
                <button type="button" class="cg-action-btn" data-action="${r.es_visible ? 'hide' : 'show'}" data-id="${r.comentario_id}">
                  <i class="fa ${r.es_visible ? 'fa-eye-slash' : 'fa-eye'}"></i><span>${r.es_visible ? 'Ocultar' : 'Visible'}</span>
                </button>
                <button type="button" class="cg-action-btn" data-action="delete" data-id="${r.comentario_id}"><i class="fa fa-trash-o"></i><span>Eliminar</span></button>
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
        producto_id: prodSelect.value,
        actor_id: document.getElementById('comAutor').value,
        calificacion_estrellas: document.getElementById('comEstrellas').value,
        compra_verificada: verifToggle.checked,
        titulo_comentario: document.getElementById('comTitulo').value.trim(),
        comentario: document.getElementById('comTexto').value.trim(),
        respuesta_vendedor: document.getElementById('comRespuesta').value.trim(),
        estatus: document.getElementById('comEstatus').value,
      };
      try {
        const res = await apiFetch(editing ? `/api/cruds/productos-comentarios/${editing}` : '/api/cruds/productos-comentarios', {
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
        const r = cache.find((x) => String(x.comentario_id) === id);
        if (!r) return;
        idHidden.value = r.comentario_id;
        idDisplay.value = `#${r.comentario_id}`;
        prodSelect.value = r.producto_id;
        syncTax();
        document.getElementById('comAutor').value = r.actor_id;
        document.getElementById('comEstrellas').value = r.calificacion_estrellas;
        verifToggle.checked = Boolean(r.es_verificada);
        syncVerif();
        document.getElementById('comTitulo').value = r.titulo_comentario || '';
        document.getElementById('comTexto').value = r.comentario || '';
        document.getElementById('comRespuesta').value = r.respuesta_vendedor || '';
        document.getElementById('comEstatus').value = r.estatus;
        btnDeleteTop.disabled = false;
      } else if (action === 'show' || action === 'hide') {
        try {
          const res = await apiFetch(`/api/cruds/productos-comentarios/${id}/status`, {
            method: 'PATCH',
            body: JSON.stringify({ estatus: action === 'show' ? 'VISIBLE' : 'OCULTO_MODERACION' }),
          });
          showFeedback(res.mensaje);
          await reload();
        } catch (err) { showFeedback(err.message, 'error'); }
      } else if (action === 'delete') {
        if (!confirm(`¿Eliminar reseña #${id}?`)) return;
        try {
          const res = await apiFetch(`/api/cruds/productos-comentarios/${id}`, { method: 'DELETE' });
          showFeedback(res.mensaje);
          if (idHidden.value === id) reset();
          await reload();
        } catch (err) { showFeedback(err.message, 'error'); }
      }
    });

    btnDeleteTop?.addEventListener('click', async () => {
      if (!idHidden.value || !confirm(`¿Eliminar reseña #${idHidden.value}?`)) return;
      try {
        const res = await apiFetch(`/api/cruds/productos-comentarios/${idHidden.value}`, { method: 'DELETE' });
        showFeedback(res.mensaje);
        reset();
        await reload();
      } catch (err) { showFeedback(err.message, 'error'); }
    });
  }

  /* ===================== 2. IMÁGENES DE PRODUCTOS ===================== */
  if (modulo === 'productos-imagenes') {
    const form = document.getElementById('imagenForm');
    const idHidden = document.getElementById('imgIdHidden');
    const idDisplay = document.getElementById('imgIdDisplay');
    const prinToggle = document.getElementById('imgPrincipal');
    const prinText = document.getElementById('imgPrincipalText');

    const syncPrin = () => {
      prinText.textContent = prinToggle.checked ? '★ Principal' : 'Secundaria';
    };
    prinToggle.addEventListener('change', syncPrin);

    const reset = () => {
      form.reset();
      idHidden.value = '';
      idDisplay.value = 'Automático';
      prinToggle.checked = false;
      btnDeleteTop.disabled = true;
      syncPrin();
    };

    const reload = async () => {
      const { registros } = await apiFetch('/api/cruds/productos-imagenes');
      cache = registros;
      tbody.innerHTML = registros
        .map((r) => `
          <tr data-status="${esc(r.estatus)}" data-principal="${r.es_principal_bool ? '1' : '0'}">
            <td class="cg-col-id">#${r.imagen_id}</td>
            <td><strong>${esc(r.nombre_producto)}</strong><br><small class="cg-muted">${esc(r.url_imagen)}</small></td>
            <td><strong>${r.es_principal_bool ? '★ Principal' : 'Secundaria'}</strong> • Orden ${r.orden_visualizacion}<br><small class="cg-muted">${esc(r.texto_alt_seo || '')}</small></td>
            <td class="th-center"><span class="cg-badge badge-${esc(r.estado_slug)}">${esc(r.estatus)}</span></td>
            <td class="th-center">
              <div class="cg-row-actions">
                <button type="button" class="cg-action-btn" data-action="edit" data-id="${r.imagen_id}"><i class="fa fa-pencil-square-o"></i><span>Editar</span></button>
                <button type="button" class="cg-action-btn" data-action="${r.es_activo ? 'deactivate' : 'activate'}" data-id="${r.imagen_id}">
                  <i class="fa ${r.es_activo ? 'fa-times-circle-o' : 'fa-check-circle-o'}"></i><span>${r.es_activo ? 'Inactivar' : 'Activar'}</span>
                </button>
                <button type="button" class="cg-action-btn" data-action="delete" data-id="${r.imagen_id}"><i class="fa fa-trash-o"></i><span>Eliminar</span></button>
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
        producto_id: document.getElementById('imgProducto').value,
        url_imagen: document.getElementById('imgUrl').value.trim(),
        orden_visualizacion: document.getElementById('imgOrden').value,
        es_principal: prinToggle.checked,
        texto_alt_seo: document.getElementById('imgAlt').value.trim(),
        estatus: document.getElementById('imgEstatus').value,
      };
      try {
        const res = await apiFetch(editing ? `/api/cruds/productos-imagenes/${editing}` : '/api/cruds/productos-imagenes', {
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
        const r = cache.find((x) => String(x.imagen_id) === id);
        if (!r) return;
        idHidden.value = r.imagen_id;
        idDisplay.value = `#${r.imagen_id}`;
        document.getElementById('imgProducto').value = r.producto_id;
        document.getElementById('imgUrl').value = r.url_imagen;
        document.getElementById('imgOrden').value = r.orden_visualizacion;
        prinToggle.checked = Boolean(r.es_principal_bool);
        syncPrin();
        document.getElementById('imgAlt').value = r.texto_alt_seo || '';
        document.getElementById('imgEstatus').value = r.estatus;
        btnDeleteTop.disabled = false;
      } else if (action === 'activate' || action === 'deactivate') {
        try {
          const res = await apiFetch(`/api/cruds/productos-imagenes/${id}/status`, {
            method: 'PATCH',
            body: JSON.stringify({ estatus: action === 'activate' ? 'ACTIVO' : 'INACTIVO' }),
          });
          showFeedback(res.mensaje);
          await reload();
        } catch (err) { showFeedback(err.message, 'error'); }
      } else if (action === 'delete') {
        if (!confirm(`¿Eliminar imagen #${id}?`)) return;
        try {
          const res = await apiFetch(`/api/cruds/productos-imagenes/${id}`, { method: 'DELETE' });
          showFeedback(res.mensaje);
          if (idHidden.value === id) reset();
          await reload();
        } catch (err) { showFeedback(err.message, 'error'); }
      }
    });

    btnDeleteTop?.addEventListener('click', async () => {
      if (!idHidden.value || !confirm(`¿Eliminar imagen #${idHidden.value}?`)) return;
      try {
        const res = await apiFetch(`/api/cruds/productos-imagenes/${idHidden.value}`, { method: 'DELETE' });
        showFeedback(res.mensaje);
        reset();
        await reload();
      } catch (err) { showFeedback(err.message, 'error'); }
    });
  }

  /* ===================== 3. STOCK POR SUCURSAL ===================== */
  if (modulo === 'productos-stock-sucursal') {
    const form = document.getElementById('stockSucursalForm');
    const prodSelect = document.getElementById('ssProducto');
    const sucSelect = document.getElementById('ssSucursal');
    const retiroToggle = document.getElementById('ssRetiro');
    const retiroText = document.getElementById('ssRetiroText');

    const syncRetiro = () => {
      retiroText.textContent = retiroToggle.checked ? 'Disponible' : 'No disponible';
    };
    retiroToggle.addEventListener('change', syncRetiro);

    const filterSucursales = (keepVal = '') => {
      const actorId = prodSelect.selectedOptions[0]?.dataset.actor || '';
      Array.from(sucSelect.options).forEach((opt) => {
        if (!opt.value) return;
        opt.hidden = Boolean(actorId && opt.dataset.actor !== actorId);
      });
      if (keepVal) sucSelect.value = keepVal;
      else if (sucSelect.selectedOptions[0]?.hidden) sucSelect.value = '';
    };
    prodSelect.addEventListener('change', () => filterSucursales());

    const reset = () => {
      form.reset();
      retiroToggle.checked = true;
      syncRetiro();
      filterSucursales();
    };

    const reload = async () => {
      const { registros } = await apiFetch('/api/cruds/productos-stock-sucursal');
      cache = registros;
      tbody.innerHTML = registros
        .map((r) => `
          <tr data-retiro="${r.retiro_bool ? '1' : '0'}" data-stock="${r.tiene_stock ? '1' : '0'}">
            <td><strong>#${r.producto_id} • ${esc(r.nombre_producto)}</strong><br><small class="cg-muted">SKU: ${esc(r.sku_interno)}</small></td>
            <td><strong>${esc(r.sucursal_nombre)}</strong><br><small class="cg-muted">${esc(r.razon_social)} (${esc(r.tipo_identificacion)}-${esc(r.numero_identificacion)})</small></td>
            <td><strong>${r.cantidad_sucursal} und.</strong><br><span class="cg-badge ${r.retiro_bool ? 'badge-activa' : 'badge-inactiva'}">${r.retiro_bool ? 'RETIRO SÍ' : 'SIN RETIRO'}</span></td>
            <td><small class="cg-muted">${esc(r.actualizado_fmt)}</small></td>
            <td class="th-center">
              <div class="cg-row-actions">
                <button type="button" class="cg-action-btn" data-action="edit" data-key="${esc(r.clave_compuesta)}"><i class="fa fa-pencil-square-o"></i><span>Editar</span></button>
                <button type="button" class="cg-action-btn" data-action="${r.retiro_bool ? 'disable-retiro' : 'enable-retiro'}" data-key="${esc(r.clave_compuesta)}">
                  <i class="fa ${r.retiro_bool ? 'fa-times-circle-o' : 'fa-check-circle-o'}"></i><span>${r.retiro_bool ? 'Sin Retiro' : 'Retiro'}</span>
                </button>
                <button type="button" class="cg-action-btn" data-action="delete" data-key="${esc(r.clave_compuesta)}"><i class="fa fa-trash-o"></i><span>Eliminar</span></button>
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
        const res = await apiFetch('/api/cruds/productos-stock-sucursal', {
          method: 'POST',
          body: JSON.stringify({
            producto_id: prodSelect.value,
            sucursal_key: sucSelect.value,
            cantidad_sucursal: document.getElementById('ssCantidad').value,
            disponible_retiro_tienda: retiroToggle.checked,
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
      const [prodId, tipo, num, sucId] = btn.dataset.key.split('|');
      const action = btn.dataset.action;

      if (action === 'edit') {
        const r = cache.find((x) => x.clave_compuesta === btn.dataset.key);
        if (!r) return;
        prodSelect.value = r.producto_id;
        filterSucursales(r.sucursal_key);
        document.getElementById('ssCantidad').value = r.cantidad_sucursal;
        retiroToggle.checked = Boolean(r.retiro_bool);
        syncRetiro();
      } else if (action === 'enable-retiro' || action === 'disable-retiro') {
        try {
          const res = await apiFetch(
            `/api/cruds/productos-stock-sucursal/${prodId}/${encodeURIComponent(tipo)}/${encodeURIComponent(num)}/${sucId}/retiro`,
            {
              method: 'PATCH',
              body: JSON.stringify({ disponible_retiro_tienda: action === 'enable-retiro' }),
            }
          );
          showFeedback(res.mensaje);
          await reload();
        } catch (err) { showFeedback(err.message, 'error'); }
      } else if (action === 'delete') {
        if (!confirm('¿Eliminar este registro de stock por sucursal?')) return;
        try {
          const res = await apiFetch(
            `/api/cruds/productos-stock-sucursal/${prodId}/${encodeURIComponent(tipo)}/${encodeURIComponent(num)}/${sucId}`,
            { method: 'DELETE' }
          );
          showFeedback(res.mensaje);
          await reload();
        } catch (err) { showFeedback(err.message, 'error'); }
      }
    });
  }

  /* ===================== 4. ATRIBUTOS TÉCNICOS ===================== */
  if (modulo === 'productos-atributos') {
    const form = document.getElementById('atributoForm');
    const idHidden = document.getElementById('attrIdHidden');
    const idDisplay = document.getElementById('attrIdDisplay');

    const reset = () => {
      form.reset();
      idHidden.value = '';
      idDisplay.value = 'Automático';
      btnDeleteTop.disabled = true;
    };

    const reload = async () => {
      const { registros } = await apiFetch('/api/cruds/productos-atributos');
      cache = registros;
      tbody.innerHTML = registros
        .map((r) => `
          <tr data-status="${esc(r.estatus)}">
            <td class="cg-col-id">#${r.atributo_id}</td>
            <td><strong>${esc(r.nombre_producto)}</strong><br><small class="cg-muted">${esc(r.nombre_atributo)}</small></td>
            <td><strong>${esc(r.valor_atributo)}</strong><br><small class="cg-muted">Orden ${r.orden_visualizacion}</small></td>
            <td class="th-center"><span class="cg-badge badge-${esc(r.estado_slug)}">${esc(r.estatus)}</span></td>
            <td class="th-center">
              <div class="cg-row-actions">
                <button type="button" class="cg-action-btn" data-action="edit" data-id="${r.atributo_id}"><i class="fa fa-pencil-square-o"></i><span>Editar</span></button>
                <button type="button" class="cg-action-btn" data-action="${r.es_activo ? 'deactivate' : 'activate'}" data-id="${r.atributo_id}">
                  <i class="fa ${r.es_activo ? 'fa-times-circle-o' : 'fa-check-circle-o'}"></i><span>${r.es_activo ? 'Inactivar' : 'Activar'}</span>
                </button>
                <button type="button" class="cg-action-btn" data-action="delete" data-id="${r.atributo_id}"><i class="fa fa-trash-o"></i><span>Eliminar</span></button>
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
        producto_id: document.getElementById('attrProducto').value,
        nombre_atributo: document.getElementById('attrNombre').value.trim(),
        valor_atributo: document.getElementById('attrValor').value.trim(),
        orden_visualizacion: document.getElementById('attrOrden').value,
        estatus: document.getElementById('attrEstatus').value,
      };
      try {
        const res = await apiFetch(editing ? `/api/cruds/productos-atributos/${editing}` : '/api/cruds/productos-atributos', {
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
        const r = cache.find((x) => String(x.atributo_id) === id);
        if (!r) return;
        idHidden.value = r.atributo_id;
        idDisplay.value = `#${r.atributo_id}`;
        document.getElementById('attrProducto').value = r.producto_id;
        document.getElementById('attrNombre').value = r.nombre_atributo;
        document.getElementById('attrValor').value = r.valor_atributo;
        document.getElementById('attrOrden').value = r.orden_visualizacion;
        document.getElementById('attrEstatus').value = r.estatus;
        btnDeleteTop.disabled = false;
      } else if (action === 'activate' || action === 'deactivate') {
        try {
          const res = await apiFetch(`/api/cruds/productos-atributos/${id}/status`, {
            method: 'PATCH',
            body: JSON.stringify({ estatus: action === 'activate' ? 'ACTIVO' : 'INACTIVO' }),
          });
          showFeedback(res.mensaje);
          await reload();
        } catch (err) { showFeedback(err.message, 'error'); }
      } else if (action === 'delete') {
        if (!confirm(`¿Eliminar atributo #${id}?`)) return;
        try {
          const res = await apiFetch(`/api/cruds/productos-atributos/${id}`, { method: 'DELETE' });
          showFeedback(res.mensaje);
          if (idHidden.value === id) reset();
          await reload();
        } catch (err) { showFeedback(err.message, 'error'); }
      }
    });

    btnDeleteTop?.addEventListener('click', async () => {
      if (!idHidden.value || !confirm(`¿Eliminar atributo #${idHidden.value}?`)) return;
      try {
        const res = await apiFetch(`/api/cruds/productos-atributos/${idHidden.value}`, { method: 'DELETE' });
        showFeedback(res.mensaje);
        reset();
        await reload();
      } catch (err) { showFeedback(err.message, 'error'); }
    });
  }
});
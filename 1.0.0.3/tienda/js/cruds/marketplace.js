document.addEventListener('DOMContentLoaded', () => {
  const wrapper = document.querySelector('.cg-crud-wrapper[data-modulo]');
  if (!wrapper) return;

  const modulo = wrapper.dataset.modulo;
  const feedback = document.getElementById('crudFeedback');
  const tbody = document.getElementById('mpTableBody');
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

  const slugify = (s) =>
    String(s || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');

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
        if (activeFilter === 'OFERTA_FLETE') {
          matchTab = tr.dataset.oferta === '1' || tr.dataset.flete === '1';
        } else if (activeFilter === 'INACTIVO_AGOTADO') {
          matchTab = ['INACTIVO', 'AGOTADO', 'PAUSADO_MODERACION'].includes(tr.dataset.status);
        } else if (activeFilter === 'DESTACADO') {
          matchTab = tr.dataset.destacado === '1';
        } else if (activeFilter === 'OCULTO_REV') {
          matchTab = ['OCULTO', 'REVISION_PENDIENTE'].includes(tr.dataset.status);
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

  /* ===================== 1. TIENDAS MARKETPLACE ===================== */
  if (modulo === 'marketplace') {
    const form = document.getElementById('marketplaceForm');
    const idHidden = document.getElementById('mkIdHidden');
    const idDisplay = document.getElementById('mkIdDisplay');
    const nombreInput = document.getElementById('mkNombre');
    const slugInput = document.getElementById('mkSlug');
    const metricsStrip = document.getElementById('mkMetricsStrip');

    nombreInput.addEventListener('input', () => {
      if (!idHidden.value) slugInput.value = slugify(nombreInput.value);
    });

    const reset = () => {
      form.reset();
      idHidden.value = '';
      idDisplay.value = 'Automático';
      metricsStrip.hidden = true;
      btnDeleteTop.disabled = true;
    };

    const reload = async () => {
      const { registros } = await apiFetch('/api/cruds/marketplace');
      cache = registros;
      tbody.innerHTML = registros
        .map((r) => `
          <tr data-status="${esc(r.estatus)}">
            <td class="cg-col-id">#${r.marketplace_id}</td>
            <td><strong>${esc(r.nombre_tienda)}</strong><br><small class="cg-muted">/tienda/${esc(r.slug_url)} • ${esc(r.razon_social)}</small></td>
            <td><strong>${esc(r.nivel_reputacion)}</strong> • ★ ${esc(r.calificacion_fmt)}<br><small class="cg-muted">${r.total_ventas_completadas} ventas • ${r.total_calificaciones} calif.</small></td>
            <td class="th-center"><span class="cg-badge badge-${esc(r.estado_slug)}">${esc(r.estatus)}</span></td>
            <td class="th-center">
              <div class="cg-row-actions">
                <button type="button" class="cg-action-btn" data-action="edit" data-id="${r.marketplace_id}"><i class="fa fa-pencil-square-o"></i><span>Editar</span></button>
                <button type="button" class="cg-action-btn" data-action="${r.es_activo ? 'deactivate' : 'activate'}" data-id="${r.marketplace_id}">
                  <i class="fa ${r.es_activo ? 'fa-times-circle-o' : 'fa-check-circle-o'}"></i><span>${r.es_activo ? 'Inactivar' : 'Activar'}</span>
                </button>
                <button type="button" class="cg-action-btn" data-action="delete" data-id="${r.marketplace_id}"><i class="fa fa-trash-o"></i><span>Eliminar</span></button>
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
        actor_id: document.getElementById('mkActor').value,
        nombre_tienda: nombreInput.value.trim(),
        slug_url: slugInput.value.trim(),
        eslogan: document.getElementById('mkEslogan').value.trim(),
        politicas_devolucion: document.getElementById('mkDevolucion').value.trim(),
        politicas_despacho: document.getElementById('mkDespacho').value.trim(),
        nivel_reputacion: document.getElementById('mkNivel').value,
        estatus: document.getElementById('mkEstatus').value,
      };
      try {
        const res = await apiFetch(editing ? `/api/cruds/marketplace/${editing}` : '/api/cruds/marketplace', {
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
        const r = cache.find((x) => String(x.marketplace_id) === id);
        if (!r) return;
        idHidden.value = r.marketplace_id;
        idDisplay.value = `#${r.marketplace_id}`;
        document.getElementById('mkActor').value = r.actor_id;
        nombreInput.value = r.nombre_tienda;
        slugInput.value = r.slug_url;
        document.getElementById('mkEslogan').value = r.eslogan || '';
        document.getElementById('mkDevolucion').value = r.politicas_devolucion || '';
        document.getElementById('mkDespacho').value = r.politicas_despacho || '';
        document.getElementById('mkNivel').value = r.nivel_reputacion;
        document.getElementById('mkEstatus').value = r.estatus;
        document.getElementById('mkMetricCalif').textContent = r.calificacion_fmt;
        document.getElementById('mkMetricVentas').textContent = r.total_ventas_completadas;
        document.getElementById('mkMetricTotalCalif').textContent = r.total_calificaciones;
        metricsStrip.hidden = false;
        btnDeleteTop.disabled = false;
      } else if (action === 'activate' || action === 'deactivate') {
        try {
          const res = await apiFetch(`/api/cruds/marketplace/${id}/status`, {
            method: 'PATCH',
            body: JSON.stringify({ estatus: action === 'activate' ? 'ACTIVO' : 'INACTIVO' }),
          });
          showFeedback(res.mensaje);
          await reload();
        } catch (err) { showFeedback(err.message, 'error'); }
      } else if (action === 'delete') {
        if (!confirm(`¿Eliminar tienda #${id}?`)) return;
        try {
          const res = await apiFetch(`/api/cruds/marketplace/${id}`, { method: 'DELETE' });
          showFeedback(res.mensaje);
          if (idHidden.value === id) reset();
          await reload();
        } catch (err) { showFeedback(err.message, 'error'); }
      }
    });

    btnDeleteTop?.addEventListener('click', async () => {
      if (!idHidden.value || !confirm(`¿Eliminar tienda #${idHidden.value}?`)) return;
      try {
        const res = await apiFetch(`/api/cruds/marketplace/${idHidden.value}`, { method: 'DELETE' });
        showFeedback(res.mensaje);
        reset();
        await reload();
      } catch (err) { showFeedback(err.message, 'error'); }
    });
  }

  /* ===================== 2. PRODUCTOS E INVENTARIO ===================== */
  if (modulo === 'productos') {
    const form = document.getElementById('productoForm');
    const idHidden = document.getElementById('prodIdHidden');
    const idDisplay = document.getElementById('prodIdDisplay');
    const nombreInput = document.getElementById('prodNombre');
    const slugInput = document.getElementById('prodSlug');
    const catSelect = document.getElementById('prodCategoria');
    const subSelect = document.getElementById('prodSubesp');
    const ivaToggle = document.getElementById('prodIva');
    const fleteToggle = document.getElementById('prodFlete');

    const syncToggles = () => {
      document.getElementById('prodIvaText').textContent = ivaToggle.checked ? 'Sí' : 'No';
      document.getElementById('prodFleteText').textContent = fleteToggle.checked ? 'Sí' : 'No';
    };
    ivaToggle.addEventListener('change', syncToggles);
    fleteToggle.addEventListener('change', syncToggles);

    const filterSubesp = (keepVal = '') => {
      const catId = catSelect.value;
      Array.from(subSelect.options).forEach((opt) => {
        if (!opt.value) return;
        opt.hidden = Boolean(catId && opt.dataset.cat !== catId);
      });
      if (keepVal) subSelect.value = keepVal;
      else if (subSelect.selectedOptions[0]?.hidden) subSelect.value = '';
    };
    catSelect.addEventListener('change', () => filterSubesp());

    nombreInput.addEventListener('input', () => {
      if (!idHidden.value) slugInput.value = slugify(nombreInput.value);
    });

    const reset = () => {
      form.reset();
      idHidden.value = '';
      idDisplay.value = 'Automático';
      ivaToggle.checked = true;
      fleteToggle.checked = false;
      btnDeleteTop.disabled = true;
      syncToggles();
      filterSubesp();
    };

    const reload = async () => {
      const { registros } = await apiFetch('/api/cruds/productos');
      cache = registros;
      tbody.innerHTML = registros
        .map((r) => `
          <tr data-status="${esc(r.estatus)}" data-oferta="${r.tiene_oferta ? '1' : '0'}" data-flete="${r.es_flete ? '1' : '0'}">
            <td class="cg-col-id">#${r.producto_id}</td>
            <td><strong>${esc(r.nombre_producto)}</strong><br><small class="cg-muted">SKU: ${esc(r.sku_interno)} • ${esc(r.actor_nombre)}</small></td>
            <td>
              ${r.tiene_oferta ? `<strong>$${esc(r.oferta_fmt)}</strong> <small class="cg-muted">(Antes $${esc(r.precio_fmt)})</small>` : `<strong>$${esc(r.precio_fmt)}</strong>`}<br>
              <small class="cg-muted">Stock: ${r.cantidad_disp} ${esc(r.codigo_unidad)}${r.es_flete ? ' • Flete Pesado' : ''}</small>
            </td>
            <td class="th-center"><span class="cg-badge badge-${esc(r.estado_slug)}">${esc(r.estatus)}</span></td>
            <td class="th-center">
              <div class="cg-row-actions">
                <button type="button" class="cg-action-btn" data-action="edit" data-id="${r.producto_id}"><i class="fa fa-pencil-square-o"></i><span>Editar</span></button>
                <button type="button" class="cg-action-btn" data-action="${r.es_disponible ? 'deactivate' : 'activate'}" data-id="${r.producto_id}">
                  <i class="fa ${r.es_disponible ? 'fa-times-circle-o' : 'fa-check-circle-o'}"></i><span>${r.es_disponible ? 'Inactivar' : 'Activar'}</span>
                </button>
                <button type="button" class="cg-action-btn" data-action="delete" data-id="${r.producto_id}"><i class="fa fa-trash-o"></i><span>Eliminar</span></button>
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
        actor_id: document.getElementById('prodActor').value,
        categoria_id: catSelect.value,
        subespecialidad_id: subSelect.value,
        unidad_medida_id: document.getElementById('prodUnidad').value,
        sku_interno: document.getElementById('prodSku').value.trim(),
        codigo_ean_upc: document.getElementById('prodEan').value.trim(),
        nombre_producto: nombreInput.value.trim(),
        slug_producto: slugInput.value.trim(),
        desc_producto: document.getElementById('prodDesc').value.trim(),
        tipo_producto: document.getElementById('prodTipo').value,
        tipo_oferta: document.getElementById('prodTipoOferta').value,
        condicion_producto: document.getElementById('prodCondicion').value,
        marca: document.getElementById('prodMarca').value.trim(),
        modelo_referencia: document.getElementById('prodModelo').value.trim(),
        precio_dolar: document.getElementById('prodPrecio').value,
        precio_oferta_dolar: document.getElementById('prodOferta').value,
        aplica_iva: ivaToggle.checked,
        cantidad_disp: document.getElementById('prodStock').value,
        stock_minimo_alerta: document.getElementById('prodMinAlerta').value,
        pedido_minimo: document.getElementById('prodPedidoMin').value,
        peso_kg: document.getElementById('prodPeso').value,
        tiempo_despacho_horas: document.getElementById('prodDespacho').value,
        requiere_flete_pesado: fleteToggle.checked,
        estatus: document.getElementById('prodEstatus').value,
      };
      try {
        const res = await apiFetch(editing ? `/api/cruds/productos/${editing}` : '/api/cruds/productos', {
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
        const r = cache.find((x) => String(x.producto_id) === id);
        if (!r) return;
        idHidden.value = r.producto_id;
        idDisplay.value = `#${r.producto_id}`;
        document.getElementById('prodActor').value = r.actor_id;
        catSelect.value = r.categoria_id;
        filterSubesp(String(r.subespecialidad_id));
        document.getElementById('prodUnidad').value = r.unidad_medida_id;
        document.getElementById('prodSku').value = r.sku_interno;
        document.getElementById('prodEan').value = r.codigo_ean_upc || '';
        nombreInput.value = r.nombre_producto;
        slugInput.value = r.slug_producto;
        document.getElementById('prodDesc').value = r.desc_producto;
        document.getElementById('prodTipo').value = r.tipo_producto;
        document.getElementById('prodTipoOferta').value = r.tipo_oferta;
        document.getElementById('prodCondicion').value = r.condicion_producto;
        document.getElementById('prodMarca').value = r.marca || '';
        document.getElementById('prodModelo').value = r.modelo_referencia || '';
        document.getElementById('prodPrecio').value = r.precio_dolar;
        document.getElementById('prodOferta').value = r.precio_oferta_dolar || '';
        ivaToggle.checked = Boolean(r.aplica_iva_bool);
        document.getElementById('prodStock').value = r.cantidad_disp;
        document.getElementById('prodMinAlerta').value = r.stock_minimo_alerta;
        document.getElementById('prodPedidoMin').value = r.pedido_minimo;
        document.getElementById('prodPeso').value = r.peso_kg || '';
        document.getElementById('prodDespacho').value = r.tiempo_despacho_horas;
        fleteToggle.checked = Boolean(r.es_flete);
        document.getElementById('prodEstatus').value = r.estatus;
        btnDeleteTop.disabled = false;
        syncToggles();
      } else if (action === 'activate' || action === 'deactivate') {
        try {
          const res = await apiFetch(`/api/cruds/productos/${id}/status`, {
            method: 'PATCH',
            body: JSON.stringify({ estatus: action === 'activate' ? 'DISPONIBLE' : 'INACTIVO' }),
          });
          showFeedback(res.mensaje);
          await reload();
        } catch (err) { showFeedback(err.message, 'error'); }
      } else if (action === 'delete') {
        if (!confirm(`¿Eliminar producto #${id}?`)) return;
        try {
          const res = await apiFetch(`/api/cruds/productos/${id}`, { method: 'DELETE' });
          showFeedback(res.mensaje);
          if (idHidden.value === id) reset();
          await reload();
        } catch (err) { showFeedback(err.message, 'error'); }
      }
    });

    btnDeleteTop?.addEventListener('click', async () => {
      if (!idHidden.value || !confirm(`¿Eliminar producto #${idHidden.value}?`)) return;
      try {
        const res = await apiFetch(`/api/cruds/productos/${idHidden.value}`, { method: 'DELETE' });
        showFeedback(res.mensaje);
        reset();
        await reload();
      } catch (err) { showFeedback(err.message, 'error'); }
    });
  }

  /* ===================== 3. VITRINA MARKETPLACE ===================== */
  if (modulo === 'productos-marketplace') {
    const form = document.getElementById('pubMarketForm');
    const tiendaSelect = document.getElementById('pmTienda');
    const prodSelect = document.getElementById('pmProducto');
    const destToggle = document.getElementById('pmDestacado');
    const destText = document.getElementById('pmDestacadoText');

    const syncDest = () => {
      destText.textContent = destToggle.checked ? '★ Destacado' : 'Normal';
    };
    destToggle.addEventListener('change', syncDest);

    const filterProdsByTienda = (keepProd = '') => {
      const actorId = tiendaSelect.selectedOptions[0]?.dataset.actor || '';
      Array.from(prodSelect.options).forEach((opt) => {
        if (!opt.value) return;
        opt.hidden = Boolean(actorId && opt.dataset.actor !== actorId);
      });
      if (keepProd) prodSelect.value = keepProd;
      else if (prodSelect.selectedOptions[0]?.hidden) prodSelect.value = '';
    };
    tiendaSelect.addEventListener('change', () => filterProdsByTienda());

    const reset = () => {
      form.reset();
      destToggle.checked = false;
      syncDest();
      filterProdsByTienda();
    };

    const reload = async () => {
      const { registros } = await apiFetch('/api/cruds/productos-marketplace');
      cache = registros;
      tbody.innerHTML = registros
        .map((r) => `
          <tr data-status="${esc(r.estatus_publicacion)}" data-destacado="${r.es_destacado ? '1' : '0'}">
            <td class="cg-col-id">#${r.marketplace_id}-${r.producto_id}</td>
            <td><strong>${esc(r.nombre_producto)}</strong><br><small class="cg-muted">SKU: ${esc(r.sku_interno)} • ${esc(r.nombre_tienda)}</small></td>
            <td><strong>${r.es_destacado ? '★ Destacado' : 'Normal'}</strong><br><small class="cg-muted">Posición ${r.orden_vitrina}</small></td>
            <td class="th-center"><span class="cg-badge badge-${esc(r.estado_slug)}">${esc(r.estatus_publicacion)}</span></td>
            <td class="th-center">
              <div class="cg-row-actions">
                <button type="button" class="cg-action-btn" data-action="edit" data-key="${esc(r.clave_compuesta)}"><i class="fa fa-pencil-square-o"></i><span>Editar</span></button>
                <button type="button" class="cg-action-btn" data-action="${r.es_publicado ? 'hide' : 'publish'}" data-key="${esc(r.clave_compuesta)}">
                  <i class="fa ${r.es_publicado ? 'fa-eye-slash' : 'fa-eye'}"></i><span>${r.es_publicado ? 'Ocultar' : 'Publicar'}</span>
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
        const res = await apiFetch('/api/cruds/productos-marketplace', {
          method: 'POST',
          body: JSON.stringify({
            marketplace_id: tiendaSelect.value,
            producto_id: prodSelect.value,
            orden_vitrina: document.getElementById('pmOrden').value,
            estatus_publicacion: document.getElementById('pmEstatus').value,
            destacado_tienda: destToggle.checked,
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
      const [mpId, actorId, prodId] = btn.dataset.key.split('|');
      const action = btn.dataset.action;

      if (action === 'edit') {
        const r = cache.find((x) => x.clave_compuesta === btn.dataset.key);
        if (!r) return;
        tiendaSelect.value = r.marketplace_id;
        filterProdsByTienda(String(r.producto_id));
        document.getElementById('pmOrden').value = r.orden_vitrina;
        document.getElementById('pmEstatus').value = r.estatus_publicacion;
        destToggle.checked = Boolean(r.es_destacado);
        syncDest();
      } else if (action === 'hide' || action === 'publish') {
        try {
          const res = await apiFetch(`/api/cruds/productos-marketplace/${mpId}/${actorId}/${prodId}/status`, {
            method: 'PATCH',
            body: JSON.stringify({ estatus_publicacion: action === 'publish' ? 'PUBLICADO' : 'OCULTO' }),
          });
          showFeedback(res.mensaje);
          await reload();
        } catch (err) { showFeedback(err.message, 'error'); }
      } else if (action === 'delete') {
        if (!confirm('¿Quitar este producto de la vitrina?')) return;
        try {
          const res = await apiFetch(`/api/cruds/productos-marketplace/${mpId}/${actorId}/${prodId}`, { method: 'DELETE' });
          showFeedback(res.mensaje);
          await reload();
        } catch (err) { showFeedback(err.message, 'error'); }
      }
    });
  }
});
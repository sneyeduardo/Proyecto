document.addEventListener('DOMContentLoaded', () => {
  const wrapper = document.querySelector('.cg-crud-wrapper');
  if (!wrapper) return;

  const entidad = wrapper.dataset.entidad;
  const apiBase = `/api/cruds/${entidad}`;

  const form = document.getElementById('catalogCrudForm');
  const idHidden = document.getElementById('recordIdHidden');
  const idDisplay = document.getElementById('recordIdDisplay');
  const parentSelect = document.getElementById('parentSelect');
  const extraInput = document.getElementById('extraInput');
  const descInput = document.getElementById('descInput');
  const charCount = document.getElementById('charCount');
  const statusSwitch = document.getElementById('statusSwitch');
  const statusSwitchText = document.getElementById('statusSwitchText');
  const statusChip = document.getElementById('statusChip');
  const feedback = document.getElementById('crudFeedback');

  const btnNew = document.getElementById('btnCrudNew');
  const btnSaveTop = document.getElementById('btnCrudSave');
  const btnDeleteTop = document.getElementById('btnCrudDelete');

  const searchInput = document.getElementById('searchInput');
  const filterByParent = document.getElementById('filterByParent');
  const segBtns = document.querySelectorAll('.cg-seg-btn');
  const tbody = document.getElementById('catalogTableBody');

  let activeStatusFilter = 'ALL';

  const showFeedback = (msg, type = 'success') => {
    if (!feedback) return;
    feedback.textContent = msg;
    feedback.className = `cg-crud-feedback is-${type}`;
    feedback.hidden = false;
  };

  const syncStatusUi = () => {
    const activo = Boolean(statusSwitch?.checked);
    if (statusSwitchText) statusSwitchText.textContent = activo ? 'ACTIVO' : 'INACTIVO';
    if (statusChip) {
      statusChip.textContent = activo ? 'Activo' : 'Inactivo';
      statusChip.classList.toggle('is-active', activo);
    }
  };

  const syncCounter = () => {
    if (charCount && descInput) charCount.textContent = String(descInput.value.length);
  };

  const resetForm = () => {
    if (idHidden) idHidden.value = '';
    if (idDisplay) idDisplay.value = 'Nuevo (Automático)';
    if (parentSelect) parentSelect.value = '';
    if (extraInput) extraInput.value = '';
    if (descInput) descInput.value = '';
    if (statusSwitch) statusSwitch.checked = true;
    if (btnDeleteTop) btnDeleteTop.disabled = true;
    syncStatusUi();
    syncCounter();
    descInput?.focus();
  };

  const applyFilters = () => {
    const query = (searchInput?.value || '').trim().toLowerCase();
    const parentVal = filterByParent?.value || '';

    tbody?.querySelectorAll('tr').forEach((tr) => {
      const text = tr.textContent.toLowerCase();
      const status = tr.dataset.status || '';
      const rowParent = tr.dataset.parentId || '';

      const matchQuery = !query || text.includes(query);
      const matchStatus = activeStatusFilter === 'ALL' || status === activeStatusFilter;
      const matchParent = !parentVal || rowParent === parentVal;

      tr.hidden = !(matchQuery && matchStatus && matchParent);
    });
  };

  const renderRows = (registros) => {
    if (!tbody) return;
    const hasParent = Boolean(parentSelect);
    const hasExtra = Boolean(extraInput);

    tbody.innerHTML = registros
      .map((r) => {
        const activo = r.status === 'ACTIVO';
        return `
          <tr data-id="${r.id}" data-desc="${String(r.descripcion).replace(/"/g, '&quot;')}" data-status="${r.status}" data-parent-id="${r.parent_id || ''}" data-extra="${String(r.extra_val || '').replace(/"/g, '&quot;')}">
            <td class="cg-col-id">#${r.id}</td>
            ${hasParent ? `<td class="cg-col-fk">${r.parent_label} (${r.parent_id})</td>` : ''}
            ${hasExtra ? `<td class="cg-col-extra">${r.extra_val || ''}</td>` : ''}
            <td class="cg-col-desc">${r.descripcion}</td>
            <td class="th-center">
              <span class="cg-badge ${activo ? 'badge-activa' : 'badge-inactiva'}">${r.status}</span>
            </td>
            <td class="th-center">
              <div class="cg-row-actions">
                <button type="button" class="cg-action-btn" data-action="edit" data-id="${r.id}">
                  <i class="fa fa-pencil-square-o"></i><span>Editar</span>
                </button>
                <button type="button" class="cg-action-btn" data-action="${activo ? 'deactivate' : 'activate'}" data-id="${r.id}">
                  <i class="fa ${activo ? 'fa-times-circle-o' : 'fa-check-circle-o'}"></i>
                  <span>${activo ? 'Inactivar' : 'Activar'}</span>
                </button>
                <button type="button" class="cg-action-btn" data-action="delete" data-id="${r.id}">
                  <i class="fa fa-trash-o"></i><span>Eliminar</span>
                </button>
              </div>
            </td>
          </tr>
        `;
      })
      .join('');

    applyFilters();
  };

  const reloadTable = async () => {
    const res = await fetch(apiBase);
    const data = await res.json();
    if (data.ok) renderRows(data.registros);
  };

  const deleteById = async (id) => {
    if (!confirm(`¿Seguro que deseas eliminar el registro #${id}? Esta acción no se puede deshacer.`)) return;

    const res = await fetch(`${apiBase}/${id}`, { method: 'DELETE' });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      showFeedback(data.error || 'No se pudo eliminar.', 'error');
      return;
    }

    showFeedback(data.mensaje, 'success');
    if (idHidden?.value === String(id)) resetForm();
    await reloadTable();
  };

  // Eventos de formulario
  descInput?.addEventListener('input', syncCounter);
  statusSwitch?.addEventListener('change', syncStatusUi);
  btnNew?.addEventListener('click', resetForm);
  btnSaveTop?.addEventListener('click', () => form?.requestSubmit());
  btnDeleteTop?.addEventListener('click', () => {
    if (idHidden?.value) deleteById(idHidden.value);
  });

  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const editingId = idHidden?.value.trim();
    const payload = {
      descripcion: descInput?.value.trim() || '',
      status: statusSwitch?.checked ? 'ACTIVO' : 'INACTIVO',
      parent_id: parentSelect?.value || null,
      extra_val: extraInput?.value.trim() || null,
    };

    const url = editingId ? `${apiBase}/${editingId}` : apiBase;
    const method = editingId ? 'PUT' : 'POST';

    try {
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (!res.ok || !data.ok) {
        showFeedback(data.error || 'Error guardando registro.', 'error');
        return;
      }

      showFeedback(data.mensaje, 'success');
      resetForm();
      await reloadTable();
    } catch {
      showFeedback('Error de conexión con el servidor.', 'error');
    }
  });

  // Eventos de tabla (Editar / Activar / Inactivar / Eliminar)
  tbody?.addEventListener('click', async (e) => {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;

    const { action, id } = btn.dataset;
    const row = btn.closest('tr');

    if (action === 'edit' && row) {
      if (idHidden) idHidden.value = id;
      if (idDisplay) idDisplay.value = `#${id}`;
      if (descInput) descInput.value = row.dataset.desc || '';
      if (parentSelect) parentSelect.value = row.dataset.parentId || '';
      if (extraInput) extraInput.value = row.dataset.extra || '';
      if (statusSwitch) statusSwitch.checked = row.dataset.status === 'ACTIVO';
      if (btnDeleteTop) btnDeleteTop.disabled = false;
      syncStatusUi();
      syncCounter();
      wrapper.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }

    if (action === 'activate' || action === 'deactivate') {
      const status = action === 'activate' ? 'ACTIVO' : 'INACTIVO';
      const res = await fetch(`${apiBase}/${id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      const data = await res.json();
      showFeedback(data.ok ? data.mensaje : data.error, data.ok ? 'success' : 'error');
      if (data.ok) await reloadTable();
      return;
    }

    if (action === 'delete') {
      await deleteById(id);
    }
  });

  // Filtros en vivo
  searchInput?.addEventListener('input', applyFilters);
  filterByParent?.addEventListener('change', applyFilters);
  segBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      segBtns.forEach((b) => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      activeStatusFilter = btn.dataset.statusFilter;
      applyFilters();
    });
  });

  syncStatusUi();
  syncCounter();
});
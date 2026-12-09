document.addEventListener('DOMContentLoaded', () => {
  const wrapper = document.querySelector('.cg-crud-wrapper[data-modulo]');
  if (!wrapper) return;

  const modulo = wrapper.dataset.modulo;
  const feedback = document.getElementById('crudFeedback');
  const tbody = document.getElementById('seguridadTableBody');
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

  /* ===================== 1. USUARIOS ===================== */
  if (modulo === 'usuarios') {
    const form = document.getElementById('usuarioForm');
    const idHidden = document.getElementById('usrIdHidden');
    const idDisplay = document.getElementById('usrIdDisplay');
    const emailVerif = document.getElementById('usrEmailVerif');
    const mfa = document.getElementById('usrMfa');

    const syncChecks = () => {
      document.getElementById('usrEmailVerifText').textContent = emailVerif.checked ? 'Sí' : 'No';
      document.getElementById('usrMfaText').textContent = mfa.checked ? 'Sí' : 'No';
    };
    emailVerif.addEventListener('change', syncChecks);
    mfa.addEventListener('change', syncChecks);

    const reset = () => {
      form.reset();
      idHidden.value = '';
      idDisplay.value = 'Automático';
      document.getElementById('usrPassReq').hidden = false;
      btnDeleteTop.disabled = true;
      syncChecks();
    };

    const reload = async () => {
      const { registros } = await apiFetch('/api/cruds/usuarios');
      cache = registros;
      tbody.innerHTML = registros
        .map((r) => `
          <tr data-status="${esc(r.estado_cuenta)}">
            <td class="cg-col-id">${esc(r.tipo_documento)}-${esc(r.numero_documento)}</td>
            <td><strong>${esc(r.nombre_mostrar)}</strong><br><small class="cg-muted">${esc(r.email)}</small></td>
            <td><strong>${esc(r.tipo_usuario)}</strong></td>
            <td class="th-center"><span class="cg-badge badge-${esc(r.estado_slug)}">${esc(r.estado_cuenta)}</span></td>
            <td class="th-center">
              <div class="cg-row-actions">
                <button type="button" class="cg-action-btn" data-action="edit" data-id="${r.usuario_id}"><i class="fa fa-pencil-square-o"></i><span>Editar</span></button>
                <button type="button" class="cg-action-btn" data-action="${r.es_activo ? 'block' : 'activate'}" data-id="${r.usuario_id}">
                  <i class="fa ${r.es_activo ? 'fa-lock' : 'fa-unlock'}"></i><span>${r.es_activo ? 'Bloquear' : 'Activar'}</span>
                </button>
                <button type="button" class="cg-action-btn" data-action="delete" data-id="${r.usuario_id}"><i class="fa fa-trash-o"></i><span>Eliminar</span></button>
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
        tipo_documento: document.getElementById('usrTipoDoc').value,
        numero_documento: document.getElementById('usrNumDoc').value.trim(),
        tipo_usuario: document.getElementById('usrTipo').value,
        actor_id: document.getElementById('usrActor').value || null,
        email: document.getElementById('usrEmail').value.trim(),
        nombre_mostrar: document.getElementById('usrNombre').value.trim(),
        password: document.getElementById('usrPassword').value,
        email_verificado: emailVerif.checked,
        requiere_mfa_otp: mfa.checked,
        estado_cuenta: document.getElementById('usrEstado').value,
      };
      try {
        const res = await apiFetch(editing ? `/api/cruds/usuarios/${editing}` : '/api/cruds/usuarios', {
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
        const r = cache.find((x) => String(x.usuario_id) === id);
        if (!r) return;
        idHidden.value = r.usuario_id;
        idDisplay.value = `#${r.usuario_id}`;
        document.getElementById('usrTipoDoc').value = r.tipo_documento;
        document.getElementById('usrNumDoc').value = r.numero_documento;
        document.getElementById('usrTipo').value = r.tipo_usuario;
        document.getElementById('usrActor').value = r.actor_id || '';
        document.getElementById('usrEmail').value = r.email;
        document.getElementById('usrNombre').value = r.nombre_mostrar;
        document.getElementById('usrPassword').value = '';
        document.getElementById('usrPassReq').hidden = true;
        emailVerif.checked = Boolean(r.email_verificado);
        mfa.checked = Boolean(r.requiere_mfa_otp);
        document.getElementById('usrEstado').value = r.estado_cuenta;
        btnDeleteTop.disabled = false;
        syncChecks();
      } else if (action === 'block' || action === 'activate') {
        try {
          const res = await apiFetch(`/api/cruds/usuarios/${id}/status`, {
            method: 'PATCH',
            body: JSON.stringify({ estado_cuenta: action === 'activate' ? 'ACTIVO' : 'BLOQUEADO' }),
          });
          showFeedback(res.mensaje);
          await reload();
        } catch (err) { showFeedback(err.message, 'error'); }
      } else if (action === 'delete') {
        if (!confirm(`¿Eliminar usuario #${id}?`)) return;
        try {
          const res = await apiFetch(`/api/cruds/usuarios/${id}`, { method: 'DELETE' });
          showFeedback(res.mensaje);
          if (idHidden.value === id) reset();
          await reload();
        } catch (err) { showFeedback(err.message, 'error'); }
      }
    });

    btnDeleteTop?.addEventListener('click', async () => {
      if (!idHidden.value || !confirm(`¿Eliminar usuario #${idHidden.value}?`)) return;
      try {
        const res = await apiFetch(`/api/cruds/usuarios/${idHidden.value}`, { method: 'DELETE' });
        showFeedback(res.mensaje);
        reset();
        await reload();
      } catch (err) { showFeedback(err.message, 'error'); }
    });
  }

  /* ===================== 2. MÓDULOS DEL SISTEMA ===================== */
  if (modulo === 'modulos-sistema') {
    const form = document.getElementById('moduloForm');
    const idHidden = document.getElementById('modIdHidden');
    const idDisplay = document.getElementById('modIdDisplay');

    const reset = () => {
      form.reset();
      idHidden.value = '';
      idDisplay.value = 'Automático';
      btnDeleteTop.disabled = true;
    };

    const reload = async () => {
      const { registros } = await apiFetch('/api/cruds/modulos-sistema');
      cache = registros;
      tbody.innerHTML = registros
        .map((r) => `
          <tr data-status="${esc(r.activo)}">
            <td class="cg-col-id">#${r.modulo_id}</td>
            <td><strong>${esc(r.codigo_modulo)}</strong> • ${esc(r.nombre)}<br><small class="cg-muted">${esc(r.descripcion || '')}</small></td>
            <td class="th-center"><span class="cg-badge badge-${esc(r.estado_slug)}">${esc(r.activo)}</span></td>
            <td class="th-center">
              <div class="cg-row-actions">
                <button type="button" class="cg-action-btn" data-action="edit" data-id="${r.modulo_id}"><i class="fa fa-pencil-square-o"></i><span>Editar</span></button>
                <button type="button" class="cg-action-btn" data-action="${r.es_activo ? 'deactivate' : 'activate'}" data-id="${r.modulo_id}">
                  <i class="fa ${r.es_activo ? 'fa-times-circle-o' : 'fa-check-circle-o'}"></i><span>${r.es_activo ? 'Inactivar' : 'Activar'}</span>
                </button>
                <button type="button" class="cg-action-btn" data-action="delete" data-id="${r.modulo_id}"><i class="fa fa-trash-o"></i><span>Eliminar</span></button>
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
        codigo_modulo: document.getElementById('modCodigo').value.trim(),
        nombre: document.getElementById('modNombre').value.trim(),
        descripcion: document.getElementById('modDesc').value.trim(),
        activo: document.getElementById('modEstado').value,
      };
      try {
        const res = await apiFetch(editing ? `/api/cruds/modulos-sistema/${editing}` : '/api/cruds/modulos-sistema', {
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
        const r = cache.find((x) => String(x.modulo_id) === id);
        if (!r) return;
        idHidden.value = r.modulo_id;
        idDisplay.value = `#${r.modulo_id}`;
        document.getElementById('modCodigo').value = r.codigo_modulo;
        document.getElementById('modNombre').value = r.nombre;
        document.getElementById('modDesc').value = r.descripcion || '';
        document.getElementById('modEstado').value = r.activo;
        btnDeleteTop.disabled = false;
      } else if (action === 'activate' || action === 'deactivate') {
        try {
          const res = await apiFetch(`/api/cruds/modulos-sistema/${id}/status`, {
            method: 'PATCH',
            body: JSON.stringify({ activo: action === 'activate' ? 'ACTIVO' : 'INACTIVO' }),
          });
          showFeedback(res.mensaje);
          await reload();
        } catch (err) { showFeedback(err.message, 'error'); }
      } else if (action === 'delete') {
        if (!confirm(`¿Eliminar módulo #${id}?`)) return;
        try {
          const res = await apiFetch(`/api/cruds/modulos-sistema/${id}`, { method: 'DELETE' });
          showFeedback(res.mensaje);
          if (idHidden.value === id) reset();
          await reload();
        } catch (err) { showFeedback(err.message, 'error'); }
      }
    });

    btnDeleteTop?.addEventListener('click', async () => {
      if (!idHidden.value || !confirm(`¿Eliminar módulo #${idHidden.value}?`)) return;
      try {
        const res = await apiFetch(`/api/cruds/modulos-sistema/${idHidden.value}`, { method: 'DELETE' });
        showFeedback(res.mensaje);
        reset();
        await reload();
      } catch (err) { showFeedback(err.message, 'error'); }
    });
  }

  /* ===================== 3. ROLES Y PERFILES ===================== */
  if (modulo === 'roles') {
    const form = document.getElementById('rolForm');
    const idHidden = document.getElementById('rolIdHidden');
    const idDisplay = document.getElementById('rolIdDisplay');
    const sisToggle = document.getElementById('rolSistema');
    const sisText = document.getElementById('rolSistemaText');

    sisToggle.addEventListener('change', () => {
      sisText.textContent = sisToggle.checked ? 'Sí' : 'No';
    });

    const reset = () => {
      form.reset();
      idHidden.value = '';
      idDisplay.value = 'Automático';
      sisToggle.checked = false;
      sisText.textContent = 'No';
      btnDeleteTop.disabled = true;
    };

    const reload = async () => {
      const { registros } = await apiFetch('/api/cruds/roles');
      cache = registros;
      tbody.innerHTML = registros
        .map((r) => `
          <tr data-status="${esc(r.activo)}">
            <td class="cg-col-id">#${r.rol_id}</td>
            <td><strong>${esc(r.codigo_rol)}</strong> • ${esc(r.nombre)}<br><small class="cg-muted">${esc(r.ambito_aplicacion)}${r.es_sistema_bool ? ' • Sistema' : ''}</small></td>
            <td class="th-center"><span class="cg-badge badge-${esc(r.estado_slug)}">${esc(r.activo)}</span></td>
            <td class="th-center">
              <div class="cg-row-actions">
                <button type="button" class="cg-action-btn" data-action="edit" data-id="${r.rol_id}"><i class="fa fa-pencil-square-o"></i><span>Editar</span></button>
                <button type="button" class="cg-action-btn" data-action="${r.es_activo ? 'deactivate' : 'activate'}" data-id="${r.rol_id}">
                  <i class="fa ${r.es_activo ? 'fa-times-circle-o' : 'fa-check-circle-o'}"></i><span>${r.es_activo ? 'Inactivar' : 'Activar'}</span>
                </button>
                ${r.es_sistema_bool ? '' : `<button type="button" class="cg-action-btn" data-action="delete" data-id="${r.rol_id}"><i class="fa fa-trash-o"></i><span>Eliminar</span></button>`}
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
        codigo_rol: document.getElementById('rolCodigo').value.trim(),
        nombre: document.getElementById('rolNombre').value.trim(),
        ambito_aplicacion: document.getElementById('rolAmbito').value,
        es_rol_sistema: sisToggle.checked,
        descripcion: document.getElementById('rolDesc').value.trim(),
        activo: document.getElementById('rolEstado').value,
      };
      try {
        const res = await apiFetch(editing ? `/api/cruds/roles/${editing}` : '/api/cruds/roles', {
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
        const r = cache.find((x) => String(x.rol_id) === id);
        if (!r) return;
        idHidden.value = r.rol_id;
        idDisplay.value = `#${r.rol_id}`;
        document.getElementById('rolCodigo').value = r.codigo_rol;
        document.getElementById('rolNombre').value = r.nombre;
        document.getElementById('rolAmbito').value = r.ambito_aplicacion;
        sisToggle.checked = Boolean(r.es_rol_sistema);
        sisText.textContent = sisToggle.checked ? 'Sí' : 'No';
        document.getElementById('rolDesc').value = r.descripcion || '';
        document.getElementById('rolEstado').value = r.activo;
        btnDeleteTop.disabled = Boolean(r.es_rol_sistema);
      } else if (action === 'activate' || action === 'deactivate') {
        try {
          const res = await apiFetch(`/api/cruds/roles/${id}/status`, {
            method: 'PATCH',
            body: JSON.stringify({ activo: action === 'activate' ? 'ACTIVO' : 'INACTIVO' }),
          });
          showFeedback(res.mensaje);
          await reload();
        } catch (err) { showFeedback(err.message, 'error'); }
      } else if (action === 'delete') {
        if (!confirm(`¿Eliminar rol #${id}?`)) return;
        try {
          const res = await apiFetch(`/api/cruds/roles/${id}`, { method: 'DELETE' });
          showFeedback(res.mensaje);
          if (idHidden.value === id) reset();
          await reload();
        } catch (err) { showFeedback(err.message, 'error'); }
      }
    });

    btnDeleteTop?.addEventListener('click', async () => {
      if (!idHidden.value || !confirm(`¿Eliminar rol #${idHidden.value}?`)) return;
      try {
        const res = await apiFetch(`/api/cruds/roles/${idHidden.value}`, { method: 'DELETE' });
        showFeedback(res.mensaje);
        reset();
        await reload();
      } catch (err) { showFeedback(err.message, 'error'); }
    });
  }

  /* ===================== 4. PERMISOS ===================== */
  if (modulo === 'permisos') {
    const form = document.getElementById('permisoForm');
    const idHidden = document.getElementById('permIdHidden');
    const idDisplay = document.getElementById('permIdDisplay');

    const reset = () => {
      form.reset();
      idHidden.value = '';
      idDisplay.value = 'Automático';
      btnDeleteTop.disabled = true;
    };

    const reload = async () => {
      const { registros } = await apiFetch('/api/cruds/permisos');
      cache = registros;
      tbody.innerHTML = registros
        .map((r) => `
          <tr data-status="${esc(r.activo)}">
            <td class="cg-col-id">#${r.permiso_id}</td>
            <td><strong>${esc(r.codigo_modulo)}</strong> / ${esc(r.codigo_permiso)}<br><small class="cg-muted">${esc(r.nombre)}</small></td>
            <td class="th-center"><span class="cg-badge badge-${esc(r.estado_slug)}">${esc(r.activo)}</span></td>
            <td class="th-center">
              <div class="cg-row-actions">
                <button type="button" class="cg-action-btn" data-action="edit" data-id="${r.permiso_id}"><i class="fa fa-pencil-square-o"></i><span>Editar</span></button>
                <button type="button" class="cg-action-btn" data-action="${r.es_activo ? 'deactivate' : 'activate'}" data-id="${r.permiso_id}">
                  <i class="fa ${r.es_activo ? 'fa-times-circle-o' : 'fa-check-circle-o'}"></i><span>${r.es_activo ? 'Inactivar' : 'Activar'}</span>
                </button>
                <button type="button" class="cg-action-btn" data-action="delete" data-id="${r.permiso_id}"><i class="fa fa-trash-o"></i><span>Eliminar</span></button>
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
        modulo_id: document.getElementById('permModulo').value,
        codigo_permiso: document.getElementById('permCodigo').value.trim(),
        nombre: document.getElementById('permNombre').value.trim(),
        descripcion: document.getElementById('permDesc').value.trim(),
        activo: document.getElementById('permEstado').value,
      };
      try {
        const res = await apiFetch(editing ? `/api/cruds/permisos/${editing}` : '/api/cruds/permisos', {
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
        const r = cache.find((x) => String(x.permiso_id) === id);
        if (!r) return;
        idHidden.value = r.permiso_id;
        idDisplay.value = `#${r.permiso_id}`;
        document.getElementById('permModulo').value = r.modulo_id;
        document.getElementById('permCodigo').value = r.codigo_permiso;
        document.getElementById('permNombre').value = r.nombre;
        document.getElementById('permDesc').value = r.descripcion || '';
        document.getElementById('permEstado').value = r.activo;
        btnDeleteTop.disabled = false;
      } else if (action === 'activate' || action === 'deactivate') {
        try {
          const res = await apiFetch(`/api/cruds/permisos/${id}/status`, {
            method: 'PATCH',
            body: JSON.stringify({ activo: action === 'activate' ? 'ACTIVO' : 'INACTIVO' }),
          });
          showFeedback(res.mensaje);
          await reload();
        } catch (err) { showFeedback(err.message, 'error'); }
      } else if (action === 'delete') {
        if (!confirm(`¿Eliminar permiso #${id}?`)) return;
        try {
          const res = await apiFetch(`/api/cruds/permisos/${id}`, { method: 'DELETE' });
          showFeedback(res.mensaje);
          if (idHidden.value === id) reset();
          await reload();
        } catch (err) { showFeedback(err.message, 'error'); }
      }
    });

    btnDeleteTop?.addEventListener('click', async () => {
      if (!idHidden.value || !confirm(`¿Eliminar permiso #${idHidden.value}?`)) return;
      try {
        const res = await apiFetch(`/api/cruds/permisos/${idHidden.value}`, { method: 'DELETE' });
        showFeedback(res.mensaje);
        reset();
        await reload();
      } catch (err) { showFeedback(err.message, 'error'); }
    });
  }

  /* ===================== 5. MATRIZ ROLES - PERMISOS ===================== */
  if (modulo === 'roles-permisos') {
    const form = document.getElementById('rolPermisoForm');

    const reset = () => { form.reset(); };

    const reload = async () => {
      const { registros } = await apiFetch('/api/cruds/roles-permisos');
      cache = registros;
      tbody.innerHTML = registros
        .map((r) => {
          const key = `${r.rol_id}|${r.permiso_id}`;
          return `
            <tr data-status="${r.es_permitido ? 'PERMITIDO' : 'DENEGADO'}">
              <td><strong>${esc(r.codigo_rol)}</strong><br><small class="cg-muted">${esc(r.rol_nombre)}</small></td>
              <td><strong>${esc(r.codigo_modulo)}</strong> • ${esc(r.codigo_permiso)}<br><small class="cg-muted">${esc(r.permiso_nombre)}</small></td>
              <td class="th-center"><span class="cg-badge ${r.es_permitido ? 'badge-activa' : 'badge-suspendido'}">${r.es_permitido ? 'PERMITIDO' : 'DENEGADO'}</span></td>
              <td class="th-center">
                <div class="cg-row-actions">
                  <button type="button" class="cg-action-btn" data-action="edit" data-key="${key}"><i class="fa fa-pencil-square-o"></i><span>Editar</span></button>
                  <button type="button" class="cg-action-btn" data-action="${r.es_permitido ? 'deny' : 'allow'}" data-key="${key}">
                    <i class="fa ${r.es_permitido ? 'fa-times-circle-o' : 'fa-check-circle-o'}"></i><span>${r.es_permitido ? 'Denegar' : 'Permitir'}</span>
                  </button>
                  <button type="button" class="cg-action-btn" data-action="delete" data-key="${key}"><i class="fa fa-trash-o"></i><span>Eliminar</span></button>
                </div>
              </td>
            </tr>`;
        })
        .join('');
      applyFilters();
    };

    reload().catch(() => {});
    btnNew?.addEventListener('click', reset);
    btnSaveTop?.addEventListener('click', () => form.requestSubmit());

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const res = await apiFetch('/api/cruds/roles-permisos', {
          method: 'POST',
          body: JSON.stringify({
            rol_id: document.getElementById('rpRol').value,
            permiso_id: document.getElementById('rpPermiso').value,
            permitido: document.getElementById('rpPermitido').value,
          }),
        });
        showFeedback(res.mensaje);
        await reload();
      } catch (err) { showFeedback(err.message, 'error'); }
    });

    tbody.addEventListener('click', async (e) => {
      const btn = e.target.closest('button[data-action]');
      if (!btn) return;
      const [rolId, permId] = btn.dataset.key.split('|');
      const action = btn.dataset.action;

      if (action === 'edit') {
        const r = cache.find((x) => String(x.rol_id) === rolId && String(x.permiso_id) === permId);
        if (!r) return;
        document.getElementById('rpRol').value = r.rol_id;
        document.getElementById('rpPermiso').value = r.permiso_id;
        document.getElementById('rpPermitido').value = r.es_permitido ? '1' : '0';
      } else if (action === 'allow' || action === 'deny') {
        try {
          const res = await apiFetch(`/api/cruds/roles-permisos/${rolId}/${permId}/status`, {
            method: 'PATCH',
            body: JSON.stringify({ permitido: action === 'allow' ? 1 : 0 }),
          });
          showFeedback(res.mensaje);
          await reload();
        } catch (err) { showFeedback(err.message, 'error'); }
      } else if (action === 'delete') {
        if (!confirm('¿Eliminar esta regla de la matriz?')) return;
        try {
          const res = await apiFetch(`/api/cruds/roles-permisos/${rolId}/${permId}`, { method: 'DELETE' });
          showFeedback(res.mensaje);
          await reload();
        } catch (err) { showFeedback(err.message, 'error'); }
      }
    });
  }

  /* ===================== 6. ROLES POR USUARIO ===================== */
  if (modulo === 'roles-usuario') {
    const form = document.getElementById('rolUsuarioForm');
    const activoToggle = document.getElementById('ruActivo');
    const activoText = document.getElementById('ruActivoText');

    activoToggle.addEventListener('change', () => {
      activoText.textContent = activoToggle.checked ? 'ACTIVO' : 'INACTIVO';
    });

    const reset = () => {
      form.reset();
      activoToggle.checked = true;
      activoText.textContent = 'ACTIVO';
    };

    const reload = async () => {
      const { registros } = await apiFetch('/api/cruds/roles-usuario');
      cache = registros;
      tbody.innerHTML = registros
        .map((r) => {
          const key = `${r.usuario_id}|${r.rol_id}`;
          return `
            <tr data-status="${r.es_activo ? 'ACTIVO' : 'INACTIVO'}">
              <td><strong>${esc(r.usuario_nombre)}</strong><br><small class="cg-muted">${esc(r.usuario_email)}</small></td>
              <td><strong>${esc(r.codigo_rol)}</strong><br><small class="cg-muted">${esc(r.rol_nombre)}</small></td>
              <td>${esc(r.asignador_texto)}</td>
              <td class="th-center"><span class="cg-badge ${r.es_activo ? 'badge-activa' : 'badge-inactiva'}">${r.es_activo ? 'ACTIVO' : 'INACTIVO'}</span></td>
              <td class="th-center">
                <div class="cg-row-actions">
                  <button type="button" class="cg-action-btn" data-action="edit" data-key="${key}"><i class="fa fa-pencil-square-o"></i><span>Editar</span></button>
                  <button type="button" class="cg-action-btn" data-action="${r.es_activo ? 'deactivate' : 'activate'}" data-key="${key}">
                    <i class="fa ${r.es_activo ? 'fa-times-circle-o' : 'fa-check-circle-o'}"></i><span>${r.es_activo ? 'Inactivar' : 'Activar'}</span>
                  </button>
                  <button type="button" class="cg-action-btn" data-action="delete" data-key="${key}"><i class="fa fa-trash-o"></i><span>Eliminar</span></button>
                </div>
              </td>
            </tr>`;
        })
        .join('');
      applyFilters();
    };

    reload().catch(() => {});
    btnNew?.addEventListener('click', reset);
    btnSaveTop?.addEventListener('click', () => form.requestSubmit());

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const res = await apiFetch('/api/cruds/roles-usuario', {
          method: 'POST',
          body: JSON.stringify({
            usuario_id: document.getElementById('ruUsuario').value,
            rol_id: document.getElementById('ruRol').value,
            asignado_por: document.getElementById('ruAsignador').value || null,
            activo: activoToggle.checked,
          }),
        });
        showFeedback(res.mensaje);
        await reload();
      } catch (err) { showFeedback(err.message, 'error'); }
    });

    tbody.addEventListener('click', async (e) => {
      const btn = e.target.closest('button[data-action]');
      if (!btn) return;
      const [usrId, rolId] = btn.dataset.key.split('|');
      const action = btn.dataset.action;

      if (action === 'edit') {
        const r = cache.find((x) => String(x.usuario_id) === usrId && String(x.rol_id) === rolId);
        if (!r) return;
        document.getElementById('ruUsuario').value = r.usuario_id;
        document.getElementById('ruRol').value = r.rol_id;
        document.getElementById('ruAsignador').value = r.asignado_por || '';
        activoToggle.checked = Boolean(r.es_activo);
        activoText.textContent = activoToggle.checked ? 'ACTIVO' : 'INACTIVO';
      } else if (action === 'activate' || action === 'deactivate') {
        try {
          const res = await apiFetch(`/api/cruds/roles-usuario/${usrId}/${rolId}/status`, {
            method: 'PATCH',
            body: JSON.stringify({ activo: action === 'activate' }),
          });
          showFeedback(res.mensaje);
          await reload();
        } catch (err) { showFeedback(err.message, 'error'); }
      } else if (action === 'delete') {
        if (!confirm('¿Eliminar esta asignación de rol?')) return;
        try {
          const res = await apiFetch(`/api/cruds/roles-usuario/${usrId}/${rolId}`, { method: 'DELETE' });
          showFeedback(res.mensaje);
          await reload();
        } catch (err) { showFeedback(err.message, 'error'); }
      }
    });
  }
});
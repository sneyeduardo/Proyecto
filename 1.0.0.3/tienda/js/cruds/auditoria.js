document.addEventListener('DOMContentLoaded', () => {
  const wrapper = document.querySelector('.cg-crud-wrapper[data-modulo]');
  if (!wrapper) return;

  const modulo = wrapper.dataset.modulo;
  const feedback = document.getElementById('crudFeedback');
  const tbody = document.getElementById('auditoriaTableBody');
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

  const nowLocal = (addMinutes = 0) => {
    const d = new Date(Date.now() + addMinutes * 60000);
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
    const filterUser = document.getElementById('filterUsuarioHist')?.value || '';

    tbody?.querySelectorAll('tr').forEach((tr) => {
      const matchQ = !q || tr.textContent.toLowerCase().includes(q);
      const matchUser = !filterUser || tr.dataset.userId === filterUser;
      let matchTab = true;

      if (activeFilter !== 'ALL') {
        if (activeFilter === 'OBLIGATORIO') {
          matchTab = tr.dataset.obligatorio === 'SI';
        } else if (activeFilter === 'POLITICA_PRIVACIDAD' || activeFilter === 'TERMINOS_CONDICIONES') {
          matchTab = tr.dataset.tipo === activeFilter;
        } else {
          matchTab = tr.dataset.status === activeFilter;
        }
      }
      tr.hidden = !(matchQ && matchTab && matchUser);
    });
  };

  searchInput?.addEventListener('input', applyFilters);
  document.getElementById('filterUsuarioHist')?.addEventListener('change', applyFilters);
  segBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      segBtns.forEach((b) => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      activeFilter = btn.dataset.statusFilter;
      applyFilters();
    });
  });

  /* ===================== 1. DOCUMENTOS LEGALES ===================== */
  if (modulo === 'documentos-legales') {
    const form = document.getElementById('docLegalForm');
    const idHidden = document.getElementById('docIdHidden');
    const idDisplay = document.getElementById('docIdDisplay');
    const oblig = document.getElementById('docObligatorio');
    const vig = document.getElementById('docVigente');

    const syncChecks = () => {
      document.getElementById('docObligText').textContent = oblig.checked ? 'Sí' : 'Opcional';
      document.getElementById('docVigText').textContent = vig.checked ? 'Vigente' : 'Histórico';
    };
    oblig.addEventListener('change', syncChecks);
    vig.addEventListener('change', syncChecks);

    const reset = () => {
      form.reset();
      idHidden.value = '';
      idDisplay.value = 'Automático';
      document.getElementById('docPublicado').value = nowLocal();
      oblig.checked = true;
      vig.checked = true;
      btnDeleteTop.disabled = true;
      syncChecks();
    };

    const reload = async () => {
      const { registros } = await apiFetch('/api/cruds/documentos-legales');
      cache = registros;
      tbody.innerHTML = registros
        .map((r) => `
          <tr data-status="${r.es_vigente ? 'VIGENTE' : 'HISTORICO'}" data-obligatorio="${r.es_obligatorio ? 'SI' : 'NO'}">
            <td class="cg-col-id">#${r.documento_id}</td>
            <td><strong>${esc(r.tipo_documento)}</strong> • ${esc(r.version)}<br><small class="cg-muted">${esc(r.titulo)}</small></td>
            <td><span>${esc(r.url_documento)}</span><br><small class="cg-muted cg-mono" title="${esc(r.hash_contenido_sha256)}">${esc(r.hash_corto)}</small></td>
            <td class="th-center"><span class="cg-badge ${r.es_vigente ? 'badge-vigente' : 'badge-historico'}">${r.es_vigente ? 'VIGENTE' : 'HISTÓRICO'}</span></td>
            <td class="th-center">
              <div class="cg-row-actions">
                <button type="button" class="cg-action-btn" data-action="edit" data-id="${r.documento_id}"><i class="fa fa-pencil-square-o"></i><span>Editar</span></button>
                <button type="button" class="cg-action-btn" data-action="${r.es_vigente ? 'deactivate' : 'activate'}" data-id="${r.documento_id}">
                  <i class="fa ${r.es_vigente ? 'fa-times-circle-o' : 'fa-check-circle-o'}"></i><span>${r.es_vigente ? 'Desactivar' : 'Activar'}</span>
                </button>
                <button type="button" class="cg-action-btn" data-action="delete" data-id="${r.documento_id}"><i class="fa fa-trash-o"></i><span>Eliminar</span></button>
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
        tipo_documento: document.getElementById('docTipo').value,
        version: document.getElementById('docVersion').value.trim(),
        titulo: document.getElementById('docTitulo').value.trim(),
        url_documento: document.getElementById('docUrl').value.trim(),
        hash_contenido_sha256: document.getElementById('docHash').value.trim(),
        obligatorio_registro: oblig.checked,
        vigente: vig.checked,
        publicado_en: document.getElementById('docPublicado').value,
      };
      try {
        const res = await apiFetch(editing ? `/api/cruds/documentos-legales/${editing}` : '/api/cruds/documentos-legales', {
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
        const r = cache.find((x) => String(x.documento_id) === id);
        if (!r) return;
        idHidden.value = r.documento_id;
        idDisplay.value = `#${r.documento_id}`;
        document.getElementById('docTipo').value = r.tipo_documento;
        document.getElementById('docVersion').value = r.version;
        document.getElementById('docTitulo').value = r.titulo;
        document.getElementById('docUrl').value = r.url_documento;
        document.getElementById('docHash').value = r.hash_contenido_sha256;
        document.getElementById('docPublicado').value = r.publicado_local;
        oblig.checked = Boolean(r.es_obligatorio);
        vig.checked = Boolean(r.es_vigente);
        btnDeleteTop.disabled = false;
        syncChecks();
      } else if (action === 'activate' || action === 'deactivate') {
        try {
          const res = await apiFetch(`/api/cruds/documentos-legales/${id}/status`, {
            method: 'PATCH',
            body: JSON.stringify({ vigente: action === 'activate' }),
          });
          showFeedback(res.mensaje);
          await reload();
        } catch (err) { showFeedback(err.message, 'error'); }
      } else if (action === 'delete') {
        if (!confirm(`¿Eliminar documento legal #${id}?`)) return;
        try {
          const res = await apiFetch(`/api/cruds/documentos-legales/${id}`, { method: 'DELETE' });
          showFeedback(res.mensaje);
          if (idHidden.value === id) reset();
          await reload();
        } catch (err) { showFeedback(err.message, 'error'); }
      }
    });

    btnDeleteTop?.addEventListener('click', async () => {
      if (!idHidden.value || !confirm(`¿Eliminar documento legal #${idHidden.value}?`)) return;
      try {
        const res = await apiFetch(`/api/cruds/documentos-legales/${idHidden.value}`, { method: 'DELETE' });
        showFeedback(res.mensaje);
        reset();
        await reload();
      } catch (err) { showFeedback(err.message, 'error'); }
    });
  }

  /* ===================== 2. FIRMAS DE USUARIOS ===================== */
  if (modulo === 'firmas-usuarios') {
    const form = document.getElementById('firmaForm');
    const idHidden = document.getElementById('firmaIdHidden');
    const idDisplay = document.getElementById('firmaIdDisplay');

    const reset = () => {
      form.reset();
      idHidden.value = '';
      idDisplay.value = 'Automático';
      document.getElementById('firmaFecha').value = nowLocal();
      btnDeleteTop.disabled = true;
    };

    const reload = async () => {
      const { registros } = await apiFetch('/api/cruds/firmas-usuarios');
      cache = registros;
      tbody.innerHTML = registros
        .map((r) => `
          <tr data-status="${r.es_firmado ? 'FIRMADO' : 'NO_FIRMADO'}" data-tipo="${esc(r.tipo_documento)}">
            <td class="cg-col-id">#${r.firma_id}</td>
            <td><strong>${esc(r.usuario_nombre)}</strong><br><small class="cg-muted">${esc(r.tipo_documento)} ${esc(r.doc_version)}</small></td>
            <td><span class="cg-mono" title="${esc(r.firma_hash_evidencia)}">${esc(r.hash_corto)}</span><br><small class="cg-muted">${esc(r.ip_firma)}</small></td>
            <td class="th-center"><span class="cg-badge ${r.es_firmado ? 'badge-firmado' : 'badge-historico'}">${r.es_firmado ? 'FIRMADO' : 'NO FIRMADO'}</span><br><small class="cg-muted">${esc(r.firmado_fmt)}</small></td>
            <td class="th-center">
              <div class="cg-row-actions">
                <button type="button" class="cg-action-btn" data-action="edit" data-id="${r.firma_id}"><i class="fa fa-pencil-square-o"></i><span>Editar</span></button>
                <button type="button" class="cg-action-btn" data-action="${r.es_firmado ? 'deactivate' : 'activate'}" data-id="${r.firma_id}">
                  <i class="fa ${r.es_firmado ? 'fa-times-circle-o' : 'fa-check-circle-o'}"></i><span>${r.es_firmado ? 'Anular' : 'Firmar'}</span>
                </button>
                <button type="button" class="cg-action-btn" data-action="delete" data-id="${r.firma_id}"><i class="fa fa-trash-o"></i><span>Eliminar</span></button>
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
        usuario_id: document.getElementById('firmaUsuario').value,
        documento_id: document.getElementById('firmaDocumento').value,
        firmado_digitalmente: document.getElementById('firmaEstado').value,
        firma_hash_evidencia: document.getElementById('firmaHash').value.trim(),
        ip_firma: document.getElementById('firmaIp').value.trim(),
        firmado_en: document.getElementById('firmaFecha').value || null,
        user_agent_firma: document.getElementById('firmaUa').value.trim(),
      };
      try {
        const res = await apiFetch(editing ? `/api/cruds/firmas-usuarios/${editing}` : '/api/cruds/firmas-usuarios', {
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
        const r = cache.find((x) => String(x.firma_id) === id);
        if (!r) return;
        idHidden.value = r.firma_id;
        idDisplay.value = `#${r.firma_id}`;
        document.getElementById('firmaUsuario').value = r.usuario_id;
        document.getElementById('firmaDocumento').value = r.documento_id;
        document.getElementById('firmaEstado').value = r.es_firmado ? '1' : '0';
        document.getElementById('firmaHash').value = r.firma_hash_evidencia;
        document.getElementById('firmaIp').value = r.ip_firma;
        document.getElementById('firmaFecha').value = r.firmado_local;
        document.getElementById('firmaUa').value = r.user_agent_firma || '';
        btnDeleteTop.disabled = false;
      } else if (action === 'activate' || action === 'deactivate') {
        try {
          const res = await apiFetch(`/api/cruds/firmas-usuarios/${id}/status`, {
            method: 'PATCH',
            body: JSON.stringify({ firmado_digitalmente: action === 'activate' ? 1 : 0 }),
          });
          showFeedback(res.mensaje);
          await reload();
        } catch (err) { showFeedback(err.message, 'error'); }
      } else if (action === 'delete') {
        if (!confirm(`¿Eliminar firma #${id}?`)) return;
        try {
          const res = await apiFetch(`/api/cruds/firmas-usuarios/${id}`, { method: 'DELETE' });
          showFeedback(res.mensaje);
          if (idHidden.value === id) reset();
          await reload();
        } catch (err) { showFeedback(err.message, 'error'); }
      }
    });

    btnDeleteTop?.addEventListener('click', async () => {
      if (!idHidden.value || !confirm(`¿Eliminar firma #${idHidden.value}?`)) return;
      try {
        const res = await apiFetch(`/api/cruds/firmas-usuarios/${idHidden.value}`, { method: 'DELETE' });
        showFeedback(res.mensaje);
        reset();
        await reload();
      } catch (err) { showFeedback(err.message, 'error'); }
    });
  }

  /* ===================== 3. SESIONES DE USUARIO ===================== */
  if (modulo === 'sesiones') {
    const form = document.getElementById('sesionForm');
    const editId = document.getElementById('sesEditId');
    const idInput = document.getElementById('sesIdInput');

    document.getElementById('btnGenSesUuid')?.addEventListener('click', () => {
      if (!editId.value) idInput.value = crypto.randomUUID();
    });

    const reset = () => {
      form.reset();
      editId.value = '';
      idInput.readOnly = false;
      idInput.value = '';
      document.getElementById('sesExpira').value = nowLocal(60 * 24);
      btnDeleteTop.disabled = true;
    };

    const reload = async () => {
      const { registros } = await apiFetch('/api/cruds/sesiones');
      cache = registros;
      tbody.innerHTML = registros
        .map((r) => `
          <tr data-status="${esc(r.estado)}">
            <td class="cg-col-id cg-mono" title="${esc(r.sesion_id)}">${esc(r.short_id)}</td>
            <td><strong>${esc(r.usuario_nombre)}</strong><br><small class="cg-muted">${esc(r.ip_conexion)}</small></td>
            <td><strong>${esc(r.dispositivo)}</strong><br><small class="cg-muted">Exp: ${esc(r.expira_fmt)}</small></td>
            <td class="th-center"><span class="cg-badge badge-${esc(r.estado_slug)}">${esc(r.estado)}</span></td>
            <td class="th-center">
              <div class="cg-row-actions">
                <button type="button" class="cg-action-btn" data-action="edit" data-id="${esc(r.sesion_id)}"><i class="fa fa-pencil-square-o"></i><span>Editar</span></button>
                <button type="button" class="cg-action-btn" data-action="${r.es_activa ? 'revoke' : 'activate'}" data-id="${esc(r.sesion_id)}">
                  <i class="fa ${r.es_activa ? 'fa-times-circle-o' : 'fa-check-circle-o'}"></i><span>${r.es_activa ? 'Revocar' : 'Activar'}</span>
                </button>
                <button type="button" class="cg-action-btn" data-action="delete" data-id="${esc(r.sesion_id)}"><i class="fa fa-trash-o"></i><span>Eliminar</span></button>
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
      const editing = editId.value.trim();
      const payload = {
        sesion_id: idInput.value.trim() || undefined,
        usuario_id: document.getElementById('sesUsuario').value,
        refresh_token_hash: document.getElementById('sesTokenHash').value.trim(),
        user_agent: document.getElementById('sesUa').value.trim(),
        ip_conexion: document.getElementById('sesIp').value.trim(),
        expira_en: document.getElementById('sesExpira').value,
        revocada: document.getElementById('sesRevocada').value,
      };
      try {
        const res = await apiFetch(editing ? `/api/cruds/sesiones/${encodeURIComponent(editing)}` : '/api/cruds/sesiones', {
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
        const r = cache.find((x) => x.sesion_id === id);
        if (!r) return;
        editId.value = r.sesion_id;
        idInput.value = r.sesion_id;
        idInput.readOnly = true;
        document.getElementById('sesUsuario').value = r.usuario_id;
        document.getElementById('sesTokenHash').value = r.refresh_token_hash;
        document.getElementById('sesUa').value = r.user_agent || '';
        document.getElementById('sesIp').value = r.ip_conexion;
        document.getElementById('sesExpira').value = r.expira_local;
        document.getElementById('sesRevocada').value = r.revocada ? '1' : '0';
        btnDeleteTop.disabled = false;
      } else if (action === 'revoke' || action === 'activate') {
        try {
          const res = await apiFetch(`/api/cruds/sesiones/${encodeURIComponent(id)}/status`, {
            method: 'PATCH',
            body: JSON.stringify({ revocada: action === 'revoke' ? 1 : 0 }),
          });
          showFeedback(res.mensaje);
          await reload();
        } catch (err) { showFeedback(err.message, 'error'); }
      } else if (action === 'delete') {
        if (!confirm('¿Eliminar esta sesión?')) return;
        try {
          const res = await apiFetch(`/api/cruds/sesiones/${encodeURIComponent(id)}`, { method: 'DELETE' });
          showFeedback(res.mensaje);
          if (editId.value === id) reset();
          await reload();
        } catch (err) { showFeedback(err.message, 'error'); }
      }
    });

    btnDeleteTop?.addEventListener('click', async () => {
      if (!editId.value || !confirm('¿Eliminar esta sesión?')) return;
      try {
        const res = await apiFetch(`/api/cruds/sesiones/${encodeURIComponent(editId.value)}`, { method: 'DELETE' });
        showFeedback(res.mensaje);
        reset();
        await reload();
      } catch (err) { showFeedback(err.message, 'error'); }
    });
  }

  /* ===================== 4. TOKENS OTP ===================== */
  if (modulo === 'tokens-otp') {
    const form = document.getElementById('otpForm');
    const idHidden = document.getElementById('otpIdHidden');
    const idDisplay = document.getElementById('otpIdDisplay');

    const reset = () => {
      form.reset();
      idHidden.value = '';
      idDisplay.value = 'Automático';
      document.getElementById('otpExpira').value = nowLocal(10);
      document.getElementById('otpIntentos').value = '0';
      btnDeleteTop.disabled = true;
    };

    const reload = async () => {
      const { registros } = await apiFetch('/api/cruds/tokens-otp');
      cache = registros;
      tbody.innerHTML = registros
        .map((r) => `
          <tr data-status="${esc(r.estado)}">
            <td class="cg-col-id">#${r.token_id}</td>
            <td><strong>${esc(r.usuario_nombre)}</strong><br><small class="cg-muted">${esc(r.proposito)}</small></td>
            <td><strong>${esc(r.canal_envio)}</strong><br><small class="cg-muted">${esc(r.ip_solicitud)}</small></td>
            <td class="th-center"><span class="cg-badge badge-${esc(r.estado_slug)}">${esc(r.estado)}</span><br><small class="cg-muted">${esc(r.expira_fmt)}</small></td>
            <td class="th-center">
              <div class="cg-row-actions">
                <button type="button" class="cg-action-btn" data-action="edit" data-id="${r.token_id}"><i class="fa fa-pencil-square-o"></i><span>Editar</span></button>
                ${r.es_vigente ? `<button type="button" class="cg-action-btn" data-action="invalidate" data-id="${r.token_id}"><i class="fa fa-times-circle-o"></i><span>Invalidar</span></button>` : ''}
                <button type="button" class="cg-action-btn" data-action="delete" data-id="${r.token_id}"><i class="fa fa-trash-o"></i><span>Eliminar</span></button>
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
        usuario_id: document.getElementById('otpUsuario').value,
        proposito: document.getElementById('otpProposito').value,
        canal_envio: document.getElementById('otpCanal').value,
        codigo_otp_hash: document.getElementById('otpHash').value.trim(),
        intentos_validacion: document.getElementById('otpIntentos').value,
        expira_en: document.getElementById('otpExpira').value,
        consumido_en: document.getElementById('otpConsumido').value || null,
        ip_solicitud: document.getElementById('otpIp').value.trim(),
      };
      try {
        const res = await apiFetch(editing ? `/api/cruds/tokens-otp/${editing}` : '/api/cruds/tokens-otp', {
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
        const r = cache.find((x) => String(x.token_id) === id);
        if (!r) return;
        idHidden.value = r.token_id;
        idDisplay.value = `#${r.token_id}`;
        document.getElementById('otpUsuario').value = r.usuario_id;
        document.getElementById('otpProposito').value = r.proposito;
        document.getElementById('otpCanal').value = r.canal_envio;
        document.getElementById('otpHash').value = r.codigo_otp_hash;
        document.getElementById('otpIntentos').value = r.intentos_validacion;
        document.getElementById('otpExpira').value = r.expira_local;
        document.getElementById('otpConsumido').value = r.consumido_local || '';
        document.getElementById('otpIp').value = r.ip_solicitud;
        btnDeleteTop.disabled = false;
      } else if (action === 'invalidate') {
        try {
          const res = await apiFetch(`/api/cruds/tokens-otp/${id}/invalidate`, { method: 'PATCH' });
          showFeedback(res.mensaje);
          await reload();
        } catch (err) { showFeedback(err.message, 'error'); }
      } else if (action === 'delete') {
        if (!confirm(`¿Eliminar token OTP #${id}?`)) return;
        try {
          const res = await apiFetch(`/api/cruds/tokens-otp/${id}`, { method: 'DELETE' });
          showFeedback(res.mensaje);
          if (idHidden.value === id) reset();
          await reload();
        } catch (err) { showFeedback(err.message, 'error'); }
      }
    });

    btnDeleteTop?.addEventListener('click', async () => {
      if (!idHidden.value || !confirm(`¿Eliminar token OTP #${idHidden.value}?`)) return;
      try {
        const res = await apiFetch(`/api/cruds/tokens-otp/${idHidden.value}`, { method: 'DELETE' });
        showFeedback(res.mensaje);
        reset();
        await reload();
      } catch (err) { showFeedback(err.message, 'error'); }
    });
  }

  /* ===================== 5. HISTORIAL DE PASSWORDS ===================== */
  if (modulo === 'historial-passwords') {
    const form = document.getElementById('historialForm');
    const idHidden = document.getElementById('histIdHidden');
    const idDisplay = document.getElementById('histIdDisplay');

    const reset = () => {
      form.reset();
      idHidden.value = '';
      idDisplay.value = 'Automático';
      document.getElementById('histCreado').value = nowLocal();
      document.getElementById('histAct').value = 'Automático';
    };

    const reload = async () => {
      const { registros } = await apiFetch('/api/cruds/historial-passwords');
      cache = registros;
      tbody.innerHTML = registros
        .map((r) => `
          <tr data-user-id="${r.usuario_id}">
            <td class="cg-col-id">#${r.historial_id}</td>
            <td><strong>${esc(r.usuario_nombre)}</strong><br><small class="cg-muted">${esc(r.usuario_email)}</small></td>
            <td><span class="cg-mono" title="${esc(r.password_hash)}">${esc(r.hash_corto)}</span><br><small class="cg-muted">IP: ${esc(r.ip_cambio)}</small></td>
            <td><small class="cg-muted">Reg: ${esc(r.creado_fmt)}</small><br><small class="cg-muted">Act: ${esc(r.act_fmt)}</small></td>
            <td class="th-center">
              <div class="cg-row-actions">
                <button type="button" class="cg-action-btn" data-action="edit" data-id="${r.historial_id}"><i class="fa fa-pencil-square-o"></i><span>Ver / Editar</span></button>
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
        usuario_id: document.getElementById('histUsuario').value,
        password_hash: document.getElementById('histHash').value.trim(),
        ip_cambio: document.getElementById('histIp').value.trim(),
        creado_en: document.getElementById('histCreado').value || null,
      };
      try {
        const res = await apiFetch(editing ? `/api/cruds/historial-passwords/${editing}` : '/api/cruds/historial-passwords', {
          method: editing ? 'PUT' : 'POST',
          body: JSON.stringify(payload),
        });
        showFeedback(res.mensaje);
        reset();
        await reload();
      } catch (err) { showFeedback(err.message, 'error'); }
    });

    tbody.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-action="edit"]');
      if (!btn) return;
      const r = cache.find((x) => String(x.historial_id) === btn.dataset.id);
      if (!r) return;
      idHidden.value = r.historial_id;
      idDisplay.value = `#${r.historial_id}`;
      document.getElementById('histUsuario').value = r.usuario_id;
      document.getElementById('histHash').value = r.password_hash;
      document.getElementById('histIp').value = r.ip_cambio;
      document.getElementById('histCreado').value = r.creado_local;
      document.getElementById('histAct').value = r.act_fmt;
    });
  }
});
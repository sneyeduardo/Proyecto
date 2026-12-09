document.addEventListener('DOMContentLoaded', () => {
  const wrapper = document.querySelector('.cg-crud-wrapper[data-modulo]');
  if (!wrapper) return;

  const modulo = wrapper.dataset.modulo;
  const feedback = document.getElementById('crudFeedback');
  const tbody = document.getElementById('negocioTableBody');
  const searchInput = document.getElementById('searchInput');
  const segBtns = document.querySelectorAll('.cg-seg-btn');
  const btnNew = document.getElementById('btnCrudNew');
  const btnSaveTop = document.getElementById('btnCrudSave');
  const btnDeleteTop = document.getElementById('btnCrudDelete');

  let activeStatus = 'ALL';
  let cacheRegistros = [];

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

  const fillSelect = (el, items, selectedVal = '', placeholder = 'Selecciona...') => {
    if (!el) return;
    const opts = [`<option value="">${placeholder}</option>`];
    items.forEach((it) => {
      const sel = String(it.id) === String(selectedVal) ? 'selected' : '';
      opts.push(`<option value="${it.id}" ${sel}>${it.descripcion}</option>`);
    });
    el.innerHTML = opts.join('');
  };

  const applyCommonFilters = () => {
    const q = (searchInput?.value || '').trim().toLowerCase();
    const filterTipo = document.getElementById('filterTipoActor')?.value || '';
    const filterEst = document.getElementById('filterEstadoActor')?.value || '';

    tbody?.querySelectorAll('tr').forEach((tr) => {
      const matchText = !q || tr.textContent.toLowerCase().includes(q);
      const rowStatus = tr.dataset.status || tr.dataset.estado || '';
      const matchStatus = activeStatus === 'ALL' || rowStatus === activeStatus;
      const matchTipo = !filterTipo || tr.dataset.tipo === filterTipo;
      const matchEst = !filterEst || tr.dataset.estado === filterEst;
      tr.hidden = !(matchText && matchStatus && matchTipo && matchEst);
    });
  };

  searchInput?.addEventListener('input', applyCommonFilters);
  segBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      segBtns.forEach((b) => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      activeStatus = btn.dataset.statusFilter;
      applyCommonFilters();
    });
  });

  /* ===================== 1. ACTORES COMERCIALES ===================== */
  if (modulo === 'actores') {
    const form = document.getElementById('actorForm');
    const idHidden = document.getElementById('actorIdHidden');
    const idDisplay = document.getElementById('actorIdDisplay');
    const tipoInput = document.getElementById('actorTipoInput');
    const tipoBtns = document.querySelectorAll('#actorTipoGroup .cg-seg3-btn');
    const uuidInput = document.getElementById('actorUuidInput');
    const estadoSelect = document.getElementById('actorEstadoSelect');
    const tsBox = document.getElementById('actorTimestamps');

    const setTipo = (val) => {
      tipoInput.value = val;
      tipoBtns.forEach((b) => b.classList.toggle('is-selected', b.dataset.val === val));
    };

    const reset = () => {
      idHidden.value = '';
      idDisplay.value = 'Nuevo (Automático)';
      setTipo('NATURAL');
      uuidInput.value = '';
      estadoSelect.value = 'EN_VERIFICACION';
      tsBox.hidden = true;
      btnDeleteTop.disabled = true;
    };

    const reload = async () => {
      const { registros } = await apiFetch('/api/cruds/actores');
      tbody.innerHTML = registros
        .map((r) => `
          <tr data-id="${r.actor_id}" data-tipo="${r.tipo_actor}" data-uuid="${r.codigo_publico}" data-estado="${r.estado_comercial}" data-creado="${r.creado_fmt}" data-actualizado="${r.actualizado_fmt}">
            <td class="cg-col-id">#${r.actor_id}</td>
            <td class="cg-col-fk">${r.tipo_actor}</td>
            <td class="cg-mono" title="${r.codigo_publico}">${r.uuid_corto}</td>
            <td class="th-center"><span class="cg-badge badge-${r.estado_slug}">${r.estado_comercial}</span></td>
            <td>${r.creado_fmt}</td>
            <td class="th-center">
              <div class="cg-row-actions">
                <button type="button" class="cg-action-btn" data-action="edit" data-id="${r.actor_id}"><i class="fa fa-pencil-square-o"></i><span>Editar</span></button>
                <button type="button" class="cg-action-btn" data-action="delete" data-id="${r.actor_id}"><i class="fa fa-trash-o"></i><span>Eliminar</span></button>
              </div>
            </td>
          </tr>`)
        .join('');
      applyCommonFilters();
    };

    tipoBtns.forEach((b) => b.addEventListener('click', () => setTipo(b.dataset.val)));
    document.getElementById('btnGenUuid')?.addEventListener('click', () => {
      uuidInput.value = crypto.randomUUID();
    });
    document.getElementById('btnCopyUuid')?.addEventListener('click', async () => {
      if (!uuidInput.value) return;
      await navigator.clipboard.writeText(uuidInput.value);
      showFeedback('UUID copiado al portapapeles.');
    });
    document.getElementById('filterTipoActor')?.addEventListener('change', applyCommonFilters);
    document.getElementById('filterEstadoActor')?.addEventListener('change', applyCommonFilters);

    btnNew?.addEventListener('click', reset);
    btnSaveTop?.addEventListener('click', () => form.requestSubmit());
    btnDeleteTop?.addEventListener('click', async () => {
      if (!idHidden.value || !confirm(`¿Eliminar actor #${idHidden.value}?`)) return;
      try {
        const res = await apiFetch(`/api/cruds/actores/${idHidden.value}`, { method: 'DELETE' });
        showFeedback(res.mensaje);
        reset();
        await reload();
      } catch (e) { showFeedback(e.message, 'error'); }
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const editing = idHidden.value.trim();
      const payload = {
        tipo_actor: tipoInput.value,
        codigo_publico: uuidInput.value.trim() || undefined,
        estado_comercial: estadoSelect.value,
      };
      try {
        const res = await apiFetch(editing ? `/api/cruds/actores/${editing}` : '/api/cruds/actores', {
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
      const tr = btn.closest('tr');
      if (btn.dataset.action === 'edit') {
        idHidden.value = tr.dataset.id;
        idDisplay.value = `#${tr.dataset.id}`;
        setTipo(tr.dataset.tipo);
        uuidInput.value = tr.dataset.uuid;
        estadoSelect.value = tr.dataset.estado;
        document.getElementById('actorCreated').textContent = tr.dataset.creado;
        document.getElementById('actorUpdated').textContent = tr.dataset.actualizado;
        tsBox.hidden = false;
        btnDeleteTop.disabled = false;
      } else if (btn.dataset.action === 'delete') {
        if (!confirm(`¿Eliminar actor #${btn.dataset.id}?`)) return;
        try {
          const res = await apiFetch(`/api/cruds/actores/${btn.dataset.id}`, { method: 'DELETE' });
          showFeedback(res.mensaje);
          if (idHidden.value === btn.dataset.id) reset();
          await reload();
        } catch (err) { showFeedback(err.message, 'error'); }
      }
    });
  }

  /* ===================== 2. PERSONAS NATURALES ===================== */
  if (modulo === 'personas-naturales') {
    const cats = window.__CG_NAT_CATALOGOS__ || {};
    const form = document.getElementById('naturalForm');
    const editMode = document.getElementById('natEditMode');
    const catSel = document.getElementById('natCategoria');
    const sub1Sel = document.getElementById('natSub1');
    const sub2Sel = document.getElementById('natSub2');
    const paisSel = document.getElementById('natPais');
    const estSel = document.getElementById('natEstado');
    const munSel = document.getElementById('natMunicipio');

    const syncSubs = (catId, s1 = '', s2 = '') => {
      const list = (cats.subespecialidades || []).filter((s) => String(s.categoria_id) === String(catId));
      fillSelect(sub1Sel, list, s1, 'Selecciona subespecialidad...');
      fillSelect(sub2Sel, list, s2, 'Opcional...');
    };
    const syncEstados = (paisId, estId = '') => {
      const list = (cats.estados || []).filter((e) => String(e.pais_id) === String(paisId));
      fillSelect(estSel, list, estId, 'Estado...');
      if (!estId) fillSelect(munSel, [], '', 'Municipio...');
    };
    const syncMunicipios = (estId, munId = '') => {
      const list = (cats.municipios || []).filter((m) => String(m.estado_id) === String(estId));
      fillSelect(munSel, list, munId, 'Municipio...');
    };

    catSel.addEventListener('change', () => syncSubs(catSel.value));
    paisSel.addEventListener('change', () => syncEstados(paisSel.value));
    estSel.addEventListener('change', () => syncMunicipios(estSel.value));

    const reset = () => {
      form.reset();
      editMode.value = '';
      document.getElementById('natTipoDoc').disabled = false;
      document.getElementById('natNumDoc').readOnly = false;
      btnDeleteTop.disabled = true;
      syncSubs('');
      syncEstados('');
    };

    const reload = async () => {
      const { registros } = await apiFetch('/api/cruds/personas-naturales');
      cacheRegistros = registros;
      tbody.innerHTML = registros
        .map((r) => {
          const key = `${r.tipo_documento}|${r.numero_documento}`;
          return `
            <tr data-status="${r.status}" data-key="${key}">
              <td class="cg-col-id">${r.tipo_documento}-${r.numero_documento}</td>
              <td><strong>${r.nombres} ${r.apellidos}</strong><br><small class="cg-muted">${r.correo_e}</small></td>
              <td><strong>${r.tipo_perfil}</strong><br><small class="cg-muted">${r.subesp1_nombre}</small></td>
              <td>${r.municipio_nombre}, ${r.estado_nombre}</td>
              <td class="th-center"><span class="cg-badge badge-${r.status_slug}">${r.status}</span></td>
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
      applyCommonFilters();
    };

    reload().catch(() => {});
    btnNew?.addEventListener('click', reset);
    btnSaveTop?.addEventListener('click', () => form.requestSubmit());

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const payload = {
        tipo_documento: document.getElementById('natTipoDoc').value,
        numero_documento: document.getElementById('natNumDoc').value.trim(),
        tipo_perfil: document.getElementById('natTipoPerfil').value,
        nombres: document.getElementById('natNombres').value.trim(),
        apellidos: document.getElementById('natApellidos').value.trim(),
        correo_e: document.getElementById('natCorreo').value.trim(),
        telefono_movil: document.getElementById('natMovil').value.trim(),
        fecha_nacimiento: document.getElementById('natFechaNac').value || null,
        categoria_id: catSel.value,
        subespecialidad1_id: sub1Sel.value,
        subespecialidad2_id: sub2Sel.value || null,
        modalidad_id: document.getElementById('natModalidad').value,
        pais_id: paisSel.value,
        estado_id: estSel.value,
        municipio_id: munSel.value,
        zona_cobertura_id: document.getElementById('natZona').value || null,
        id_colegio: document.getElementById('natColegio').value.trim(),
        experiencia_a: document.getElementById('natExp').value,
        profesion_oficio: document.getElementById('natProfesion').value.trim(),
        vinculacion: document.getElementById('natVinculacion').value,
        biografia: document.getElementById('natBiografia').value.trim(),
        tag_seo1: document.getElementById('natTag1').value.trim(),
        tag_seo2: document.getElementById('natTag2').value.trim(),
        tag_seo3: document.getElementById('natTag3').value.trim(),
        contacto_preferencia: document.getElementById('natContacto').value,
        status: document.getElementById('natStatus').value,
        disponibilidad: document.getElementById('natDisponible').checked,
      };

      try {
        let url = '/api/cruds/personas-naturales';
        let method = 'POST';
        if (editMode.value) {
          const [t, n] = editMode.value.split('|');
          url = `/api/cruds/personas-naturales/${encodeURIComponent(t)}/${encodeURIComponent(n)}`;
          method = 'PUT';
        }
        const res = await apiFetch(url, { method, body: JSON.stringify(payload) });
        showFeedback(res.mensaje);
        reset();
        await reload();
      } catch (err) { showFeedback(err.message, 'error'); }
    });

    tbody.addEventListener('click', async (e) => {
      const btn = e.target.closest('button[data-action]');
      if (!btn) return;
      const [tipo, num] = btn.dataset.key.split('|');
      const action = btn.dataset.action;

      if (action === 'edit') {
        const rec = cacheRegistros.find((r) => r.tipo_documento === tipo && r.numero_documento === num);
        if (!rec) return;
        editMode.value = btn.dataset.key;
        document.getElementById('natTipoDoc').value = rec.tipo_documento;
        document.getElementById('natTipoDoc').disabled = true;
        document.getElementById('natNumDoc').value = rec.numero_documento;
        document.getElementById('natNumDoc').readOnly = true;
        document.getElementById('natTipoPerfil').value = rec.tipo_perfil;
        document.getElementById('natNombres').value = rec.nombres || '';
        document.getElementById('natApellidos').value = rec.apellidos || '';
        document.getElementById('natCorreo').value = rec.correo_e || '';
        document.getElementById('natMovil').value = rec.telefono_movil || '';
        document.getElementById('natFechaNac').value = rec.fecha_nacimiento_iso || '';
        catSel.value = rec.categoria_id;
        syncSubs(rec.categoria_id, rec.subespecialidad1_id, rec.subespecialidad2_id || '');
        document.getElementById('natModalidad').value = rec.modalidad_id;
        paisSel.value = rec.pais_id;
        syncEstados(rec.pais_id, rec.estado_id);
        syncMunicipios(rec.estado_id, rec.municipio_id);
        document.getElementById('natZona').value = rec.zona_cobertura_id || '';
        document.getElementById('natColegio').value = rec.id_colegio || '';
        document.getElementById('natExp').value = rec.experiencia_a ?? 0;
        document.getElementById('natProfesion').value = rec.profesion_oficio || '';
        document.getElementById('natVinculacion').value = rec.vinculacion || 'INDEPENDIENTE';
        document.getElementById('natBiografia').value = rec.biografia || '';
        document.getElementById('natTag1').value = rec.tag_seo1 || '';
        document.getElementById('natTag2').value = rec.tag_seo2 || '';
        document.getElementById('natTag3').value = rec.tag_seo3 || '';
        document.getElementById('natContacto').value = rec.contacto_preferencia || 'WHATSAPP';
        document.getElementById('natStatus').value = rec.status || 'ACTIVO';
        document.getElementById('natDisponible').checked = Boolean(rec.disponibilidad);
        btnDeleteTop.disabled = false;
        wrapper.scrollIntoView({ behavior: 'smooth' });
      } else if (action === 'activate' || action === 'deactivate') {
        try {
          const res = await apiFetch(`/api/cruds/personas-naturales/${encodeURIComponent(tipo)}/${encodeURIComponent(num)}/status`, {
            method: 'PATCH',
            body: JSON.stringify({ status: action === 'activate' ? 'ACTIVO' : 'INACTIVO' }),
          });
          showFeedback(res.mensaje);
          await reload();
        } catch (err) { showFeedback(err.message, 'error'); }
      } else if (action === 'delete') {
        if (!confirm(`¿Eliminar a ${tipo}-${num}?`)) return;
        try {
          const res = await apiFetch(`/api/cruds/personas-naturales/${encodeURIComponent(tipo)}/${encodeURIComponent(num)}`, { method: 'DELETE' });
          showFeedback(res.mensaje);
          if (editMode.value === btn.dataset.key) reset();
          await reload();
        } catch (err) { showFeedback(err.message, 'error'); }
      }
    });

    btnDeleteTop?.addEventListener('click', async () => {
      if (!editMode.value) return;
      const [tipo, num] = editMode.value.split('|');
      if (!confirm(`¿Eliminar a ${tipo}-${num}?`)) return;
      try {
        const res = await apiFetch(`/api/cruds/personas-naturales/${encodeURIComponent(tipo)}/${encodeURIComponent(num)}`, { method: 'DELETE' });
        showFeedback(res.mensaje);
        reset();
        await reload();
      } catch (err) { showFeedback(err.message, 'error'); }
    });
  }

  /* ===================== 3. SUCURSALES JURÍDICAS ===================== */
  if (modulo === 'sucursales-juridicas') {
    const geo = window.__CG_GEO__ || {};
    const form = document.getElementById('sucursalForm');
    const editKey = document.getElementById('sucEditKey');
    const clienteSel = document.getElementById('sucClienteSelect');
    const idDisplay = document.getElementById('sucIdDisplay');
    const paisSel = document.getElementById('sucPais');
    const estSel = document.getElementById('sucEstado');
    const munSel = document.getElementById('sucMunicipio');
    const statusSwitch = document.getElementById('sucStatusSwitch');
    const statusText = document.getElementById('sucStatusText');

    const syncEstados = (paisId, estId = '') => {
      fillSelect(estSel, (geo.estados || []).filter((e) => String(e.pais_id) === String(paisId)), estId, 'Estado...');
      if (!estId) fillSelect(munSel, [], '', 'Municipio...');
    };
    const syncMunicipios = (estId, munId = '') => {
      fillSelect(munSel, (geo.municipios || []).filter((m) => String(m.estado_id) === String(estId)), munId, 'Municipio...');
    };

    paisSel.addEventListener('change', () => syncEstados(paisSel.value));
    estSel.addEventListener('change', () => syncMunicipios(estSel.value));
    statusSwitch.addEventListener('change', () => {
      statusText.textContent = statusSwitch.checked ? 'ACTIVO' : 'INACTIVO';
    });

    const reset = () => {
      form.reset();
      editKey.value = '';
      clienteSel.disabled = false;
      idDisplay.value = 'Automático por empresa';
      statusSwitch.checked = true;
      statusText.textContent = 'ACTIVO';
      btnDeleteTop.disabled = true;
      syncEstados('');
    };

    const reload = async () => {
      const { registros } = await apiFetch('/api/cruds/sucursales-juridicas');
      cacheRegistros = registros;
      tbody.innerHTML = registros
        .map((r) => {
          const key = `${r.tipo_identificacion}|${r.numero_identificacion}|${r.sucursal_id}`;
          return `
            <tr data-status="${r.status}">
              <td class="cg-col-id">#${r.sucursal_id}</td>
              <td><strong>${r.razon_social}</strong><br><small class="cg-muted">${r.tipo_identificacion}-${r.numero_identificacion}</small></td>
              <td>${r.descripcion}</td>
              <td>${r.municipio_nombre}, ${r.estado_nombre}</td>
              <td class="th-center"><span class="cg-badge ${r.activo ? 'badge-activa' : 'badge-inactiva'}">${r.status}</span></td>
              <td class="th-center">
                <div class="cg-row-actions">
                  <button type="button" class="cg-action-btn" data-action="edit" data-key="${key}"><i class="fa fa-pencil-square-o"></i><span>Editar</span></button>
                  <button type="button" class="cg-action-btn" data-action="${r.activo ? 'deactivate' : 'activate'}" data-key="${key}">
                    <i class="fa ${r.activo ? 'fa-times-circle-o' : 'fa-check-circle-o'}"></i><span>${r.activo ? 'Inactivar' : 'Activar'}</span>
                  </button>
                  <button type="button" class="cg-action-btn" data-action="delete" data-key="${key}"><i class="fa fa-trash-o"></i><span>Eliminar</span></button>
                </div>
              </td>
            </tr>`;
        })
        .join('');
      applyCommonFilters();
    };

    reload().catch(() => {});
    btnNew?.addEventListener('click', reset);
    btnSaveTop?.addEventListener('click', () => form.requestSubmit());

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const [tipo_identificacion, numero_identificacion] = (clienteSel.value || '').split('|');
      const payload = {
        tipo_identificacion,
        numero_identificacion,
        descripcion: document.getElementById('sucDescripcion').value.trim(),
        pais_id: paisSel.value,
        estado_id: estSel.value,
        municipio_id: munSel.value,
        direccion_sucursal: document.getElementById('sucDireccion').value.trim(),
        telefono_sucursal: document.getElementById('sucTelefono').value.trim(),
        status: statusSwitch.checked ? 'ACTIVO' : 'INACTIVO',
      };

      try {
        let url = '/api/cruds/sucursales-juridicas';
        let method = 'POST';
        if (editKey.value) {
          const [t, n, sid] = editKey.value.split('|');
          url = `/api/cruds/sucursales-juridicas/${encodeURIComponent(t)}/${encodeURIComponent(n)}/${sid}`;
          method = 'PUT';
        }
        const res = await apiFetch(url, { method, body: JSON.stringify(payload) });
        showFeedback(res.mensaje);
        reset();
        await reload();
      } catch (err) { showFeedback(err.message, 'error'); }
    });

    tbody.addEventListener('click', async (e) => {
      const btn = e.target.closest('button[data-action]');
      if (!btn) return;
      const [t, n, sid] = btn.dataset.key.split('|');
      const action = btn.dataset.action;

      if (action === 'edit') {
        const rec = cacheRegistros.find(
          (r) => r.tipo_identificacion === t && r.numero_identificacion === n && String(r.sucursal_id) === sid
        );
        if (!rec) return;
        editKey.value = btn.dataset.key;
        clienteSel.value = `${rec.tipo_identificacion}|${rec.numero_identificacion}`;
        clienteSel.disabled = true;
        idDisplay.value = `#${rec.sucursal_id}`;
        document.getElementById('sucDescripcion').value = rec.descripcion;
        document.getElementById('sucTelefono').value = rec.telefono_sucursal;
        document.getElementById('sucDireccion').value = rec.direccion_sucursal;
        paisSel.value = rec.pais_id;
        syncEstados(rec.pais_id, rec.estado_id);
        syncMunicipios(rec.estado_id, rec.municipio_id);
        statusSwitch.checked = rec.status === 'ACTIVO';
        statusText.textContent = rec.status;
        btnDeleteTop.disabled = false;
      } else if (action === 'activate' || action === 'deactivate') {
        try {
          const res = await apiFetch(`/api/cruds/sucursales-juridicas/${encodeURIComponent(t)}/${encodeURIComponent(n)}/${sid}/status`, {
            method: 'PATCH',
            body: JSON.stringify({ status: action === 'activate' ? 'ACTIVO' : 'INACTIVO' }),
          });
          showFeedback(res.mensaje);
          await reload();
        } catch (err) { showFeedback(err.message, 'error'); }
      } else if (action === 'delete') {
        if (!confirm(`¿Eliminar sucursal #${sid} de ${t}-${n}?`)) return;
        try {
          const res = await apiFetch(`/api/cruds/sucursales-juridicas/${encodeURIComponent(t)}/${encodeURIComponent(n)}/${sid}`, { method: 'DELETE' });
          showFeedback(res.mensaje);
          if (editKey.value === btn.dataset.key) reset();
          await reload();
        } catch (err) { showFeedback(err.message, 'error'); }
      }
    });

    btnDeleteTop?.addEventListener('click', async () => {
      if (!editKey.value) return;
      const [t, n, sid] = editKey.value.split('|');
      if (!confirm(`¿Eliminar sucursal #${sid}?`)) return;
      try {
        const res = await apiFetch(`/api/cruds/sucursales-juridicas/${encodeURIComponent(t)}/${encodeURIComponent(n)}/${sid}`, { method: 'DELETE' });
        showFeedback(res.mensaje);
        reset();
        await reload();
      } catch (err) { showFeedback(err.message, 'error'); }
    });
  }

  /* ===================== 4. VÍNCULOS JURÍDICO-NATURAL ===================== */
  if (modulo === 'vinculos-juridicos') {
    const form = document.getElementById('vinculoForm');
    const idHidden = document.getElementById('vincIdHidden');
    const idDisplay = document.getElementById('vincIdDisplay');
    const repToggle = document.getElementById('vincRepLegal');
    const mktToggle = document.getElementById('vincMkt');

    const syncSwitches = () => {
      document.getElementById('vincRepText').textContent = repToggle.checked ? 'SÍ' : 'NO';
      document.getElementById('vincMktText').textContent = mktToggle.checked ? 'SÍ' : 'NO';
    };
    repToggle.addEventListener('change', syncSwitches);
    mktToggle.addEventListener('change', syncSwitches);

    const reset = () => {
      form.reset();
      idHidden.value = '';
      idDisplay.value = 'Nuevo (Automático)';
      repToggle.checked = false;
      mktToggle.checked = true;
      btnDeleteTop.disabled = true;
      syncSwitches();
    };

    const reload = async () => {
      const { registros } = await apiFetch('/api/cruds/vinculos-juridicos');
      cacheRegistros = registros;
      tbody.innerHTML = registros
        .map((r) => `
          <tr data-status="${r.estado_vinculo}">
            <td class="cg-col-id">#${r.relacion_id}</td>
            <td><strong>${r.juridico_nombre}</strong><br><small class="cg-muted">${r.natural_nombre}</small></td>
            <td><strong>${r.cargo_empresa}</strong><br><small class="cg-muted">${r.es_representante_legal ? 'SÍ Rep.' : 'NO Rep.'} / ${r.puede_gestionar_marketplace ? 'SÍ Mkt.' : 'NO Mkt.'}</small></td>
            <td>${r.fecha_inicio_iso}${r.fecha_fin_iso ? ` a ${r.fecha_fin_iso}` : ''}</td>
            <td class="th-center"><span class="cg-badge badge-${r.estado_slug}">${r.estado_vinculo}</span></td>
            <td class="th-center">
              <div class="cg-row-actions">
                <button type="button" class="cg-action-btn" data-action="edit" data-id="${r.relacion_id}"><i class="fa fa-pencil-square-o"></i><span>Editar</span></button>
                <button type="button" class="cg-action-btn" data-action="${r.es_revocado ? 'activate' : 'revoke'}" data-id="${r.relacion_id}">
                  <i class="fa ${r.es_revocado ? 'fa-check-circle-o' : 'fa-times-circle-o'}"></i><span>${r.es_revocado ? 'Activar' : 'Revocar'}</span>
                </button>
                <button type="button" class="cg-action-btn" data-action="delete" data-id="${r.relacion_id}"><i class="fa fa-trash-o"></i><span>Eliminar</span></button>
              </div>
            </td>
          </tr>`)
        .join('');
      applyCommonFilters();
    };

    reload().catch(() => {});
    btnNew?.addEventListener('click', reset);
    btnSaveTop?.addEventListener('click', () => form.requestSubmit());

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const editing = idHidden.value.trim();
      const payload = {
        juridico_actor_id: document.getElementById('vincJuridico').value,
        natural_actor_id: document.getElementById('vincNatural').value,
        cargo_empresa: document.getElementById('vincCargo').value.trim(),
        es_representante_legal: repToggle.checked,
        puede_gestionar_marketplace: mktToggle.checked,
        estado_vinculo: document.getElementById('vincEstado').value,
        fecha_inicio: document.getElementById('vincFechaIni').value,
        fecha_fin: document.getElementById('vincFechaFin').value || null,
      };
      try {
        const res = await apiFetch(editing ? `/api/cruds/vinculos-juridicos/${editing}` : '/api/cruds/vinculos-juridicos', {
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
      const id = btn.dataset.id;
      const action = btn.dataset.action;

      if (action === 'edit') {
        const rec = cacheRegistros.find((r) => String(r.relacion_id) === id);
        if (!rec) return;
        idHidden.value = rec.relacion_id;
        idDisplay.value = `#${rec.relacion_id}`;
        document.getElementById('vincJuridico').value = rec.juridico_actor_id;
        document.getElementById('vincNatural').value = rec.natural_actor_id;
        document.getElementById('vincCargo').value = rec.cargo_empresa;
        repToggle.checked = Boolean(rec.es_representante_legal);
        mktToggle.checked = Boolean(rec.puede_gestionar_marketplace);
        document.getElementById('vincEstado').value = rec.estado_vinculo;
        document.getElementById('vincFechaIni').value = rec.fecha_inicio_iso;
        document.getElementById('vincFechaFin').value = rec.fecha_fin_iso || '';
        btnDeleteTop.disabled = false;
        syncSwitches();
      } else if (action === 'activate' || action === 'revoke') {
        try {
          const res = await apiFetch(`/api/cruds/vinculos-juridicos/${id}/status`, {
            method: 'PATCH',
            body: JSON.stringify({ estado_vinculo: action === 'activate' ? 'ACTIVO' : 'REVOCADO' }),
          });
          showFeedback(res.mensaje);
          await reload();
        } catch (err) { showFeedback(err.message, 'error'); }
      } else if (action === 'delete') {
        if (!confirm(`¿Eliminar vínculo #${id}?`)) return;
        try {
          const res = await apiFetch(`/api/cruds/vinculos-juridicos/${id}`, { method: 'DELETE' });
          showFeedback(res.mensaje);
          if (idHidden.value === id) reset();
          await reload();
        } catch (err) { showFeedback(err.message, 'error'); }
      }
    });

    btnDeleteTop?.addEventListener('click', async () => {
      if (!idHidden.value || !confirm(`¿Eliminar vínculo #${idHidden.value}?`)) return;
      try {
        const res = await apiFetch(`/api/cruds/vinculos-juridicos/${idHidden.value}`, { method: 'DELETE' });
        showFeedback(res.mensaje);
        reset();
        await reload();
      } catch (err) { showFeedback(err.message, 'error'); }
    });
  }
});
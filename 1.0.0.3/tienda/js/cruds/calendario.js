document.addEventListener('DOMContentLoaded', () => {
  const root = document.querySelector('[data-cal-modulo]');
  if (!root) return;

  const modulo = root.dataset.calModulo;
  const esc = (s) =>
    String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  /* ==================== 1. VISTA PÚBLICA DEL CALENDARIO ==================== */
  if (modulo === 'vista-publica') {
    const mapa = window.__CAL_PUBLIC_MAP__ || {};
    const gridView = document.getElementById('calGridView');
    const listView = document.getElementById('calListView');
    const monthLabel = document.getElementById('calMonthLabel');
    const msgEl = document.getElementById('calPublicMsg');

    const MESES = ['Noviembre 2026', 'Diciembre 2026', 'Enero 2027', 'Febrero 2027'];
    let mesIdx = 1;
    let activeCat = 'todos';
    let activeMod = '';
    let activeAcc = '';

    const showMsg = (txt) => {
      if (!msgEl) return;
      msgEl.textContent = txt;
      msgEl.hidden = false;
      clearTimeout(showMsg._t);
      showMsg._t = setTimeout(() => { msgEl.hidden = true; }, 2600);
    };

    const setFeatured = (ev) => {
      if (!ev) return;
      document.getElementById('featPosterTitle').textContent = ev.titulo;
      document.getElementById('featBadgeTipo').textContent = ev.badgeTipo || 'EVENTO';
      document.getElementById('featBadgeMod').textContent = ev.modalidad || 'Presencial';
      document.getElementById('featTitulo').textContent = ev.titulo;
      document.getElementById('featFecha').textContent = ev.fechaHora || '';
      document.getElementById('featRecinto').textContent = `Recinto: ${ev.recinto || ''}`;
      document.getElementById('featOrg').textContent = ev.organizador || '';
      document.getElementById('featVistas').innerHTML = `<i class="fa fa-eye"></i> ${ev.vistas || '1,100 vistas'}`;
      document.getElementById('featInteres').innerHTML = `<i class="fa fa-user-o"></i> ${ev.interesados || '150 interesados'}`;
    };

    const applyFilters = () => {
      const chips = document.querySelectorAll('.cg-cal-chip');
      const visibles = [];
      chips.forEach((c) => {
        const okCat = activeCat === 'todos' || c.dataset.calCat === activeCat;
        const okMod = !activeMod || c.dataset.calMod === activeMod;
        const okAcc = !activeAcc || c.dataset.calAcc === activeAcc;
        const show = okCat && okMod && okAcc;
        c.hidden = !show;
        if (show && mapa[c.dataset.calEventId]) visibles.push(mapa[c.dataset.calEventId]);
      });

      if (listView && !listView.hidden) {
        listView.innerHTML = visibles.length
          ? visibles.map((e) => `
              <div class="cg-cal-agenda-item" data-cal-event-id="${esc(e.id)}">
                <div>
                  <h3>${esc(e.titulo)}</h3>
                  <p>${esc(e.fechaHora)} • ${esc(e.recinto)} • ${esc(e.acceso)}</p>
                </div>
                <span class="cg-cal-org-pill is-${esc(e.variante === 'teal' ? 'navy' : e.variante)}">${esc(e.organizador)}</span>
              </div>`).join('')
          : '<p style="padding:18px;text-align:center;color:#64748b;">No hay eventos con los filtros activos.</p>';
      }
    };

    document.querySelectorAll('[data-cal-cat]').forEach((btn) => {
      if (!btn.classList.contains('cg-cal-cat-pill')) return;
      btn.addEventListener('click', () => {
        document.querySelectorAll('.cg-cal-cat-pill').forEach((b) => b.classList.remove('is-active'));
        btn.classList.add('is-active');
        activeCat = btn.dataset.calCat;
        applyFilters();
      });
    });

    document.querySelectorAll('[data-cal-mod-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const val = btn.dataset.calModFilter;
        activeMod = activeMod === val ? '' : val;
        document.querySelectorAll('[data-cal-mod-filter]').forEach((b) => b.classList.toggle('is-active', b.dataset.calModFilter === activeMod));
        applyFilters();
      });
    });

    document.querySelectorAll('[data-cal-acc-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const val = btn.dataset.calAccFilter;
        activeAcc = activeAcc === val ? '' : val;
        document.querySelectorAll('[data-cal-acc-filter]').forEach((b) => b.classList.toggle('is-active', b.dataset.calAccFilter === activeAcc));
        applyFilters();
      });
    });

    document.querySelectorAll('[data-cal-view]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const v = btn.dataset.calView;
        document.querySelectorAll('[data-cal-view]').forEach((b) => b.classList.toggle('is-active', b.dataset.calView === v));
        const isList = v === 'lista' || v === 'agenda';
        if (gridView) gridView.hidden = isList;
        if (listView) listView.hidden = !isList;
        applyFilters();
      });
    });

    document.getElementById('btnCalPrev')?.addEventListener('click', () => {
      mesIdx = Math.max(0, mesIdx - 1);
      if (monthLabel) monthLabel.textContent = MESES[mesIdx];
    });
    document.getElementById('btnCalNext')?.addEventListener('click', () => {
      mesIdx = Math.min(MESES.length - 1, mesIdx + 1);
      if (monthLabel) monthLabel.textContent = MESES[mesIdx];
    });
    document.getElementById('btnCalToday')?.addEventListener('click', () => {
      mesIdx = 1;
      if (monthLabel) monthLabel.textContent = MESES[mesIdx];
    });

    root.addEventListener('click', (e) => {
      const target = e.target.closest('[data-cal-event-id]');
      if (target && mapa[target.dataset.calEventId]) {
        setFeatured(mapa[target.dataset.calEventId]);
      }
    });

    document.getElementById('btnCalSoloDestacados')?.addEventListener('click', () => {
      setFeatured(mapa['evt-103']);
      showMsg('Mostrando el evento destacado del mes.');
    });
    document.getElementById('btnCalRegistrar')?.addEventListener('click', () => showMsg('Pre-registro confirmado en vista previa Front.'));
    document.getElementById('btnCalInteres')?.addEventListener('click', () => showMsg('Evento agregado a tu lista de interés.'));
    return;
  }

  /* ==================== 2. LOS 4 CRUDS DEL CALENDARIO ==================== */
  let items = Array.isArray(window.__CAL_INITIAL__) ? [...window.__CAL_INITIAL__] : [];
  let activeFilter = 'ALL';

  const form = document.getElementById('calForm');
  const tbody = document.getElementById('calTableBody');
  const search = document.getElementById('calSearch');
  const countText = document.getElementById('calCountText');
  const feedback = document.getElementById('calFeedback');

  const showFeedback = (msg, isError = false) => {
    if (!feedback) return;
    feedback.textContent = msg;
    feedback.classList.toggle('is-error', isError);
    feedback.hidden = false;
  };

  document.querySelectorAll('[data-cal-filter]').forEach((b) => {
    b.addEventListener('click', () => {
      document.querySelectorAll('[data-cal-filter]').forEach((x) => x.classList.remove('is-active'));
      b.classList.add('is-active');
      activeFilter = b.dataset.calFilter;
      render();
    });
  });

  search?.addEventListener('input', () => render());
  document.getElementById('btnCalSaveTop')?.addEventListener('click', () => form?.requestSubmit());

  /* --- A) TIPOS DE EVENTO --- */
  if (modulo === 'tipos') {
    const fHex = document.getElementById('fColorHex');
    const fPick = document.getElementById('fColorPicker');
    const fDesc = document.getElementById('fDescripcion');
    const fCount = document.getElementById('fDescCount');

    const syncCount = () => { if (fCount && fDesc) fCount.textContent = `${fDesc.value.length} / 255 caracteres`; };
    fDesc?.addEventListener('input', syncCount);
    fPick?.addEventListener('input', () => { fHex.value = fPick.value.toUpperCase(); });
    fHex?.addEventListener('input', () => { if (/^#[0-9A-Fa-f]{6}$/.test(fHex.value)) fPick.value = fHex.value; });
    syncCount();

    const load = (x) => {
      document.getElementById('fIdHidden').value = x.id;
      document.getElementById('fIdDisplay').value = `#${x.id}`;
      document.getElementById('fCodigo').value = x.codigo;
      document.getElementById('fNombre').value = x.nombre;
      fHex.value = x.colorHex;
      if (/^#[0-9A-Fa-f]{6}$/.test(x.colorHex)) fPick.value = x.colorHex;
      document.getElementById('fIcono').value = x.iconoUi || '';
      document.getElementById('fOrden').value = x.orden;
      document.getElementById('fEstatus').value = x.estatus;
      fDesc.value = x.descripcion || '';
      syncCount();
    };

    const reset = () => {
      form.reset();
      const next = String(Math.max(5, ...items.map((i) => Number(i.id) || 0)) + 1).padStart(2, '0');
      document.getElementById('fIdHidden').value = '';
      document.getElementById('fIdDisplay').value = `#${next}`;
      fHex.value = '#0F766E';
      fPick.value = '#0f766e';
      syncCount();
      showFeedback('Listo para crear un nuevo tipo de evento.');
    };

    function render() {
      const q = (search?.value || '').trim().toLowerCase();
      const list = items.filter((x) => (activeFilter === 'ALL' || x.estatus === activeFilter) && (!q || `${x.id} ${x.codigo} ${x.nombre} ${x.descripcion}`.toLowerCase().includes(q)));
      tbody.innerHTML = list.map((x) => `
        <tr>
          <td><strong>${esc(x.id)}</strong><br><small>${esc(x.codigo)}</small></td>
          <td><strong>${esc(x.nombre)}</strong><br><span class="cg-cal-dot" style="background:${esc(x.colorHex)};margin-right:4px;"></span><small>${esc(x.colorHex)}</small></td>
          <td><strong>Orden: ${esc(x.orden)}</strong><br><span class="cg-cal-st ${x.estatus === 'ACTIVO' ? 'is-green' : 'is-gray'}">${esc(x.estatus)}</span></td>
          <td><div class="cg-cal-row-btns">
            <button type="button" class="cg-cal-rbtn" data-act="edit" data-id="${esc(x.id)}"><i class="fa fa-pencil-square-o"></i> Editar</button>
            <button type="button" class="cg-cal-rbtn" data-act="toggle" data-id="${esc(x.id)}"><i class="fa fa-ban"></i> ${x.estatus === 'ACTIVO' ? 'Inactivar' : 'Activar'}</button>
            <button type="button" class="cg-cal-rbtn" data-act="del" data-id="${esc(x.id)}"><i class="fa fa-trash-o"></i> Eliminar</button>
          </div></td>
        </tr>`).join('') || '<tr><td colspan="4">Sin registros.</td></tr>';
      if (countText) countText.textContent = `Mostrando ${list.length} de ${items.length} tipos de evento`;
    }

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const codigo = document.getElementById('fCodigo').value.trim().toUpperCase();
      const nombre = document.getElementById('fNombre').value.trim();
      if (!codigo || !nombre) return showFeedback('Completa Código y Nombre Tipo.', true);
      const hid = document.getElementById('fIdHidden').value;
      const rec = {
        id: hid || document.getElementById('fIdDisplay').value.replace('#', ''),
        codigo,
        nombre,
        colorHex: fHex.value.trim() || '#0F766E',
        iconoUi: document.getElementById('fIcono').value.trim(),
        orden: Number(document.getElementById('fOrden').value) || 1,
        estatus: document.getElementById('fEstatus').value,
        descripcion: fDesc.value.trim(),
      };
      const idx = items.findIndex((i) => i.id === hid);
      if (idx >= 0) items[idx] = rec;
      else { items.push(rec); document.getElementById('fIdHidden').value = rec.id; }
      showFeedback(`Tipo de evento ${rec.codigo} guardado en vista previa.`);
      render();
    });

    tbody.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-act]');
      if (!btn) return;
      const x = items.find((i) => i.id === btn.dataset.id);
      if (!x) return;
      if (btn.dataset.act === 'edit') load(x);
      else if (btn.dataset.act === 'toggle') { x.estatus = x.estatus === 'ACTIVO' ? 'INACTIVO' : 'ACTIVO'; render(); }
      else if (btn.dataset.act === 'del' && confirm(`¿Eliminar ${x.nombre}?`)) { items = items.filter((i) => i.id !== x.id); reset(); render(); }
    });

    document.getElementById('btnCalNew')?.addEventListener('click', reset);
    document.getElementById('btnCalDeleteTop')?.addEventListener('click', () => {
      const id = document.getElementById('fIdHidden').value;
      if (id && confirm(`¿Eliminar registro #${id}?`)) { items = items.filter((i) => i.id !== id); reset(); render(); }
    });
    render();
  }

  /* --- B) MAESTRO DE EVENTOS --- */
  if (modulo === 'eventos') {
    const load = (x) => {
      document.getElementById('fIdHidden').value = x.id;
      document.getElementById('fIdDisplay').value = `#${x.id}`;
      document.getElementById('fCodigo').value = x.codigo;
      document.getElementById('fTipo').value = x.tipo;
      document.getElementById('fOrigen').value = x.origen;
      document.getElementById('fActor').value = x.actor;
      document.getElementById('fCategoria').value = x.categoria;
      document.getElementById('fTitulo').value = x.titulo;
      document.getElementById('fSlug').value = x.slug;
      document.getElementById('fInicio').value = x.fechaInicio;
      document.getElementById('fFin').value = x.fechaFin;
      document.getElementById('fModalidad').value = x.modalidad;
      document.getElementById('fRecinto').value = x.recinto;
      document.getElementById('fAcceso').value = x.tipoAcceso;
      document.getElementById('fCosto').value = x.costoUsd;
      document.getElementById('fCupo').value = x.cupoMax;
      document.getElementById('fEstatus').value = x.estatus;
      document.getElementById('fDestacado').value = x.destacado ? '1' : '0';
      document.getElementById('fDescripcion').value = x.descripcion || '';
    };

    const reset = () => {
      form.reset();
      const next = String(Math.max(123, ...items.map((i) => Number(i.id) || 0)) + 1);
      document.getElementById('fIdHidden').value = '';
      document.getElementById('fIdDisplay').value = `#${next}`;
      document.getElementById('fCodigo').value = `EVT-2026-000${next}`;
      showFeedback('Listo para registrar un nuevo evento.');
    };

    function render() {
      const q = (search?.value || '').trim().toLowerCase();
      const list = items.filter((x) => {
        const okF = activeFilter === 'ALL' || (activeFilter === 'DESTACADO' ? x.destacado : x.estatus === activeFilter);
        const okQ = !q || `${x.id} ${x.codigo} ${x.titulo} ${x.recinto} ${x.organizador}`.toLowerCase().includes(q);
        return okF && okQ;
      });
      tbody.innerHTML = list.map((x) => `
        <tr>
          <td><strong>${esc(x.id)}</strong><br><small>${esc(x.codigo)}</small></td>
          <td><strong>${esc(x.titulo)}</strong><br><small>${esc(x.tipo)} • ${esc(x.organizador)}</small></td>
          <td><strong>${esc(x.fechaResumen)}</strong><br><small>${esc(x.modalidad)} • ${esc(x.recintoCorto || x.recinto)}</small></td>
          <td>
            <span class="cg-cal-st ${x.estatus === 'PUBLICADO' ? 'is-green' : x.estatus === 'PROGRAMADO' ? 'is-blue' : 'is-gray'}">${esc(x.estatus)}</span>
            ${x.destacado ? '<br><span class="cg-cal-st is-amber" style="margin-top:4px;"><i class="fa fa-star"></i> DESTACADO</span>' : ''}
          </td>
          <td><div class="cg-cal-row-btns">
            <button type="button" class="cg-cal-rbtn" data-act="edit" data-id="${esc(x.id)}"><i class="fa fa-pencil-square-o"></i> Editar</button>
            <button type="button" class="cg-cal-rbtn" data-act="toggle" data-id="${esc(x.id)}"><i class="fa fa-pause-circle-o"></i> ${x.estatus === 'PUBLICADO' ? 'Pausar' : 'Publicar'}</button>
            <button type="button" class="cg-cal-rbtn" data-act="del" data-id="${esc(x.id)}"><i class="fa fa-trash-o"></i> Eliminar</button>
          </div></td>
        </tr>`).join('') || '<tr><td colspan="5">Sin eventos.</td></tr>';
      if (countText) countText.textContent = `Mostrando ${list.length} de ${items.length} eventos`;
    }

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const titulo = document.getElementById('fTitulo').value.trim();
      if (!titulo) return showFeedback('Ingresa el título del evento.', true);
      const hid = document.getElementById('fIdHidden').value;
      const actor = document.getElementById('fActor').value.trim();
      const rec = {
        id: hid || document.getElementById('fIdDisplay').value.replace('#', ''),
        codigo: document.getElementById('fCodigo').value,
        tipo: document.getElementById('fTipo').value,
        origen: document.getElementById('fOrigen').value,
        actor,
        organizador: actor.split('-')[1]?.split('(')[0]?.trim() || actor,
        categoria: document.getElementById('fCategoria').value.trim(),
        titulo,
        slug: document.getElementById('fSlug').value.trim(),
        fechaInicio: document.getElementById('fInicio').value.trim(),
        fechaFin: document.getElementById('fFin').value.trim(),
        fechaResumen: `${document.getElementById('fInicio').value.slice(0, 10)} al ${document.getElementById('fFin').value.slice(0, 10)}`,
        zonaHoraria: 'America/Caracas',
        modalidad: document.getElementById('fModalidad').value,
        recinto: document.getElementById('fRecinto').value.trim(),
        recintoCorto: document.getElementById('fRecinto').value.trim(),
        tipoAcceso: document.getElementById('fAcceso').value,
        costoUsd: document.getElementById('fCosto').value.trim(),
        cupoMax: document.getElementById('fCupo').value.trim(),
        estatus: document.getElementById('fEstatus').value,
        destacado: document.getElementById('fDestacado').value === '1',
        descripcion: document.getElementById('fDescripcion').value.trim(),
      };
      const idx = items.findIndex((i) => i.id === hid);
      if (idx >= 0) items[idx] = rec;
      else { items.unshift(rec); document.getElementById('fIdHidden').value = rec.id; }
      showFeedback(`Evento ${rec.codigo} guardado en vista previa.`);
      render();
    });

    tbody.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-act]');
      if (!btn) return;
      const x = items.find((i) => i.id === btn.dataset.id);
      if (!x) return;
      if (btn.dataset.act === 'edit') load(x);
      else if (btn.dataset.act === 'toggle') { x.estatus = x.estatus === 'PUBLICADO' ? 'PAUSADO' : 'PUBLICADO'; render(); }
      else if (btn.dataset.act === 'del' && confirm(`¿Eliminar evento #${x.id}?`)) { items = items.filter((i) => i.id !== x.id); reset(); render(); }
    });

    document.getElementById('btnCalNew')?.addEventListener('click', reset);
    document.getElementById('btnCalDeleteTop')?.addEventListener('click', () => {
      const id = document.getElementById('fIdHidden').value;
      if (id && confirm(`¿Eliminar evento #${id}?`)) { items = items.filter((i) => i.id !== id); reset(); render(); }
    });
    render();
  }

  /* --- C) SUSCRIPTORES E INTERÉS --- */
  if (modulo === 'suscriptores') {
    const keyOf = (x) => `${x.idEvento}|${x.idActor}`;
    const load = (x) => {
      document.getElementById('fKeyHidden').value = keyOf(x);
      document.getElementById('fEvento').value = x.idEvento.replace(/^0+/, '') || x.idEvento;
      document.getElementById('fActor').value = x.actorTexto;
      document.getElementById('fEstado').value = x.estado;
      document.getElementById('fRecordatorio').value = x.recordatorio;
      document.getElementById('fCreado').value = x.fechaRegistro;
      document.getElementById('fActualizado').value = x.ultimaActualizacion;
    };

    function render() {
      const q = (search?.value || '').trim().toLowerCase();
      const list = items.filter((x) => (activeFilter === 'ALL' || x.estado === activeFilter) && (!q || `${x.idEvento} ${x.idActor} ${x.tituloEvento} ${x.actorDetalle}`.toLowerCase().includes(q)));
      tbody.innerHTML = list.map((x) => {
        const cls = x.estado === 'ASISTENCIA_CONFIRMADA' ? 'is-green' : x.estado === 'INTERESADO' ? 'is-amber' : 'is-gray';
        return `
        <tr>
          <td><strong>#${esc(x.idEvento)}</strong><br><small>#${esc(x.idActor)}</small></td>
          <td><strong>${esc(x.tituloEvento)}</strong><br><small>${esc(x.actorDetalle)}</small></td>
          <td><span class="cg-cal-st ${cls}">${esc(x.estado)}</span><br><small>${esc(x.recordatorioTexto)}</small></td>
          <td><div class="cg-cal-row-btns">
            <button type="button" class="cg-cal-rbtn" data-act="edit" data-key="${esc(keyOf(x))}"><i class="fa fa-pencil-square-o"></i> Editar</button>
            <button type="button" class="cg-cal-rbtn" data-act="confirm" data-key="${esc(keyOf(x))}"><i class="fa fa-check-circle-o"></i> Confirmar</button>
            <button type="button" class="cg-cal-rbtn" data-act="del" data-key="${esc(keyOf(x))}"><i class="fa fa-trash-o"></i> Eliminar</button>
          </div></td>
        </tr>`;
      }).join('') || '<tr><td colspan="4">Sin suscriptores.</td></tr>';
      if (countText) countText.textContent = `Mostrando ${list.length} de ${items.length} registros`;
    }

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const sel = document.getElementById('fEvento');
      const idEv = sel.value.padStart(4, '0');
      const actorTxt = document.getElementById('fActor').value.trim();
      const idAct = actorTxt.match(/\d+/)?.[0] || '2099';
      const rec = {
        idEvento: idEv,
        idActor: idAct,
        tituloEvento: sel.selectedOptions[0]?.textContent.split('·')[1]?.trim() || 'Evento',
        actorTexto: actorTxt,
        actorDetalle: actorTxt.replace(/^\d+\s*-\s*/, ''),
        estado: document.getElementById('fEstado').value,
        recordatorio: document.getElementById('fRecordatorio').value,
        recordatorioTexto: `Recordatorio: ${document.getElementById('fRecordatorio').value}`,
        fechaRegistro: document.getElementById('fCreado').value || 'Hoy',
        ultimaActualizacion: 'Actualizado ahora',
      };
      const k = document.getElementById('fKeyHidden').value;
      const idx = items.findIndex((i) => keyOf(i) === k);
      if (idx >= 0) items[idx] = rec;
      else items.unshift(rec);
      document.getElementById('fKeyHidden').value = keyOf(rec);
      showFeedback('Registro de suscriptor/asistencia guardado.');
      render();
    });

    tbody.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-act]');
      if (!btn) return;
      const x = items.find((i) => keyOf(i) === btn.dataset.key);
      if (!x) return;
      if (btn.dataset.act === 'edit') load(x);
      else if (btn.dataset.act === 'confirm') { x.estado = 'ASISTENCIA_CONFIRMADA'; x.recordatorioTexto = 'Recordatorio: Enviado'; render(); }
      else if (btn.dataset.act === 'del' && confirm('¿Eliminar este registro?')) { items = items.filter((i) => keyOf(i) !== btn.dataset.key); render(); }
    });

    document.getElementById('btnCalNew')?.addEventListener('click', () => { form.reset(); document.getElementById('fKeyHidden').value = ''; showFeedback('Listo para registrar un suscriptor.'); });
    render();
  }

  /* --- D) AUDITORÍA ISO 27000 --- */
  if (modulo === 'auditoria') {
    const load = (x) => {
      document.getElementById('fIdHidden').value = x.idAuditoria;
      document.getElementById('fIdDisplay').value = `#${x.idAuditoria}`;
      document.getElementById('fEventoTexto').value = x.eventoTexto;
      document.getElementById('fUsuario').value = x.usuarioApp;
      document.getElementById('fAccion').value = x.accion;
      document.getElementById('fEstAnt').value = x.estatusAnterior;
      document.getElementById('fEstNvo').value = x.estatusNuevo;
      document.getElementById('fFecha').value = x.fechaHora;
      document.getElementById('fDetalle').value = x.detalle;
    };

    function render() {
      const q = (search?.value || '').trim().toLowerCase();
      const list = items.filter((x) => (activeFilter === 'ALL' || x.accion === activeFilter) && (!q || `${x.idAuditoria} ${x.codigoEvento} ${x.nombreEvento} ${x.usuarioApp} ${x.accion}`.toLowerCase().includes(q)));
      tbody.innerHTML = list.map((x) => {
        const cls = x.accion === 'CAMBIO_ESTATUS' ? 'is-teal' : x.accion === 'EDITAR' ? 'is-blue' : x.accion === 'ELIMINAR_LOGICO' ? 'is-red' : 'is-gray';
        return `
        <tr>
          <td><strong>${esc(x.idAuditoria)}</strong><br><small>${esc(x.codigoEvento)}</small><br><small>${esc(x.nombreEvento)}</small></td>
          <td><span class="cg-cal-st ${cls}">${esc(x.accion)}</span><br><small>${esc(x.transicion)}</small></td>
          <td><strong>${esc(x.usuarioApp)}</strong><br><small>${esc(x.fechaHora)}</small></td>
          <td><div class="cg-cal-row-btns">
            <button type="button" class="cg-cal-rbtn" data-act="edit" data-id="${esc(x.idAuditoria)}"><i class="fa fa-pencil-square-o"></i> Ver/Editar</button>
            <button type="button" class="cg-cal-rbtn" data-act="del" data-id="${esc(x.idAuditoria)}"><i class="fa fa-trash-o"></i> Eliminar</button>
          </div></td>
        </tr>`;
      }).join('') || '<tr><td colspan="4">Sin auditorías.</td></tr>';
      if (countText) countText.textContent = `Mostrando ${list.length} de ${items.length} auditorías`;
    }

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const hid = document.getElementById('fIdHidden').value;
      const evTxt = document.getElementById('fEventoTexto').value.trim();
      const estA = document.getElementById('fEstAnt').value.trim();
      const estN = document.getElementById('fEstNvo').value.trim();
      const rec = {
        idAuditoria: hid || String(Math.max(9045, ...items.map((i) => Number(i.idAuditoria) || 0)) + 1),
        eventoTexto: evTxt,
        codigoEvento: evTxt.match(/EVT-\d+-\d+/)?.[0] || 'EVT-2026-000120',
        nombreEvento: evTxt.replace(/^#\d+\s*-\s*EVT-\d+-\d+\s*/, '') || evTxt,
        usuarioApp: document.getElementById('fUsuario').value.trim(),
        accion: document.getElementById('fAccion').value,
        estatusAnterior: estA,
        estatusNuevo: estN,
        transicion: `${estA || 'NULL'} → ${estN || 'ACTIVO'}`,
        fechaHora: document.getElementById('fFecha').value || 'Hoy',
        detalle: document.getElementById('fDetalle').value.trim(),
      };
      const idx = items.findIndex((i) => i.idAuditoria === hid);
      if (idx >= 0) items[idx] = rec;
      else items.unshift(rec);
      document.getElementById('fIdHidden').value = rec.idAuditoria;
      showFeedback(`Auditoría #${rec.idAuditoria} registrada en vista previa.`);
      render();
    });

    tbody.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-act]');
      if (!btn) return;
      const x = items.find((i) => i.idAuditoria === btn.dataset.id);
      if (!x) return;
      if (btn.dataset.act === 'edit') load(x);
      else if (btn.dataset.act === 'del' && confirm(`¿Eliminar auditoría #${x.idAuditoria}?`)) { items = items.filter((i) => i.idAuditoria !== x.idAuditoria); render(); }
    });

    document.getElementById('btnCalNew')?.addEventListener('click', () => { form.reset(); document.getElementById('fIdHidden').value = ''; showFeedback('Listo para registrar una auditoría.'); });
    render();
  }
});
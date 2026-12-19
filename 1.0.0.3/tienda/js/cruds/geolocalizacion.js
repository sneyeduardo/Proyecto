document.addEventListener('DOMContentLoaded', () => {
  const root = document.querySelector('[data-gps-modulo]');
  if (!root) return;

  const modulo = root.dataset.gpsModulo;
  let items = Array.isArray(window.__GPS_INITIAL__) ? [...window.__GPS_INITIAL__] : [];
  let activeFilter = 'ALL';

  const esc = (s) =>
    String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const feedback = document.getElementById('gpsFeedback');
  const showFeedback = (msg, isErr = false) => {
    if (!feedback) return;
    feedback.textContent = msg;
    feedback.classList.toggle('is-error', isErr);
    feedback.hidden = false;
  };

  /* ==================== 1. MAPA GEOESPACIAL ==================== */
  if (modulo === 'mapa') {
    const markersLayer = document.getElementById('gpsMarkersLayer');
    const nearbyList = document.getElementById('gpsNearbyList');
    const nearbySearch = document.getElementById('gpsNearbySearch');
    const ring = document.getElementById('gpsCoverageRing');
    const radioSel = document.getElementById('gpsRadioSelect');
    const caption = document.getElementById('gpsMapCaption');
    const mapGrid = document.getElementById('gpsMapGrid');
    const mapSection = document.getElementById('gpsMapSection');
    const sideSection = document.getElementById('gpsSideSection');

    let selectedId = items[0]?.id || '';
    let scale = 1;

    const selectSede = (u) => {
      if (!u) return;
      selectedId = u.id;
      document.getElementById('popTipo').textContent = u.tipoCodigo;
      document.getElementById('popNombre').textContent = u.nombreUbicacion;
      document.getElementById('popActor').textContent = u.actorNombre;
      document.getElementById('popCodigo').textContent = `${u.codigo} · ${u.tipoCodigo}`;
      document.getElementById('popDir').textContent = u.direccion;
      document.getElementById('popCoords').textContent = `Plus Code: ${u.plusCode} | Lat: ${u.latitud.slice(0, 7)}, Lon: ${u.longitud.slice(0, 8)}`;
      document.getElementById('popMapsLink').href = `https://maps.google.com/?q=${u.latitud},${u.longitud}`;

      document.getElementById('detNombre').textContent = u.nombreUbicacion;
      document.getElementById('detActor').textContent = u.actorNombre;
      document.getElementById('detContacto').textContent = u.contacto;
      document.getElementById('detTel').textContent = u.telefono;
      document.getElementById('detHorario').textContent = u.horario;
      document.getElementById('detVerif').textContent = u.verificacion;
      document.getElementById('detWaLink').href = `https://wa.me/${u.telefono.replace(/[^\d]/g, '')}`;
      document.getElementById('detServicios').innerHTML = (u.servicios || [])
        .map((s) => `<span><i class="fa fa-check"></i>${esc(s)}</span>`)
        .join('');

      if (ring) {
        ring.style.left = `${u.x}%`;
        ring.style.top = `${u.y}%`;
        const km = Number(radioSel?.value || u.radioKm || 15);
        const px = Math.round((130 + km * 3.5) * scale);
        ring.style.width = `${px}px`;
        ring.style.height = `${px}px`;
      }
      if (caption) caption.textContent = `${u.privacidad} • Radio ${radioSel?.value || u.radioKm} km`;
      renderMap();
    };

    const getFiltered = () => {
      const q = (nearbySearch?.value || '').trim().toLowerCase();
      return items.filter((u) => {
        const okF =
          activeFilter === 'ALL' ||
          (activeFilter === 'RETIRO' ? u.retiroTienda : activeFilter === 'PESADO' ? u.transportePesado : u.tipoCodigo === activeFilter);
        const okQ = !q || `${u.nombreUbicacion} ${u.actorNombre} ${u.tipoCodigo} ${u.direccion} ${u.geografia}`.toLowerCase().includes(q);
        return okF && okQ;
      });
    };

    function renderMap() {
      const list = getFiltered();
      if (markersLayer) {
        markersLayer.innerHTML = list
          .map((u) => `
            <button type="button" class="cg-gps-pin is-${esc(u.colorPin)} ${u.id === selectedId ? 'is-selected' : ''}"
              style="left:${u.x}%;top:${u.y}%;" data-select-id="${esc(u.id)}" title="${esc(u.nombreUbicacion)}">
              <i class="${esc(u.iconoPin)}"></i>
            </button>`)
          .join('');
      }
      if (nearbyList) {
        nearbyList.innerHTML = list
          .map((u) => `
            <article class="cg-gps-nearby-item ${u.id === selectedId ? 'is-selected' : ''}" data-select-id="${esc(u.id)}">
              <div>
                <strong>${esc(u.nombreUbicacion)} • ${esc(u.actorNombre)}</strong>
                <p>${esc(u.tipoCodigo)} • ${esc(u.distanciaTexto)} • ${esc(u.direccion)}</p>
              </div>
              <span class="cg-gps-badge is-blue">${esc(u.estatus)}</span>
            </article>`)
          .join('') || '<p style="font-size:12px;color:#64748b;">Sin ubicaciones para este filtro.</p>';
      }
    }

    root.addEventListener('click', (e) => {
      const sel = e.target.closest('[data-select-id]');
      if (sel) {
        const found = items.find((x) => x.id === sel.dataset.selectId);
        if (found) selectSede(found);
      }
    });

    document.querySelectorAll('[data-map-filter]').forEach((b) => {
      b.addEventListener('click', () => {
        document.querySelectorAll('[data-map-filter]').forEach((x) => x.classList.remove('is-active'));
        b.classList.add('is-active');
        activeFilter = b.dataset.mapFilter;
        renderMap();
      });
    });

    document.querySelectorAll('[data-map-view]').forEach((b) => {
      b.addEventListener('click', () => {
        const v = b.dataset.mapView;
        document.querySelectorAll('[data-map-view]').forEach((x) => x.classList.toggle('is-active', x.dataset.mapView === v));
        mapGrid.classList.toggle('is-only-map', v === 'mapa');
        mapGrid.classList.toggle('is-only-list', v === 'lista');
        mapSection.hidden = v === 'lista';
        sideSection.hidden = v === 'mapa';
      });
    });

    nearbySearch?.addEventListener('input', renderMap);
    radioSel?.addEventListener('change', () => selectSede(items.find((x) => x.id === selectedId) || items[0]));
    document.getElementById('btnZoomIn')?.addEventListener('click', () => { scale = Math.min(1.4, scale + 0.15); selectSede(items.find((x) => x.id === selectedId) || items[0]); });
    document.getElementById('btnZoomOut')?.addEventListener('click', () => { scale = Math.max(0.75, scale - 0.15); selectSede(items.find((x) => x.id === selectedId) || items[0]); });
    document.getElementById('btnGpsCerca')?.addEventListener('click', () => selectSede(items[0]));

    selectSede(items[0]);
    return;
  }

  /* ==================== 2. LOS 3 CRUDS GPS ==================== */
  const form = document.getElementById('gpsForm');
  const tbody = document.getElementById('gpsTableBody');
  const search = document.getElementById('gpsSearch');
  const countText = document.getElementById('gpsCountText');

  document.querySelectorAll('[data-gps-filter]').forEach((b) => {
    b.addEventListener('click', () => {
      document.querySelectorAll('[data-gps-filter]').forEach((x) => x.classList.remove('is-active'));
      b.classList.add('is-active');
      activeFilter = b.dataset.gpsFilter;
      render();
    });
  });

  search?.addEventListener('input', () => render());
  document.getElementById('btnGpsSaveTop')?.addEventListener('click', () => form?.requestSubmit());

  /* --- A) TIPOS DE UBICACIÓN --- */
  if (modulo === 'tipos') {
    const load = (x) => {
      document.getElementById('gIdHidden').value = x.id;
      document.getElementById('gIdDisplay').value = `#${x.id}`;
      document.getElementById('gCodigo').value = x.codigo;
      document.getElementById('gNombre').value = x.nombre;
      document.getElementById('gAplica').value = x.aplica;
      document.getElementById('gIcono').value = x.iconoNombre;
      document.getElementById('gOrden').value = x.orden;
      document.getElementById('gEstatus').value = x.estatus;
      document.getElementById('gDesc').value = x.descripcion || '';
    };

    const reset = () => {
      form.reset();
      const next = String(Math.max(6, ...items.map((i) => Number(i.id) || 0)) + 1).padStart(2, '0');
      document.getElementById('gIdHidden').value = '';
      document.getElementById('gIdDisplay').value = `#${next}`;
      showFeedback('Listo para registrar un nuevo tipo de ubicación.');
    };

    function render() {
      const q = (search?.value || '').trim().toLowerCase();
      const list = items.filter((x) => (activeFilter === 'ALL' || x.estatus === activeFilter) && (!q || `${x.id} ${x.codigo} ${x.nombre} ${x.iconoNombre}`.toLowerCase().includes(q)));
      tbody.innerHTML = list.map((x) => `
        <tr>
          <td><strong>${esc(x.id)}</strong><br><small>${esc(x.codigo)}</small></td>
          <td><strong>${esc(x.nombre)}</strong><br><small>Aplica: ${esc(x.aplica)}</small></td>
          <td><i class="${esc(x.iconoFa || 'fa fa-map-marker')}"></i> ${esc(x.iconoNombre)}<br><small>Orden: ${esc(x.orden)}</small></td>
          <td><span class="cg-gps-badge ${x.estatus === 'ACTIVO' ? 'is-green' : 'is-gray'}">${esc(x.estatus)}</span></td>
          <td><div class="cg-gps-row-btns">
            <button type="button" class="cg-gps-rbtn" data-act="edit" data-id="${esc(x.id)}"><i class="fa fa-pencil-square-o"></i> Editar</button>
            <button type="button" class="cg-gps-rbtn" data-act="toggle" data-id="${esc(x.id)}"><i class="fa fa-ban"></i> ${x.estatus === 'ACTIVO' ? 'Inactivar' : 'Activar'}</button>
            <button type="button" class="cg-gps-rbtn" data-act="del" data-id="${esc(x.id)}"><i class="fa fa-trash-o"></i> Eliminar</button>
          </div></td>
        </tr>`).join('') || '<tr><td colspan="5">Sin registros.</td></tr>';
      if (countText) countText.textContent = `Mostrando ${list.length} de ${items.length} tipos de ubicación`;
    }

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const codigo = document.getElementById('gCodigo').value.trim().toUpperCase();
      const nombre = document.getElementById('gNombre').value.trim();
      if (!codigo || !nombre) return showFeedback('Completa Código y Nombre Tipo.', true);
      const hid = document.getElementById('gIdHidden').value;
      const rec = {
        id: hid || document.getElementById('gIdDisplay').value.replace('#', ''),
        codigo,
        nombre,
        aplica: document.getElementById('gAplica').value,
        iconoNombre: document.getElementById('gIcono').value.trim() || 'map-pin',
        iconoFa: 'fa fa-map-marker',
        orden: Number(document.getElementById('gOrden').value) || 1,
        estatus: document.getElementById('gEstatus').value,
        descripcion: document.getElementById('gDesc').value.trim(),
      };
      const idx = items.findIndex((i) => i.id === hid);
      if (idx >= 0) items[idx] = rec;
      else { items.push(rec); document.getElementById('gIdHidden').value = rec.id; }
      showFeedback(`Tipo de ubicación ${rec.codigo} guardado en vista previa.`);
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

    document.getElementById('btnGpsNew')?.addEventListener('click', reset);
    render();
  }

  /* --- B) UBICACIONES GPS ACTORES --- */
  if (modulo === 'ubicaciones') {
    const load = (x) => {
      document.getElementById('gIdHidden').value = x.id;
      document.getElementById('gIdDisplay').value = `#${x.id}`;
      document.getElementById('gCodigo').value = x.codigo;
      document.getElementById('gActor').value = x.actorTexto;
      document.getElementById('gTipo').value = x.tipoCodigo;
      document.getElementById('gSedePrincipal').value = x.sedePrincipal ? '1' : '0';
      document.getElementById('gNombre').value = x.nombreUbicacion;
      document.getElementById('gAlias').value = x.aliasCorto || '';
      document.getElementById('gPais').value = x.pais;
      document.getElementById('gEstado').value = x.estado;
      document.getElementById('gMunicipio').value = x.municipio;
      document.getElementById('gDireccion').value = x.direccion;
      document.getElementById('gReferencia').value = x.referencia || '';
      document.getElementById('gLat').value = x.latitud;
      document.getElementById('gLon').value = x.longitud;
      document.getElementById('gPrivacidad').value = x.privacidad;
      document.getElementById('gRadio').value = x.radioKm;
      document.getElementById('gVerif').value = x.verificacion;
      document.getElementById('gEstatus').value = x.estatus;
    };

    const reset = () => {
      form.reset();
      const next = String(Math.max(454, ...items.map((i) => Number(i.id) || 0)) + 1).padStart(4, '0');
      document.getElementById('gIdHidden').value = '';
      document.getElementById('gIdDisplay').value = `#${next}`;
      document.getElementById('gCodigo').value = `UBI-2026-00${next}`;
      showFeedback('Listo para registrar una nueva ubicación GPS.');
    };

    function render() {
      const q = (search?.value || '').trim().toLowerCase();
      const list = items.filter((x) => {
        const okF =
          activeFilter === 'ALL' ||
          (activeFilter === 'SEDE_PRINCIPAL' ? x.tipoCodigo === 'SEDE_PRINCIPAL' || x.sedePrincipal : activeFilter === 'VERIFICADA_MAPA' ? x.verificacion === 'VERIFICADA_MAPA' : x.estatus === activeFilter);
        const okQ = !q || `${x.id} ${x.codigo} ${x.nombreUbicacion} ${x.actorNombre} ${x.geografia} ${x.direccion}`.toLowerCase().includes(q);
        return okF && okQ;
      });
      tbody.innerHTML = list.map((x) => `
        <tr>
          <td><strong>${esc(x.id)}</strong><br><small>${esc(x.codigo)}</small></td>
          <td><strong>${esc(x.nombreUbicacion)}</strong><br><small>${esc(x.actorNombre)} • ${esc(x.actorTipo)}</small></td>
          <td><strong>${esc(x.geografia)}</strong><br><small>${esc(x.direccion)}</small></td>
          <td><strong>Lat: ${esc(x.latitud.slice(0, 7))}</strong><br><strong>Lon: ${esc(x.longitud.slice(0, 8))}</strong><br><small>${esc(x.privacidad)}</small></td>
          <td><span class="cg-gps-badge is-teal">${esc(x.tipoCodigo)}</span><br><small style="color:#166534;font-weight:700;">${esc(x.estatus)}</small></td>
          <td><div class="cg-gps-row-btns">
            <button type="button" class="cg-gps-rbtn" data-act="edit" data-id="${esc(x.id)}"><i class="fa fa-pencil-square-o"></i> Editar</button>
            <a href="/directorio/mapa-gps" class="cg-gps-rbtn" style="text-decoration:none;"><i class="fa fa-crosshairs"></i> Sede/GPS</a>
            <button type="button" class="cg-gps-rbtn" data-act="del" data-id="${esc(x.id)}"><i class="fa fa-trash-o"></i> Eliminar</button>
          </div></td>
        </tr>`).join('') || '<tr><td colspan="6">Sin ubicaciones.</td></tr>';
      if (countText) countText.textContent = `Mostrando ${list.length} de ${items.length} ubicaciones`;
    }

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const nombre = document.getElementById('gNombre').value.trim();
      const dir = document.getElementById('gDireccion').value.trim();
      if (!nombre || !dir) return showFeedback('Completa Nombre Ubicación y Dirección.', true);
      const hid = document.getElementById('gIdHidden').value;
      const actorTxt = document.getElementById('gActor').value.trim();
      const est = document.getElementById('gEstado').value.trim();
      const mun = document.getElementById('gMunicipio').value.trim();
      const rec = {
        id: hid || document.getElementById('gIdDisplay').value.replace('#', ''),
        codigo: document.getElementById('gCodigo').value,
        actorTexto: actorTxt,
        actorNombre: actorTxt.split('-')[1]?.split('(')[0]?.trim() || actorTxt,
        actorTipo: actorTxt.includes('NATURAL') ? 'NATURAL' : 'JURIDICO',
        tipoCodigo: document.getElementById('gTipo').value,
        sedePrincipal: document.getElementById('gSedePrincipal').value === '1',
        nombreUbicacion: nombre,
        aliasCorto: document.getElementById('gAlias').value.trim(),
        pais: document.getElementById('gPais').value.trim(),
        estado: est,
        municipio: mun,
        geografia: `${est} / ${mun}`,
        direccion: dir,
        referencia: document.getElementById('gReferencia').value.trim(),
        latitud: document.getElementById('gLat').value.trim(),
        longitud: document.getElementById('gLon').value.trim(),
        privacidad: document.getElementById('gPrivacidad').value,
        radioKm: Number(document.getElementById('gRadio').value) || 15,
        verificacion: document.getElementById('gVerif').value,
        estatus: document.getElementById('gEstatus').value,
      };
      const idx = items.findIndex((i) => i.id === hid);
      if (idx >= 0) items[idx] = rec;
      else { items.unshift(rec); document.getElementById('gIdHidden').value = rec.id; }
      showFeedback(`Ubicación GPS ${rec.codigo} guardada en vista previa.`);
      render();
    });

    tbody.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-act]');
      if (!btn) return;
      const x = items.find((i) => i.id === btn.dataset.id);
      if (!x) return;
      if (btn.dataset.act === 'edit') load(x);
      else if (btn.dataset.act === 'del' && confirm(`¿Eliminar ubicación #${x.id}?`)) { items = items.filter((i) => i.id !== x.id); reset(); render(); }
    });

    document.getElementById('btnGpsNew')?.addEventListener('click', reset);
    render();
  }

  /* --- C) HORARIOS POR UBICACIÓN --- */
  if (modulo === 'horarios') {
    const DIAS = { '1': '1 - Lunes', '2': '2 - Martes', '3': '3 - Miércoles', '4': '4 - Jueves', '5': '5 - Viernes', '6': '6 - Sábado', '7': '7 - Domingo' };

    const load = (x) => {
      document.getElementById('gIdHidden').value = x.id;
      document.getElementById('gIdDisplay').value = `#${x.id}`;
      document.getElementById('gUbicacion').value = x.ubicacionId;
      document.getElementById('gDia').value = x.diaNumero;
      document.getElementById('gCerrado').checked = Boolean(x.esCerrado);
      document.getElementById('g24h').checked = Boolean(x.es24Horas);
      document.getElementById('gAp1').value = x.apertura1 || '';
      document.getElementById('gCi1').value = x.cierre1 || '';
      document.getElementById('gAp2').value = x.apertura2 || '';
      document.getElementById('gCi2').value = x.cierre2 || '';
      document.getElementById('gObs').value = x.observacion || '';
    };

    const reset = () => {
      form.reset();
      const next = String(Math.max(816, ...items.map((i) => Number(i.id) || 0)) + 1).padStart(4, '0');
      document.getElementById('gIdHidden').value = '';
      document.getElementById('gIdDisplay').value = `#${next}`;
      showFeedback('Listo para registrar un nuevo horario de ubicación.');
    };

    function render() {
      const q = (search?.value || '').trim().toLowerCase();
      const list = items.filter((x) => {
        const okF =
          activeFilter === 'ALL' ||
          (activeFilter === 'PRINCIPAL' ? x.esSedePrincipal : activeFilter === '24H' ? x.es24Horas : x.esCerrado);
        const okQ = !q || `${x.id} ${x.sedeCorta} ${x.diaTexto} ${x.observacion}`.toLowerCase().includes(q);
        return okF && okQ;
      });
      tbody.innerHTML = list.map((x) => {
        const jornada = x.esCerrado
          ? '<span class="cg-gps-badge is-red">CERRADO</span>'
          : x.es24Horas
            ? '<span class="cg-gps-badge is-green">24 HORAS</span>'
            : `${esc(x.apertura1)} - ${esc(x.cierre1)}${x.apertura2 ? `<br>${esc(x.apertura2)} - ${esc(x.cierre2)}` : ''}`;
        return `
        <tr>
          <td><strong>${esc(x.id)}</strong><br><small>${esc(x.sedeCorta)}</small></td>
          <td><strong>${esc(x.diaTexto)}</strong></td>
          <td>${jornada}</td>
          <td><small>${esc(x.observacion)}</small></td>
          <td><div class="cg-gps-row-btns">
            <button type="button" class="cg-gps-rbtn" data-act="edit" data-id="${esc(x.id)}"><i class="fa fa-pencil-square-o"></i> Editar</button>
            <button type="button" class="cg-gps-rbtn" data-act="del" data-id="${esc(x.id)}"><i class="fa fa-trash-o"></i> Eliminar</button>
          </div></td>
        </tr>`;
      }).join('') || '<tr><td colspan="5">Sin horarios.</td></tr>';
      if (countText) countText.textContent = `Mostrando ${list.length} de ${items.length} horarios`;
    }

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const hid = document.getElementById('gIdHidden').value;
      const sel = document.getElementById('gUbicacion');
      const diaN = document.getElementById('gDia').value;
      const rec = {
        id: hid || document.getElementById('gIdDisplay').value.replace('#', ''),
        ubicacionId: sel.value,
        sedeLabel: sel.selectedOptions[0]?.textContent || '',
        sedeCorta: (sel.selectedOptions[0]?.textContent || '').replace(/^#\d+\s*•\s*/, ''),
        esSedePrincipal: sel.value === '0451',
        diaNumero: diaN,
        diaTexto: DIAS[diaN],
        esCerrado: document.getElementById('gCerrado').checked,
        es24Horas: document.getElementById('g24h').checked,
        apertura1: document.getElementById('gAp1').value,
        cierre1: document.getElementById('gCi1').value,
        apertura2: document.getElementById('gAp2').value,
        cierre2: document.getElementById('gCi2').value,
        observacion: document.getElementById('gObs').value.trim(),
      };
      const idx = items.findIndex((i) => i.id === hid);
      if (idx >= 0) items[idx] = rec;
      else { items.unshift(rec); document.getElementById('gIdHidden').value = rec.id; }
      showFeedback(`Horario #${rec.id} guardado en vista previa.`);
      render();
    });

    tbody.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-act]');
      if (!btn) return;
      const x = items.find((i) => i.id === btn.dataset.id);
      if (!x) return;
      if (btn.dataset.act === 'edit') load(x);
      else if (btn.dataset.act === 'del' && confirm(`¿Eliminar horario #${x.id}?`)) { items = items.filter((i) => i.id !== x.id); reset(); render(); }
    });

    document.getElementById('btnGpsNew')?.addEventListener('click', reset);
    render();
  }
});
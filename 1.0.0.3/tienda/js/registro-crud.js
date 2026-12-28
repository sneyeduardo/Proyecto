document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('rgcFormNatural');
  const alertBox = document.getElementById('rgcAlert');
  const panelNatural = document.getElementById('panelNatural');
  const panelProximo = document.getElementById('panelProximo');

  const fTipoDoc = document.getElementById('fTipoDoc');
  const fNumDoc = document.getElementById('fNumDoc');
  const docCheckMsg = document.getElementById('docCheckMsg');

  const fCategoria = document.getElementById('fCategoria');
  const fSub1 = document.getElementById('fSub1');
  const fSub2 = document.getElementById('fSub2');
  const fSub3 = document.getElementById('fSub3');
  const fModalidad = document.getElementById('fModalidad');
  const fPais = document.getElementById('fPais');
  const fEstado = document.getElementById('fEstado');
  const fMunicipio = document.getElementById('fMunicipio');
  const fZona = document.getElementById('fZona');

  const bannerInput = document.getElementById('bannerCrudInput');
  const bannerPreviewImg = document.getElementById('bannerCrudPreviewImg');
  const bannerDefaultContent = document.getElementById('bannerDefaultContent');
  const btnLimpiarBanner = document.getElementById('btnLimpiarBanner');
  const fFotoPerfil = document.getElementById('fFotoPerfil');
  const fBannerDir = document.getElementById('fBannerDir');

  const tbody = document.getElementById('rgcTableBody');
  const searchInput = document.getElementById('rgcSearch');
  const countText = document.getElementById('rgcCountText');

  let catalogos = { subespecialidades: [], estados: [], municipios: [] };
  let registros = [];
  let activeFilter = 'ALL';
  let mediaBase64 = { foto: null, bannerCrud: null, bannerDir: null };

  const esc = (s) =>
    String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const showAlert = (msg, type = 'success') => {
    if (!alertBox) return;
    alertBox.textContent = msg;
    alertBox.className = `cg-rgc-alert is-${type}`;
    alertBox.hidden = false;
    alertBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  // 1. Cambio de pestaña (Natural / Jurídica / Usuario App)
  document.querySelectorAll('[data-actor-tab]').forEach((tab) => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('[data-actor-tab]').forEach((t) => t.classList.remove('is-active'));
      tab.classList.add('is-active');
      const tipo = tab.dataset.actorTab;
      if (tipo === 'NATURAL') {
        panelNatural.hidden = false;
        panelProximo.hidden = true;
      } else {
        panelNatural.hidden = true;
        panelProximo.hidden = false;
        document.getElementById('soonTitle').textContent =
          tipo === 'JURIDICO'
            ? 'Registro de Persona Jurídica (clientes_juridicos)'
            : 'Registro Interno de Usuario App (usuarios)';
        document.getElementById('soonDesc').textContent =
          tipo === 'JURIDICO'
            ? 'Disponible en la siguiente fase con RIF (J) y sucursales.'
            : 'Alta interna de administradores y operadores disponible en la siguiente fase.';
      }
    });
  });

  // 2. Subida y vista previa en vivo del Banner del Cliente
  const readAsDataUrl = (file, cb) => {
    if (!file) return cb(null);
    if (file.size > 4 * 1024 * 1024) {
      showAlert('La imagen no debe superar los 4 MB.', 'error');
      return cb(null);
    }
    const reader = new FileReader();
    reader.onload = (ev) => cb(ev.target.result);
    reader.readAsDataURL(file);
  };

  bannerInput?.addEventListener('change', () => {
    const file = bannerInput.files?.[0];
    readAsDataUrl(file, (dataUrl) => {
      if (!dataUrl) return;
      mediaBase64.bannerCrud = dataUrl;
      bannerPreviewImg.src = dataUrl;
      bannerPreviewImg.hidden = false;
      bannerDefaultContent.hidden = true;
      btnLimpiarBanner.hidden = false;
    });
  });

  btnLimpiarBanner?.addEventListener('click', () => {
    mediaBase64.bannerCrud = null;
    if (bannerInput) bannerInput.value = '';
    bannerPreviewImg.src = '';
    bannerPreviewImg.hidden = true;
    bannerDefaultContent.hidden = false;
    btnLimpiarBanner.hidden = true;
  });

  fFotoPerfil?.addEventListener('change', () => {
    readAsDataUrl(fFotoPerfil.files?.[0], (d) => { mediaBase64.foto = d; });
  });

  fBannerDir?.addEventListener('change', () => {
    readAsDataUrl(fBannerDir.files?.[0], (d) => { mediaBase64.bannerDir = d; });
  });

  // 3. Validación de cédula en vivo contra Aiven
  fNumDoc?.addEventListener('input', () => {
    fNumDoc.value = fNumDoc.value.replace(/\D/g, '').slice(0, 12);
  });

  async function validarCedula() {
    const num = fNumDoc.value.trim();
    if (num.length < 6) {
      docCheckMsg.textContent = 'Mínimo 6 dígitos numéricos.';
      docCheckMsg.className = 'cg-rgc-hint is-err';
      return false;
    }
    try {
      const resp = await fetch('/api/auth/validar-registro', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tipo_actor: 'NATURAL',
          tipo_documento: fTipoDoc.value,
          numero_documento: num,
        }),
      });
      const data = await resp.json();
      if (data.registrado) {
        docCheckMsg.textContent = `La cédula ${fTipoDoc.value}-${num} ya está registrada.`;
        docCheckMsg.className = 'cg-rgc-hint is-err';
        return false;
      }
      if (data.ok) {
        docCheckMsg.textContent = `Cédula ${fTipoDoc.value}-${num} disponible para registro.`;
        docCheckMsg.className = 'cg-rgc-hint is-ok';
        return true;
      }
      docCheckMsg.textContent = data.message || 'No se pudo validar.';
      docCheckMsg.className = 'cg-rgc-hint is-err';
      return false;
    } catch {
      docCheckMsg.textContent = 'Error de conexión al validar cédula.';
      docCheckMsg.className = 'cg-rgc-hint is-err';
      return false;
    }
  }

  document.getElementById('btnValidarCedula')?.addEventListener('click', validarCedula);
  fNumDoc?.addEventListener('blur', () => {
    if (fNumDoc.value.trim().length >= 6) validarCedula();
  });

  // Ojito contraseña
  document.getElementById('btnTogglePass')?.addEventListener('click', () => {
    const inp = document.getElementById('fPassword');
    if (!inp) return;
    inp.type = inp.type === 'password' ? 'text' : 'password';
  });

  // 4. Catálogos reales desde Aiven
  const renderSubs = (catId) => {
    const list = catalogos.subespecialidades.filter((s) => Number(s.categoria_id) === Number(catId));
    const opts = list.map((s) => `<option value="${s.subespecialidad_id}">${esc(s.descripcion)}</option>`).join('');
    fSub1.innerHTML = opts || '<option value="">Sin subespecialidades</option>';
    fSub2.innerHTML = `<option value="">Opcional...</option>${opts}`;
    fSub3.innerHTML = `<option value="">Opcional...</option>${opts}`;
  };

  const renderMunicipios = (estId) => {
    const list = catalogos.municipios.filter((m) => Number(m.estado_id) === Number(estId));
    fMunicipio.innerHTML = list.length
      ? list.map((m) => `<option value="${m.municipio_id}">${esc(m.descripcion)}</option>`).join('')
      : '<option value="">Sin municipios</option>';
  };

  const renderEstados = (paisId) => {
    const list = catalogos.estados.filter((e) => Number(e.pais_id) === Number(paisId));
    fEstado.innerHTML = list.length
      ? list.map((e) => `<option value="${e.estado_id}">${esc(e.descripcion)}</option>`).join('')
      : '<option value="">Sin estados</option>';
    if (list.length) renderMunicipios(list[0].estado_id);
    else fMunicipio.innerHTML = '<option value="">Sin municipios</option>';
  };

  async function cargarCatalogos() {
    try {
      const res = await fetch('/api/onboarding/catalogos');
      const data = await res.json();
      if (!data.ok) throw new Error(data.error);
      catalogos = data;

      if (data.tiposDoc?.length) {
        fTipoDoc.innerHTML = data.tiposDoc.map((t) => `<option value="${t.codigo}">${t.codigo}</option>`).join('');
      }
      fCategoria.innerHTML = data.categorias.map((c) => `<option value="${c.categoria_id}">${esc(c.descripcion)}</option>`).join('');
      renderSubs(fCategoria.value);

      fModalidad.innerHTML = data.modalidades.map((m) => `<option value="${m.modalidad_id}">${esc(m.descripcion)}</option>`).join('');
      fPais.innerHTML = data.paises.map((p) => `<option value="${p.pais_id}">${esc(p.nombre_pais)}</option>`).join('');
      renderEstados(fPais.value);

      fZona.innerHTML =
        '<option value="">Opcional...</option>' +
        (data.zonasCobertura || []).map((z) => `<option value="${z.zona_cobertura_id}">${esc(z.descripcion)}</option>`).join('');
    } catch (err) {
      console.error(err);
      showAlert('No se pudieron cargar los catálogos desde Aiven. Verifica tu conexión en .env.', 'error');
    }
  }

  fCategoria?.addEventListener('change', () => renderSubs(fCategoria.value));
  fPais?.addEventListener('change', () => renderEstados(fPais.value));
  fEstado?.addEventListener('change', () => renderMunicipios(fEstado.value));

  // 5. Listado de Personas Naturales desde Aiven
  function renderTabla() {
    const q = (searchInput?.value || '').trim().toLowerCase();
    const list = registros.filter((r) => {
      const okF = activeFilter === 'ALL' || r.tipo_perfil === activeFilter;
      const okQ =
        !q ||
        `${r.actor_id} ${r.tipo_documento}-${r.numero_documento} ${r.nombres} ${r.apellidos} ${r.correo_e} ${r.categoria_nombre || ''}`
          .toLowerCase()
          .includes(q);
      return okF && okQ;
    });

    tbody.innerHTML = list.length
      ? list
          .map(
            (r) => `
          <tr>
            <td><strong>#${esc(r.actor_id)}</strong><br><small>${esc(r.tipo_documento)}-${esc(r.numero_documento)}</small></td>
            <td><strong>${esc(r.nombres)} ${esc(r.apellidos)}</strong><br><small>${esc(r.tipo_perfil)} · ${esc(r.correo_e)}</small></td>
            <td><strong>${esc(r.categoria_nombre || 'Sin categoría')}</strong><br><small>${esc(r.estado_nombre || '')}${r.municipio_nombre ? ' / ' + esc(r.municipio_nombre) : ''}</small></td>
            <td>
              <span class="cg-rgc-badge ${r.estatus === 'ACTIVO' ? 'is-green' : 'is-gray'}">${esc(r.estatus)}</span>
              ${r.tiene_banner ? '<br><span class="cg-rgc-badge is-blue" style="margin-top:4px;">Banner propio</span>' : ''}
            </td>
            <td>
              <button type="button" class="cg-rgc-rbtn" disabled title="Edición disponible en Mi Perfil"><i class="fa fa-pencil-square-o"></i> Editar</button>
              <button type="button" class="cg-rgc-rbtn" disabled title="Deshabilitado por política ISO 27000"><i class="fa fa-trash-o"></i> Eliminar</button>
            </td>
          </tr>`
          )
          .join('')
      : '<tr><td colspan="5" style="text-align:center;color:#64748b;padding:18px;">Aún no hay personas naturales registradas.</td></tr>';

    if (countText) countText.textContent = `Mostrando ${list.length} de ${registros.length} registros`;
  }

  async function cargarListado() {
    try {
      const res = await fetch('/api/onboarding/naturales');
      const data = await res.json();
      if (data.ok) {
        registros = data.registros || [];
        renderTabla();
      }
    } catch (err) {
      console.error(err);
    }
  }

  document.querySelectorAll('[data-rgc-filter]').forEach((b) => {
    b.addEventListener('click', () => {
      document.querySelectorAll('[data-rgc-filter]').forEach((x) => x.classList.remove('is-active'));
      b.classList.add('is-active');
      activeFilter = b.dataset.rgcFilter;
      renderTabla();
    });
  });

  searchInput?.addEventListener('input', renderTabla);

  // 6. Acciones superiores y envío a Aiven
  document.getElementById('btnRegNuevo')?.addEventListener('click', () => {
    form.reset();
    btnLimpiarBanner?.click();
    mediaBase64 = { foto: null, bannerCrud: null, bannerDir: null };
    docCheckMsg.textContent = '';
    showAlert('Formulario limpio listo para un nuevo registro.', 'info');
  });

  document.getElementById('btnRegGuardarTop')?.addEventListener('click', () => form.requestSubmit());

  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const submitBtn = document.getElementById('btnSubmitNatural');

    const tags = [
      document.getElementById('fTag1')?.value.trim(),
      document.getElementById('fTag2')?.value.trim(),
      document.getElementById('fTag3')?.value.trim(),
    ].filter(Boolean);

    const payload = {
      tipo_documento: fTipoDoc.value,
      numero_documento: fNumDoc.value.trim(),
      tipo_perfil: document.getElementById('fTipoPerfil').value,
      nombres: document.getElementById('fNombres').value.trim(),
      apellidos: document.getElementById('fApellidos').value.trim(),
      fecha_nacimiento: document.getElementById('fFechaNac').value || null,
      correo_e: document.getElementById('fCorreo').value.trim(),
      password: document.getElementById('fPassword').value,
      telefono_movil: document.getElementById('fTelMovil').value.trim(),
      telefono_fijo: document.getElementById('fTelFijo').value.trim(),
      biografia: document.getElementById('fBiografia').value.trim(),
      categoria_id: fCategoria.value,
      subespecialidad1_id: fSub1.value || null,
      subespecialidad2_id: fSub2.value || null,
      subespecialidad3_id: fSub3.value || null,
      profesion_oficio: document.getElementById('fProfesion').value.trim(),
      experiencia_a: document.getElementById('fExp').value,
      id_colegio: document.getElementById('fColegio').value.trim(),
      vinculacion: document.getElementById('fVinculacion').value,
      modalidad_id: fModalidad.value,
      disponibilidad: document.getElementById('fDisp').checked,
      empresa_job: document.getElementById('fEmpresa').value.trim(),
      cargo_job: document.getElementById('fCargo').value.trim(),
      pais_id: fPais.value,
      estado_id: fEstado.value,
      municipio_id: fMunicipio.value,
      zona_cobertura_id: fZona.value || null,
      direccion_oficina: document.getElementById('fDireccion').value.trim(),
      contacto_preferencia: document.getElementById('fPrefContacto').value,
      id_ig: document.getElementById('fIg').value.trim(),
      id_tiktok: document.getElementById('fTiktok').value.trim(),
      id_youtube: document.getElementById('fYoutube').value.trim(),
      id_linkedin: document.getElementById('fLinkedin').value.trim(),
      tags_seo: tags,
      portafolio_pry1: document.getElementById('fPry1').value.trim(),
      portafolio_pry2: document.getElementById('fPry2').value.trim(),
      portafolio_pry3: document.getElementById('fPry3').value.trim(),
      termino_privacidad: document.getElementById('fTerminos').checked,
      foto_perfil_base64: mediaBase64.foto,
      banner_crud_base64: mediaBase64.bannerCrud,
      banner_directorio_base64: mediaBase64.bannerDir,
    };

    try {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Guardando en base de datos...';

      const res = await fetch('/api/onboarding/natural', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (!res.ok || !data.ok) {
        showAlert(data.error || 'No se pudo completar el registro.', 'error');
        return;
      }

      showAlert(data.mensaje, 'success');
      form.reset();
      btnLimpiarBanner?.click();
      mediaBase64 = { foto: null, bannerCrud: null, bannerDir: null };
      docCheckMsg.textContent = '';
      await cargarListado();
    } catch (err) {
      console.error(err);
      showAlert('Error de conexión con el servidor.', 'error');
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Guardar y Registrar Persona Natural';
    }
  });

  cargarCatalogos();
  cargarListado();
});
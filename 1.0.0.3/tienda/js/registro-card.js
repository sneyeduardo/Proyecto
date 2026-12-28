document.addEventListener('DOMContentLoaded', () => {
  const tabs = document.querySelectorAll('#cg-reg-role-tabs .cg-role-tab');
  const viewNatural = document.getElementById('view-reg-natural');
  const viewSoon = document.getElementById('view-reg-soon');
  const soonTitle = document.getElementById('reg-soon-title');
  const soonDesc = document.getElementById('reg-soon-desc');
  const feedback = document.getElementById('cg-reg-feedback');

  const docTypeInput = document.getElementById('reg-doc-type');
  const docTypeLabel = document.getElementById('reg-doc-type-label');
  const docTrigger = document.getElementById('reg-doc-trigger');
  const docMenu = document.getElementById('reg-doc-menu');
  const docNumber = document.getElementById('reg-doc-number');
  const docStatus = document.getElementById('reg-doc-status');

  const selCat = document.getElementById('reg-categoria');
  const selSub1 = document.getElementById('reg-sub1');
  const selSub2 = document.getElementById('reg-sub2');
  const selSub3 = document.getElementById('reg-sub3');
  const selMod = document.getElementById('reg-modalidad');
  const selPais = document.getElementById('reg-pais');
  const selEstado = document.getElementById('reg-estado');
  const selMunicipio = document.getElementById('reg-municipio');
  const selZona = document.getElementById('reg-zona');

  const bannerInput = document.getElementById('reg-banner-crud');
  const bannerImg = document.getElementById('reg-banner-img');
  const bannerDefault = document.getElementById('reg-banner-default');
  const btnClearBanner = document.getElementById('btn-clear-banner');
  const fotoInput = document.getElementById('reg-foto');
  const bannerDirInput = document.getElementById('reg-banner-dir');

  const form = document.getElementById('form-register-natural');
  const submitBtn = document.getElementById('btn-reg-submit');

  let catalogos = { subespecialidades: [], estados: [], municipios: [] };
  let media = { foto: null, bannerCrud: null, bannerDir: null };

  const esc = (s) =>
    String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const showFeedback = (msg, isError = false) => {
    feedback.textContent = msg;
    feedback.classList.toggle('is-error', isError);
    feedback.classList.toggle('is-success', !isError);
    feedback.hidden = false;
    feedback.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  // 1. Tabs de tipo de cuenta
  tabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      tabs.forEach((t) => {
        t.classList.remove('active');
        t.setAttribute('aria-selected', 'false');
      });
      tab.classList.add('active');
      tab.setAttribute('aria-selected', 'true');
      feedback.hidden = true;

      const tipo = tab.dataset.authType;
      if (tipo === 'NATURAL') {
        viewNatural.hidden = false;
        viewSoon.hidden = true;
      } else {
        viewNatural.hidden = true;
        viewSoon.hidden = false;
        soonTitle.textContent =
          tipo === 'JURIDICO'
            ? 'Registro de Persona Jurídica (RIF - J)'
            : 'Registro de Usuario App (Personal Interno)';
        soonDesc.textContent =
          tipo === 'JURIDICO'
            ? 'El registro de empresas y sucursales estará habilitado en la próxima fase.'
            : 'El alta de usuarios internos se habilitará en la próxima fase.';
      }
    });
  });

  // 2. Selector de prefijo V / E
  docTrigger?.addEventListener('click', () => {
    const open = docMenu.hidden;
    docMenu.hidden = !open;
    docTrigger.setAttribute('aria-expanded', String(open));
  });

  docMenu?.addEventListener('click', (e) => {
    const li = e.target.closest('li[data-value]');
    if (!li) return;
    docMenu.querySelectorAll('li').forEach((x) => x.classList.remove('is-selected'));
    li.classList.add('is-selected');
    docTypeInput.value = li.dataset.value;
    docTypeLabel.textContent = li.dataset.value;
    docMenu.hidden = true;
    docTrigger.setAttribute('aria-expanded', 'false');
  });

  document.addEventListener('click', (e) => {
    if (!e.target.closest('#cg-reg-doc-dropdown')) {
      docMenu.hidden = true;
      docTrigger.setAttribute('aria-expanded', 'false');
    }
  });

  docNumber?.addEventListener('input', () => {
    docNumber.value = docNumber.value.replace(/\D/g, '').slice(0, 12);
  });

  // Ojito de contraseña
  document.getElementById('btn-toggle-reg-pass')?.addEventListener('click', () => {
    const pass = document.getElementById('reg-password');
    if (!pass) return;
    const isPass = pass.type === 'password';
    pass.type = isPass ? 'text' : 'password';
    const icon = document.querySelector('#btn-toggle-reg-pass i');
    if (icon) {
      icon.classList.toggle('fa-eye', !isPass);
      icon.classList.toggle('fa-eye-slash', isPass);
    }
  });

  // 3. Banner del cliente y archivos en Base64
  const readFileBase64 = (file, cb) => {
    if (!file) return cb(null);
    if (file.size > 4 * 1024 * 1024) {
      showFeedback('La imagen no debe superar los 4 MB.', true);
      return cb(null);
    }
    const reader = new FileReader();
    reader.onload = (ev) => cb(ev.target.result);
    reader.readAsDataURL(file);
  };

  bannerInput?.addEventListener('change', () => {
    readFileBase64(bannerInput.files?.[0], (dataUrl) => {
      if (!dataUrl) return;
      media.bannerCrud = dataUrl;
      bannerImg.src = dataUrl;
      bannerImg.hidden = false;
      bannerDefault.hidden = true;
      btnClearBanner.hidden = false;
    });
  });

  btnClearBanner?.addEventListener('click', () => {
    media.bannerCrud = null;
    bannerInput.value = '';
    bannerImg.src = '';
    bannerImg.hidden = true;
    bannerDefault.hidden = false;
    btnClearBanner.hidden = true;
  });

  fotoInput?.addEventListener('change', () => {
    readFileBase64(fotoInput.files?.[0], (d) => { media.foto = d; });
  });

  bannerDirInput?.addEventListener('change', () => {
    readFileBase64(bannerDirInput.files?.[0], (d) => { media.bannerDir = d; });
  });

  // 4. Validación en vivo de cédula contra Aiven
  async function validarCedula() {
    const num = docNumber.value.trim();
    if (num.length < 6) {
      docStatus.textContent = 'Ingresa mínimo 6 dígitos.';
      docStatus.className = 'cg-reg-doc-hint is-err';
      return false;
    }
    try {
      const resp = await fetch('/api/auth/validar-registro', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tipo_actor: 'NATURAL',
          tipo_documento: docTypeInput.value,
          numero_documento: num,
        }),
      });
      const data = await resp.json();
      if (data.registrado) {
        docStatus.textContent = `La cédula ${docTypeInput.value}-${num} ya está registrada en ConstruGuía.`;
        docStatus.className = 'cg-reg-doc-hint is-err';
        return false;
      }
      if (data.ok) {
        docStatus.textContent = `Cédula ${docTypeInput.value}-${num} disponible para registro.`;
        docStatus.className = 'cg-reg-doc-hint is-ok';
        return true;
      }
      docStatus.textContent = data.message || 'No se pudo validar.';
      docStatus.className = 'cg-reg-doc-hint is-err';
      return false;
    } catch {
      docStatus.textContent = 'Error de conexión al validar cédula.';
      docStatus.className = 'cg-reg-doc-hint is-err';
      return false;
    }
  }

  document.getElementById('btn-check-doc')?.addEventListener('click', validarCedula);
  docNumber?.addEventListener('blur', () => {
    if (docNumber.value.trim().length >= 6) validarCedula();
  });

  // 5. Carga de los 7 catálogos reales desde Aiven
  const renderSubs = (catId) => {
    const list = catalogos.subespecialidades.filter((s) => Number(s.categoria_id) === Number(catId));
    const opts = list.map((s) => `<option value="${s.subespecialidad_id}">${esc(s.descripcion)}</option>`).join('');
    selSub1.innerHTML = opts || '<option value="">Sin subespecialidades</option>';
    selSub2.innerHTML = `<option value="">Opcional...</option>${opts}`;
    selSub3.innerHTML = `<option value="">Opcional...</option>${opts}`;
  };

  const renderMunicipios = (estId) => {
    const list = catalogos.municipios.filter((m) => Number(m.estado_id) === Number(estId));
    selMunicipio.innerHTML = list.length
      ? list.map((m) => `<option value="${m.municipio_id}">${esc(m.descripcion)}</option>`).join('')
      : '<option value="">Sin municipios</option>';
  };

  const renderEstados = (paisId) => {
    const list = catalogos.estados.filter((e) => Number(e.pais_id) === Number(paisId));
    selEstado.innerHTML = list.length
      ? list.map((e) => `<option value="${e.estado_id}">${esc(e.descripcion)}</option>`).join('')
      : '<option value="">Sin estados</option>';
    if (list.length) renderMunicipios(list[0].estado_id);
    else selMunicipio.innerHTML = '<option value="">Sin municipios</option>';
  };

  async function cargarCatalogos() {
    try {
      const res = await fetch('/api/onboarding/catalogos');
      const data = await res.json();
      if (!data.ok) throw new Error(data.error);
      catalogos = data;

      selCat.innerHTML = data.categorias.map((c) => `<option value="${c.categoria_id}">${esc(c.descripcion)}</option>`).join('');
      renderSubs(selCat.value);

      selMod.innerHTML = data.modalidades.map((m) => `<option value="${m.modalidad_id}">${esc(m.descripcion)}</option>`).join('');
      selPais.innerHTML = data.paises.map((p) => `<option value="${p.pais_id}">${esc(p.nombre_pais)}</option>`).join('');
      renderEstados(selPais.value);

      selZona.innerHTML =
        '<option value="">Opcional...</option>' +
        (data.zonasCobertura || []).map((z) => `<option value="${z.zona_cobertura_id}">${esc(z.descripcion)}</option>`).join('');
    } catch (err) {
      console.error(err);
      showFeedback('No se pudieron cargar los catálogos desde Aiven. Verifica tu .env.', true);
    }
  }

  selCat?.addEventListener('change', () => renderSubs(selCat.value));
  selPais?.addEventListener('change', () => renderEstados(selPais.value));
  selEstado?.addEventListener('change', () => renderMunicipios(selEstado.value));

  // 6. Envío transaccional a Aiven (actores_comerciales -> clientes_naturales -> usuarios)
  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    feedback.hidden = true;

    const tags = [
      document.getElementById('reg-tag1')?.value.trim(),
      document.getElementById('reg-tag2')?.value.trim(),
      document.getElementById('reg-tag3')?.value.trim(),
    ].filter(Boolean);

    const payload = {
      tipo_documento: docTypeInput.value,
      numero_documento: docNumber.value.trim(),
      tipo_perfil: document.getElementById('reg-tipo-perfil').value,
      nombres: document.getElementById('reg-nombres').value.trim(),
      apellidos: document.getElementById('reg-apellidos').value.trim(),
      fecha_nacimiento: document.getElementById('reg-fecha-nac').value || null,
      correo_e: document.getElementById('reg-correo').value.trim(),
      password: document.getElementById('reg-password').value,
      telefono_movil: document.getElementById('reg-tel-movil').value.trim(),
      telefono_fijo: document.getElementById('reg-tel-fijo').value.trim(),
      biografia: document.getElementById('reg-biografia').value.trim(),
      categoria_id: selCat.value,
      subespecialidad1_id: selSub1.value || null,
      subespecialidad2_id: selSub2.value || null,
      subespecialidad3_id: selSub3.value || null,
      profesion_oficio: document.getElementById('reg-profesion').value.trim(),
      experiencia_a: document.getElementById('reg-exp').value,
      id_colegio: document.getElementById('reg-colegio').value.trim(),
      vinculacion: document.getElementById('reg-vinculacion').value,
      modalidad_id: selMod.value,
      disponibilidad: document.getElementById('reg-disponibilidad').value === '1',
      empresa_job: document.getElementById('reg-empresa').value.trim(),
      cargo_job: document.getElementById('reg-cargo').value.trim(),
      pais_id: selPais.value,
      estado_id: selEstado.value,
      municipio_id: selMunicipio.value,
      zona_cobertura_id: selZona.value || null,
      direccion_oficina: document.getElementById('reg-direccion').value.trim(),
      contacto_preferencia: document.getElementById('reg-pref-contacto').value,
      id_ig: document.getElementById('reg-ig').value.trim(),
      id_tiktok: document.getElementById('reg-tiktok').value.trim(),
      id_youtube: document.getElementById('reg-youtube').value.trim(),
      id_linkedin: document.getElementById('reg-linkedin').value.trim(),
      tags_seo: tags,
      portafolio_pry1: document.getElementById('reg-pry1').value.trim(),
      portafolio_pry2: document.getElementById('reg-pry2').value.trim(),
      portafolio_pry3: document.getElementById('reg-pry3').value.trim(),
      termino_privacidad: document.getElementById('reg-terminos').checked,
      foto_perfil_base64: media.foto,
      banner_crud_base64: media.bannerCrud,
      banner_directorio_base64: media.bannerDir,
    };

    try {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Registrando cuenta...';

      const res = await fetch('/api/onboarding/natural', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (!res.ok || !data.ok) {
        showFeedback(data.error || 'No se pudo completar el registro.', true);
        return;
      }

      showFeedback(`${data.mensaje} Redirigiendo al inicio de sesión...`, false);
      setTimeout(() => {
        window.location.href = '/login';
      }, 1800);
    } catch (err) {
      console.error(err);
      showFeedback('Error de conexión con el servidor.', true);
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Registrarme como Persona Natural';
    }
  });

  cargarCatalogos();
});
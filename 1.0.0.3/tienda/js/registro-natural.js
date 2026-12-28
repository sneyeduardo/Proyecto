document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('cg-registro-natural-form');
    const alertBox = document.getElementById('cg-reg-alert');

    const selTipoDoc = document.getElementById('tipo-doc');
    const selCat = document.getElementById('cat-principal');
    const selSub1 = document.getElementById('subesp-1');
    const selSub2 = document.getElementById('subesp-2');
    const selMod = document.getElementById('modalidad');
    const selPais = document.getElementById('pais');
    const selEstado = document.getElementById('estado');
    const selMunicipio = document.getElementById('ciudad-municipio');

    let catalogos = {
        subespecialidades: [],
        estados: [],
        municipios: [],
    };

    const showAlert = (msg, type = 'success') => {
        if (!alertBox) return;
        alertBox.textContent = msg;
        alertBox.className = `cg-reg-alert is-${type}`;
        alertBox.hidden = false;
        alertBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    };

    // 1. Cargar catálogos reales desde Aiven
    const renderSubespecialidades = (categoriaId) => {
        const filtradas = catalogos.subespecialidades.filter(
            (s) => Number(s.categoria_id) === Number(categoriaId)
        );
        const optionsHtml = filtradas
            .map((s) => `<option value="${s.subespecialidad_id}">${s.descripcion}</option>`)
            .join('');

        if (selSub1) {
            selSub1.innerHTML = filtradas.length
                ? optionsHtml
                : '<option value="">Sin subespecialidades</option>';
        }
        if (selSub2) {
            selSub2.innerHTML = `<option value="">Opcional...</option>${optionsHtml}`;
        }
    };

    const renderEstados = (paisId) => {
        const filtrados = catalogos.estados.filter((e) => Number(e.pais_id) === Number(paisId));
        if (selEstado) {
            selEstado.innerHTML = filtrados.length
                ? filtrados.map((e) => `<option value="${e.estado_id}">${e.descripcion}</option>`).join('')
                : '<option value="">Sin estados cargados</option>';
        }
        if (filtrados.length) renderMunicipios(filtrados[0].estado_id);
        else if (selMunicipio) selMunicipio.innerHTML = '<option value="">Sin municipios</option>';
    };

    const renderMunicipios = (estadoId) => {
        const filtrados = catalogos.municipios.filter((m) => Number(m.estado_id) === Number(estadoId));
        if (selMunicipio) {
            selMunicipio.innerHTML = filtrados.length
                ? filtrados.map((m) => `<option value="${m.municipio_id}">${m.descripcion}</option>`).join('')
                : '<option value="">Sin municipios cargados</option>';
        }
    };

    async function cargarCatalogos() {
        try {
            const res = await fetch('/api/onboarding/catalogos');
            const data = await res.json();
            if (!data.ok) throw new Error(data.error || 'Error cargando catálogos');

            catalogos = data;

            if (selTipoDoc && data.tiposDoc.length) {
                selTipoDoc.innerHTML = data.tiposDoc
                    .map((t) => `<option value="${t.codigo}">${t.codigo} - ${t.nombre}</option>`)
                    .join('');
                selTipoDoc.value = 'V';
            }

            if (selCat && data.categorias.length) {
                selCat.innerHTML = data.categorias
                    .map((c) => `<option value="${c.categoria_id}">${c.descripcion}</option>`)
                    .join('');
                renderSubespecialidades(selCat.value);
            }

            if (selMod && data.modalidades.length) {
                selMod.innerHTML = data.modalidades
                    .map((m) => `<option value="${m.modalidad_id}">${m.descripcion}</option>`)
                    .join('');
            }

            if (selPais && data.paises.length) {
                selPais.innerHTML = data.paises
                    .map((p) => `<option value="${p.pais_id}">${p.nombre_pais}</option>`)
                    .join('');
                renderEstados(selPais.value);
            }
            // Precargar documento validado si viene desde /registro
            const params = new URLSearchParams(window.location.search);
            const paramTipo = (params.get('tipo_doc') || '').toUpperCase();
            const paramDoc = (params.get('doc') || '').replace(/\D/g, '');

            if (selTipoDoc && ['V', 'E'].includes(paramTipo)) {
                selTipoDoc.value = paramTipo;
            }
            if (numDocInput && paramDoc) {
                numDocInput.value = paramDoc;
                numDocInput.readOnly = true;
                numDocInput.style.backgroundColor = '#f1f5f9';
            }
        } catch (err) {
            console.error(err);
            showAlert('No se pudieron cargar los catálogos desde la base de datos.', 'error');
        }
    }

    selCat?.addEventListener('change', () => renderSubespecialidades(selCat.value));
    selPais?.addEventListener('change', () => renderEstados(selPais.value));
    selEstado?.addEventListener('change', () => renderMunicipios(selEstado.value));

    // Solo números en documento cuando no es Pasaporte (P)
    const numDocInput = document.getElementById('num-doc');
    numDocInput?.addEventListener('input', () => {
        if (selTipoDoc?.value !== 'P') {
            numDocInput.value = numDocInput.value.replace(/\D/g, '');
        }
    });

    // 2. Ojito de contraseña
    const passInput = document.getElementById('password-natural');
    const togglePassBtn = document.getElementById('toggle-pass-btn');
    togglePassBtn?.addEventListener('click', () => {
        if (!passInput) return;
        const isPass = passInput.type === 'password';
        passInput.type = isPass ? 'text' : 'password';
        const icon = togglePassBtn.querySelector('i');
        if (icon) {
            icon.classList.toggle('fa-eye', !isPass);
            icon.classList.toggle('fa-eye-slash', isPass);
        }
    });

    // 3. Controles segmentados
    document.querySelectorAll('.cg-segmented').forEach((group) => {
        const hiddenInput = document.getElementById(group.dataset.segmented);
        group.addEventListener('click', (e) => {
            const btn = e.target.closest('.cg-seg-btn');
            if (!btn) return;
            group.querySelectorAll('.cg-seg-btn').forEach((b) => b.classList.remove('active'));
            btn.classList.add('active');
            if (hiddenInput) hiddenInput.value = btn.dataset.value || '';
        });
    });

    // 4. Switch de disponibilidad
    const dispCheck = document.getElementById('disponibilidad');
    const dispLabel = document.getElementById('disponibilidad-label');
    dispCheck?.addEventListener('change', () => {
        if (dispLabel) dispLabel.textContent = dispCheck.checked ? 'Disponible' : 'Ocupado';
    });

    // 5. Vista previa de imágenes (local por ahora; subida al servidor en siguiente fase)
    const bindImagePreview = (inputEl, previewEl, placeholderEl) => {
        inputEl?.addEventListener('change', () => {
            const file = inputEl.files?.[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = (ev) => {
                previewEl.src = ev.target.result;
                previewEl.hidden = false;
                if (placeholderEl) placeholderEl.hidden = true;
            };
            reader.readAsDataURL(file);
        });
    };

    bindImagePreview(
        document.getElementById('foto-perfil-input'),
        document.getElementById('foto-perfil-preview'),
        document.getElementById('foto-perfil-placeholder')
    );

    document.querySelectorAll('.cg-mini-upload').forEach((box) => {
        bindImagePreview(
            box.querySelector('input[type="file"]'),
            box.querySelector('.cg-mini-preview'),
            box.querySelector('.cg-mini-placeholder')
        );
    });

    // 6. Tags SEO interactivos
    const tagsBox = document.getElementById('cg-tags-box');
    const tagInput = document.getElementById('tag-input');

    tagsBox?.addEventListener('click', (e) => {
        if (e.target.tagName === 'BUTTON') e.target.closest('.cg-seo-tag')?.remove();
    });

    tagInput?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ',') {
            e.preventDefault();
            let val = tagInput.value.trim().replace(/\s+/g, '');
            if (!val) return;
            if (!val.startsWith('#')) val = `#${val}`;
            if (tagsBox.querySelectorAll('.cg-seo-tag').length >= 3) {
                showAlert('Puedes agregar un máximo de 3 tags SEO.', 'info');
                return;
            }
            const span = document.createElement('span');
            span.className = 'cg-seo-tag';
            span.innerHTML = `${val} <button type="button" aria-label="Quitar">&times;</button>`;
            tagsBox.insertBefore(span, tagInput);
            tagInput.value = '';
        }
    });

    // 7. Redes sociales
    const socialData = { instagram: '', tiktok: '', youtube: '', linkedin: '' };
    const socialWrap = document.getElementById('cg-social-input-wrap');
    const socialUrl = document.getElementById('cg-social-url');
    let activeSocial = null;

    document.querySelectorAll('.cg-social-chip').forEach((chip) => {
        chip.addEventListener('click', () => {
            const key = chip.dataset.social;
            document.querySelectorAll('.cg-social-chip').forEach((c) => c.classList.remove('active'));
            chip.classList.add('active');
            activeSocial = key;
            if (socialWrap && socialUrl) {
                socialWrap.hidden = false;
                socialUrl.placeholder = `Usuario o enlace de ${chip.textContent.trim()}`;
                socialUrl.value = socialData[key] || '';
                socialUrl.focus();
            }
        });
    });

    socialUrl?.addEventListener('input', () => {
        if (activeSocial) socialData[activeSocial] = socialUrl.value.trim();
    });

    // 8. Botones de la barra azul marino
    const resetPreviews = () => {
        document.querySelectorAll('.cg-upload-preview, .cg-mini-preview').forEach((img) => {
            img.src = '';
            img.hidden = true;
        });
        document.querySelectorAll('.cg-upload-placeholder, .cg-mini-placeholder').forEach((ph) => {
            ph.hidden = false;
        });
    };

    document.getElementById('btn-nuevo')?.addEventListener('click', () => {
        form?.reset();
        resetPreviews();
        cargarCatalogos();
        if (dispLabel) dispLabel.textContent = 'Disponible';
        showAlert('Formulario limpio listo para un nuevo registro.', 'info');
    });

    document.getElementById('btn-guardar')?.addEventListener('click', () => {
        form?.requestSubmit();
    });

    // 9. Envío real al backend (POST /api/onboarding/natural)
    form?.addEventListener('submit', async (e) => {
        e.preventDefault();

        const submitBtn = form.querySelector('.cg-reg-submit');
        const tags = Array.from(document.querySelectorAll('.cg-seo-tag')).map((el) =>
            el.childNodes[0].textContent.trim()
        );

        const payload = {
            tipo_documento: selTipoDoc?.value,
            numero_documento: document.getElementById('num-doc')?.value.trim(),
            tipo_perfil: document.getElementById('tipo-perfil')?.value,
            nombres: document.getElementById('nombres')?.value.trim(),
            apellidos: document.getElementById('apellidos')?.value.trim(),
            fecha_nacimiento: document.getElementById('fecha-nac')?.value || null,
            correo_e: document.getElementById('correo-perfil')?.value.trim(),
            password: passInput?.value || '',
            telefono_movil: document.getElementById('tel-movil')?.value.trim(),
            telefono_fijo: document.getElementById('tel-fijo')?.value.trim(),
            biografia: document.getElementById('biografia')?.value.trim(),
            categoria_id: selCat?.value,
            subespecialidad1_id: selSub1?.value,
            subespecialidad2_id: selSub2?.value || null,
            profesion_oficio: document.getElementById('profesion-principal')?.selectedOptions[0]?.textContent || '',
            experiencia_a: document.getElementById('anios-exp')?.value,
            id_colegio: document.getElementById('num-civ')?.value.trim(),
            vinculacion: document.getElementById('estado-vinculacion')?.value,
            empresa_job: document.getElementById('empresa-labora')?.value.trim(),
            cargo_job: document.getElementById('cargo-rol')?.value.trim(),
            modalidad_id: selMod?.value,
            disponibilidad: Boolean(dispCheck?.checked),
            tags_seo: tags,
            pais_id: selPais?.value,
            estado_id: selEstado?.value,
            municipio_id: selMunicipio?.value,
            direccion_oficina: document.getElementById('direccion')?.value.trim(),
            contacto_preferencia: document.getElementById('pref-contacto')?.value,
            id_ig: socialData.instagram,
            id_tiktok: socialData.tiktok,
            id_youtube: socialData.youtube,
            id_linkedin: socialData.linkedin,
            portafolio_pry1: document.getElementById('proy-1-titulo')?.value.trim(),
            portafolio_pry2: document.getElementById('proy-2-titulo')?.value.trim(),
            termino_privacidad: Boolean(document.getElementById('acepta-terminos')?.checked),
        };

        try {
            if (submitBtn) {
                submitBtn.disabled = true;
                submitBtn.textContent = 'Registrando...';
            }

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
            setTimeout(() => {
                window.location.href = data.redirect || '/login';
            }, 1500);
        } catch (err) {
            console.error(err);
            showAlert('Error de conexión con el servidor.', 'error');
        } finally {
            if (submitBtn) {
                submitBtn.disabled = false;
                submitBtn.textContent = 'Registrar y Publicar Perfil';
            }
        }
    });

    cargarCatalogos();
});
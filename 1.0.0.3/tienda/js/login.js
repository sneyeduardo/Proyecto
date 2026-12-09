document.addEventListener('DOMContentLoaded', () => {
    const ALL_DOC_PREFIXES = [
        { value: 'V', text: 'V' },
        { value: 'E', text: 'E' },
        { value: 'P', text: 'P' },
        { value: 'J', text: 'J' },
        { value: 'C', text: 'C' },
        { value: 'G', text: 'G' },
        { value: 'R', text: 'R' }
    ];

    // Configuración fiel a los ENUM de la base de datos (Épica 1)
    const AUTH_CONFIG = {
        NATURAL: {
            label: 'Documento de Identidad (Persona Natural)',
            placeholder: 'Ej. 28456789',
            singleField: false,
            options: ALL_DOC_PREFIXES,
            defaultPrefix: 'V',
            showRegister: true,
            registerHref: '/Registro_Natural',
            registerLabel: 'Regístrate como Persona Natural'
        },
        JURIDICO: {
            label: 'Identificación Fiscal (Persona Jurídica)',
            placeholder: 'Ej. 123456789',
            singleField: false,
            options: ALL_DOC_PREFIXES,
            defaultPrefix: 'J',
            showRegister: true,
            registerHref: '/Registro_Juridico',
            registerLabel: 'Registra tu Empresa'
        },
        USUARIO_APP: {
            label: 'Cédula de Identidad (Usuario Interno)',
            placeholder: 'Ej. 28456789',
            singleField: false,
            options: ALL_DOC_PREFIXES,
            defaultPrefix: 'V',
            showRegister: false
        }
    };

    const roleTabs = document.querySelectorAll('.cg-role-tab');
    const authTypeInput = document.getElementById('auth-type');
    const docGroup = document.getElementById('cg-doc-group');
    const docLabel = document.getElementById('doc-field-label');
    const docSelect = document.getElementById('doc-type');
    const docDropdown = document.getElementById('cg-doc-dropdown');
    const docTrigger = document.getElementById('doc-type-trigger');
    const docTypeLabel = document.getElementById('doc-type-label');
    const docMenu = document.getElementById('doc-type-menu');
    const docInput = document.getElementById('doc-number');
    const passInput = document.getElementById('login-password');

    const registerFooter = document.getElementById('cg-register-footer');
    const registerLink = document.getElementById('cg-register-link');
    const internalFooter = document.getElementById('cg-internal-footer');

    const views = document.querySelectorAll('.cg-auth-view');
    const feedback = document.getElementById('cg-auth-feedback');
    const otpBoxes = Array.from(document.querySelectorAll('.cg-otp-box'));
    const otpDesc = document.getElementById('cg-otp-desc');

    const closeDocMenu = () => {
        if (!docMenu || !docTrigger || !docDropdown) return;
        docMenu.hidden = true;
        docTrigger.setAttribute('aria-expanded', 'false');
        docDropdown.classList.remove('is-open');
    };

    const setDocPrefix = (val) => {
        if (docSelect) docSelect.value = val;
        if (docTypeLabel) docTypeLabel.textContent = val;
        docMenu?.querySelectorAll('li').forEach((li) => {
            li.classList.toggle('is-selected', li.dataset.value === val);
        });
        if (val !== 'P' && docInput) {
            docInput.value = docInput.value.replace(/\D/g, '');
        }
        closeDocMenu();
    };

    docTrigger?.addEventListener('click', (e) => {
        e.stopPropagation();
        if (!docMenu) return;
        const abrir = docMenu.hidden;
        docMenu.hidden = !abrir;
        docTrigger.setAttribute('aria-expanded', String(abrir));
        docDropdown?.classList.toggle('is-open', abrir);
    });

    docMenu?.addEventListener('click', (e) => {
        const item = e.target.closest('li[data-value]');
        if (!item) return;
        setDocPrefix(item.dataset.value);
    });

    document.addEventListener('click', (e) => {
        if (docDropdown && !docDropdown.contains(e.target)) closeDocMenu();
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') closeDocMenu();
    });

    const showFeedback = (msg, type = 'info') => {
        if (!feedback) return;
        feedback.textContent = msg;
        feedback.className = `cg-auth-feedback is-${type}`;
        feedback.hidden = false;
    };

    const clearFeedback = () => {
        if (!feedback) return;
        feedback.hidden = true;
        feedback.textContent = '';
    };

    const switchView = (viewId) => {
        clearFeedback();
        views.forEach((v) => (v.hidden = v.id !== viewId));
        if (viewId === 'view-otp') {
            otpBoxes.forEach((b) => (b.value = ''));
            otpBoxes[0]?.focus();
        }
    };

    // 1. Cambiar entre Persona Natural, Persona Jurídica y Usuario App
    const applyAuthType = (type) => {
        const cfg = AUTH_CONFIG[type];
        if (!cfg) return;

        clearFeedback();
        if (authTypeInput) authTypeInput.value = type;
        if (docLabel) docLabel.textContent = cfg.label;
        if (docInput) {
            docInput.value = '';
            docInput.placeholder = cfg.placeholder;
        }
        if (docMenu) {
            docMenu.innerHTML = cfg.options
                .map((o) => `<li role="option" data-value="${o.value}">${o.text}</li>`)
                .join('');
        }
        setDocPrefix(cfg.defaultPrefix || 'V');
        docGroup?.classList.toggle('is-single', cfg.singleField);

        if (registerFooter && internalFooter) {
            registerFooter.hidden = !cfg.showRegister;
            internalFooter.hidden = cfg.showRegister;
        }
        if (cfg.showRegister && registerLink) {
            registerLink.href = cfg.registerHref;
            registerLink.textContent = cfg.registerLabel;
        }

        roleTabs.forEach((tab) => {
            const isAct = tab.dataset.authType === type;
            tab.classList.toggle('active', isAct);
            tab.setAttribute('aria-selected', String(isAct));
        });
    };

    roleTabs.forEach((tab) => {
        tab.addEventListener('click', () => applyAuthType(tab.dataset.authType));
    });

    // 2. Solo números cuando el prefijo no es Pasaporte (P)
    docInput?.addEventListener('input', () => {
        if (docSelect?.value !== 'P') {
            docInput.value = docInput.value.replace(/\D/g, '');
        }
    });

    // 3. Mostrar / Ocultar contraseña (ojito)
    document.querySelectorAll('.cg-toggle-password').forEach((btn) => {
        btn.addEventListener('click', () => {
            const target = document.getElementById(btn.dataset.target);
            const icon = btn.querySelector('i');
            if (!target || !icon) return;

            const isPass = target.type === 'password';
            target.type = isPass ? 'text' : 'password';
            icon.classList.toggle('fa-eye', !isPass);
            icon.classList.toggle('fa-eye-slash', isPass);
            btn.classList.toggle('is-visible', isPass);
        });
    });

    // 4. Navegación entre vistas (Login / OTP / Recuperar)
    document.querySelectorAll('[data-go-view]').forEach((btn) => {
        btn.addEventListener('click', () => switchView(btn.dataset.goView));
    });

    // 5. Envío del Login (pasa a verificación OTP como dicta la BD)
    let currentOtpToken = null;

    document.getElementById('form-login')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = document.getElementById('btn-login-submit');
        const payload = {
            tipo_actor: authTypeInput?.value || 'NATURAL',
            tipo_documento: docSelect?.value || 'V',
            numero_documento: docInput?.value.trim() || '',
            password: passInput?.value || '',
            remember: Boolean(document.getElementById('remember-me')?.checked),
        };

        if (!payload.numero_documento || !payload.password) {
            showFeedback('Completa tu documento de identidad y contraseña.', 'error');
            return;
        }

        try {
            if (btn) { btn.disabled = true; btn.textContent = 'Validando...'; }

            const res = await fetch('/api/auth/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });
            const data = await res.json();

            if (!res.ok || !data.ok) {
                showFeedback(data.error || 'Credenciales inválidas.', 'error');
                return;
            }

            if (data.requiere_otp) {
                currentOtpToken = data.otp_token;
                if (otpDesc) {
                    otpDesc.textContent = `Documento ${payload.tipo_documento}-${payload.numero_documento}. Ingresa el código OTP de 6 dígitos.`;
                }
                switchView('view-otp');
                showFeedback(data.mensaje, 'info');
                return;
            }

            showFeedback('Acceso exitoso. Redirigiendo...', 'success');
            window.location.href = data.redirect || '/';
        } catch (err) {
            console.error(err);
            showFeedback('Error de conexión con el servidor.', 'error');
        } finally {
            if (btn) { btn.disabled = false; btn.textContent = 'Iniciar Sesión'; }
        }
    });

    // 6. UX de casillas OTP (auto-avance, borrado y pegado completo)
    otpBoxes.forEach((box, idx) => {
        box.addEventListener('input', () => {
            box.value = box.value.replace(/\D/g, '').slice(0, 1);
            if (box.value && idx < otpBoxes.length - 1) {
                otpBoxes[idx + 1].focus();
            }
        });

        box.addEventListener('keydown', (e) => {
            if (e.key === 'Backspace' && !box.value && idx > 0) {
                otpBoxes[idx - 1].focus();
            }
        });

        box.addEventListener('paste', (e) => {
            const pasted = (e.clipboardData?.getData('text') || '').replace(/\D/g, '').slice(0, 6);
            if (!pasted) return;
            e.preventDefault();
            pasted.split('').forEach((char, i) => {
                if (otpBoxes[i]) otpBoxes[i].value = char;
            });
            otpBoxes[Math.min(pasted.length, otpBoxes.length - 1)]?.focus();
        });
    });

    document.getElementById('form-otp')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const code = otpBoxes.map((b) => b.value).join('');
        if (code.length < 6) {
            showFeedback('Ingresa los 6 dígitos del código OTP.', 'error');
            return;
        }

        try {
            const res = await fetch('/api/auth/verify-otp', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ otp_token: currentOtpToken, codigo: code }),
            });
            const data = await res.json();

            if (!res.ok || !data.ok) {
                showFeedback(data.error || 'Código OTP incorrecto.', 'error');
                return;
            }

            showFeedback(data.mensaje, 'success');
            setTimeout(() => {
                window.location.href = data.redirect || '/';
            }, 800);
        } catch (err) {
            console.error(err);
            showFeedback('Error al validar el código OTP.', 'error');
        }
    });

    document.getElementById('btn-resend-otp')?.addEventListener('click', async () => {
        if (!currentOtpToken) return;
        try {
            const res = await fetch('/api/auth/resend-otp', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ otp_token: currentOtpToken }),
            });
            const data = await res.json();
            showFeedback(data.ok ? data.mensaje : data.error, data.ok ? 'info' : 'error');
        } catch {
            showFeedback('No se pudo reenviar el código.', 'error');
        }
    });

    // 7. Recuperación de acceso
    document.getElementById('form-forgot')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const doc = document.getElementById('forgot-doc')?.value.trim();
        if (!doc) {
            showFeedback('Ingresa tu Cédula o RIF para ubicar tu cuenta.', 'error');
            return;
        }
        showFeedback('Si el documento está registrado, recibirás un código de recuperación en tu correo (demo).', 'success');
    });

    // Inicializar por defecto en Persona Natural
    applyAuthType('NATURAL');
});
document.addEventListener('DOMContentLoaded', () => {
  const tabs = document.querySelectorAll('#cg-reg-role-tabs .cg-role-tab');
  const actorInput = document.getElementById('reg-actor-type');
  const docTypeInput = document.getElementById('reg-doc-type');
  const docTypeLabel = document.getElementById('reg-doc-type-label');
  const docTrigger = document.getElementById('reg-doc-trigger');
  const docMenu = document.getElementById('reg-doc-menu');
  const docNumber = document.getElementById('reg-doc-number');
  const docLabel = document.getElementById('reg-doc-label');
  const docHint = document.getElementById('reg-doc-hint');
  const form = document.getElementById('form-register-check');
  const submitBtn = document.getElementById('btn-reg-check-submit');
  const feedback = document.getElementById('cg-reg-feedback');

  const CONFIG_POR_TIPO = {
    NATURAL: {
      prefijos: ['V', 'E'],
      label: 'Documento de Identidad (Cédula)',
      placeholder: 'Ej. 28456789 (solo números)',
      hint: 'Persona Natural: selecciona V o E e ingresa tu cédula sin puntos.',
    },
    JURIDICO: {
      prefijos: ['J'],
      label: 'Registro de Información Fiscal (RIF)',
      placeholder: 'Ej. 304918274 (solo números del RIF)',
      hint: 'Persona Jurídica: prefijo J y dígitos del RIF sin guiones.',
    },
    USUARIO_APP: {
      prefijos: ['V', 'E'],
      label: 'Cédula de Usuario de Aplicación',
      placeholder: 'Ej. 18456789 (solo números)',
      hint: 'Usuario App (interno): selecciona V o E e ingresa tu cédula.',
    },
  };

  function setFeedback(html, isError = false) {
    feedback.innerHTML = html;
    feedback.classList.toggle('is-error', isError);
    feedback.classList.toggle('is-success', !isError);
    feedback.hidden = false;
  }

  function renderPrefijos(tipoActor) {
    const cfg = CONFIG_POR_TIPO[tipoActor] || CONFIG_POR_TIPO.NATURAL;
    docLabel.textContent = cfg.label;
    docNumber.placeholder = cfg.placeholder;
    docHint.textContent = cfg.hint;

    docMenu.innerHTML = cfg.prefijos
      .map((p, idx) => `<li role="option" data-value="${p}" class="${idx === 0 ? 'is-selected' : ''}">${p}</li>`)
      .join('');

    docTypeInput.value = cfg.prefijos[0];
    docTypeLabel.textContent = cfg.prefijos[0];
    docMenu.hidden = true;
    docTrigger.setAttribute('aria-expanded', 'false');
    feedback.hidden = true;
  }

  tabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      tabs.forEach((t) => {
        t.classList.remove('active');
        t.setAttribute('aria-selected', 'false');
      });
      tab.classList.add('active');
      tab.setAttribute('aria-selected', 'true');
      const tipo = tab.dataset.authType;
      actorInput.value = tipo;
      renderPrefijos(tipo);
    });
  });

  docTrigger.addEventListener('click', () => {
    const open = docMenu.hidden;
    docMenu.hidden = !open;
    docTrigger.setAttribute('aria-expanded', String(open));
  });

  docMenu.addEventListener('click', (e) => {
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

  docNumber.addEventListener('input', () => {
    docNumber.value = docNumber.value.replace(/\D/g, '').slice(0, 12);
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    feedback.hidden = true;

    const tipo_actor = actorInput.value;
    const tipo_documento = docTypeInput.value;
    const numero_documento = docNumber.value.trim();

    if (numero_documento.length < 6) {
      setFeedback('Ingresa un número de documento válido (mínimo 6 dígitos).', true);
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = 'Validando en base de datos...';

    try {
      const resp = await fetch('/api/auth/validar-registro', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tipo_actor, tipo_documento, numero_documento }),
      });

      const data = await resp.json();

      if (data.registrado) {
        setFeedback(
          `El documento <strong>${tipo_documento}-${numero_documento}</strong> ya se encuentra registrado en ConstruGuía. ` +
          `<a href="/login" style="color:inherit;text-decoration:underline;font-weight:700;margin-left:4px;">Ir a Iniciar Sesión →</a>`,
          true
        );
        return;
      }

      if (!resp.ok || !data.ok) {
        setFeedback(data.message || 'No se pudo validar el documento.', true);
        return;
      }

      if (tipo_actor === 'NATURAL') {
        const qs = new URLSearchParams({
          tipo_doc: tipo_documento,
          doc: numero_documento,
        });
        window.location.href = `/Registro_Natural?${qs.toString()}`;
      } else if (tipo_actor === 'JURIDICO') {
        setFeedback(
          `RIF <strong>${tipo_documento}-${numero_documento}</strong> disponible. El módulo de alta de Persona Jurídica se habilitará en la siguiente fase.`,
          false
        );
      } else {
        setFeedback(
          `Cédula <strong>${tipo_documento}-${numero_documento}</strong> disponible para registro interno de Usuario App.`,
          false
        );
      }
    } catch (err) {
      setFeedback('Error de conexión con el servidor al validar el documento.', true);
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Validar y Continuar Registro';
    }
  });

  renderPrefijos('NATURAL');
});
document.addEventListener('DOMContentLoaded', () => {
  const wrapper = document.querySelector('.cg-crud-wrapper[data-modulo]');
  if (!wrapper) return;

  const modulo = wrapper.dataset.modulo;
  const feedback = document.getElementById('crudFeedback');
  const tbody = document.getElementById('noticiasTableBody');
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

  /* ===================== 1. CATEGORÍAS ===================== */
  if (modulo === 'noticias-categorias') {
    const form = document.getElementById('notCatForm');
    const idHidden = document.getElementById('ncIdHidden');
    const idDisplay = document.getElementById('ncIdDisplay');

    const reset = () => {
      form.reset();
      idHidden.value = '';
      idDisplay.value = 'Automático';
      document.getElementById('ncColor').value = '#1E3A8A';
      btnDeleteTop.disabled = true;
    };

    const reload = async () => {
      const { registros } = await apiFetch('/api/cruds/noticias-categorias');
      cache = registros;
      tbody.innerHTML = registros
        .map((r) => `
          <tr data-status="${esc(r.estatus)}">
            <td class="cg-col-id">#${r.categoria_noticia_id}<br><small class="cg-muted">Ord: ${r.orden_visualizacion}</small></td>
            <td><span class="cg-color-swatch" style="background:${esc(r.color_badge_hex)};"></span><strong>${esc(r.nombre_categoria)}</strong><br><small class="cg-muted cg-mono">/${esc(r.slug_categoria)}</small></td>
            <td class="th-center"><strong>${r.total_articulos}</strong></td>
            <td class="th-center"><span class="cg-badge badge-${esc(r.estado_slug)}">${esc(r.estatus)}</span></td>
            <td class="th-center">
              <div class="cg-row-actions">
                <button type="button" class="cg-action-btn" data-action="edit" data-id="${r.categoria_noticia_id}"><i class="fa fa-pencil-square-o"></i><span>Editar</span></button>
                <button type="button" class="cg-action-btn" data-action="${r.es_activo ? 'deactivate' : 'activate'}" data-id="${r.categoria_noticia_id}"><i class="fa ${r.es_activo ? 'fa-times-circle-o' : 'fa-check-circle-o'}"></i><span>${r.es_activo ? 'Inactivar' : 'Activar'}</span></button>
                <button type="button" class="cg-action-btn" data-action="delete" data-id="${r.categoria_noticia_id}"><i class="fa fa-trash-o"></i><span>Eliminar</span></button>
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
        nombre_categoria: document.getElementById('ncNombre').value.trim(),
        slug_categoria: document.getElementById('ncSlug').value.trim(),
        descripcion: document.getElementById('ncDesc').value.trim(),
        color_badge_hex: document.getElementById('ncColor').value,
        icono_ui: document.getElementById('ncIcono').value.trim(),
        orden_visualizacion: document.getElementById('ncOrden').value,
        estatus: document.getElementById('ncEstatus').value,
      };
      try {
        const res = await apiFetch(editing ? `/api/cruds/noticias-categorias/${editing}` : '/api/cruds/noticias-categorias', {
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
        const r = cache.find((x) => String(x.categoria_noticia_id) === id);
        if (!r) return;
        idHidden.value = r.categoria_noticia_id;
        idDisplay.value = `#${r.categoria_noticia_id}`;
        document.getElementById('ncOrden').value = r.orden_visualizacion;
        document.getElementById('ncNombre').value = r.nombre_categoria;
        document.getElementById('ncSlug').value = r.slug_categoria;
        document.getElementById('ncDesc').value = r.descripcion || '';
        document.getElementById('ncColor').value = r.color_badge_hex || '#1E3A8A';
        document.getElementById('ncIcono').value = r.icono_ui || '';
        document.getElementById('ncEstatus').value = r.estatus;
        btnDeleteTop.disabled = false;
      } else if (action === 'activate' || action === 'deactivate') {
        try {
          const res = await apiFetch(`/api/cruds/noticias-categorias/${id}/status`, {
            method: 'PATCH',
            body: JSON.stringify({ estatus: action === 'activate' ? 'ACTIVO' : 'INACTIVO' }),
          });
          showFeedback(res.mensaje);
          await reload();
        } catch (err) { showFeedback(err.message, 'error'); }
      } else if (action === 'delete') {
        if (!confirm(`¿Eliminar categoría #${id}?`)) return;
        try {
          const res = await apiFetch(`/api/cruds/noticias-categorias/${id}`, { method: 'DELETE' });
          showFeedback(res.mensaje);
          if (idHidden.value === id) reset();
          await reload();
        } catch (err) { showFeedback(err.message, 'error'); }
      }
    });

    btnDeleteTop?.addEventListener('click', async () => {
      if (!idHidden.value || !confirm(`¿Eliminar categoría #${idHidden.value}?`)) return;
      try {
        const res = await apiFetch(`/api/cruds/noticias-categorias/${idHidden.value}`, { method: 'DELETE' });
        showFeedback(res.mensaje);
        reset();
        await reload();
      } catch (err) { showFeedback(err.message, 'error'); }
    });
  }

  /* ===================== 2. AUTORES / EDITORIALES ===================== */
  if (modulo === 'noticias-autores') {
    const form = document.getElementById('notAutorForm');
    const idHidden = document.getElementById('naIdHidden');
    const idDisplay = document.getElementById('naIdDisplay');

    const reset = () => {
      form.reset();
      idHidden.value = '';
      idDisplay.value = 'Automático';
      btnDeleteTop.disabled = true;
    };

    const reload = async () => {
      const { registros } = await apiFetch('/api/cruds/noticias-autores');
      cache = registros;
      tbody.innerHTML = registros
        .map((r) => `
          <tr data-status="${esc(r.estatus)}">
            <td class="cg-col-id">#${r.autor_editorial_id}</td>
            <td><strong>${esc(r.nombre_completo)}</strong><br><small class="cg-muted">${esc(r.cargo_editorial)} • ${r.total_articulos} art.</small></td>
            <td><small>${esc(r.email_editorial || '-')}</small></td>
            <td class="th-center"><span class="cg-badge badge-${esc(r.estado_slug)}">${esc(r.estatus)}</span></td>
            <td class="th-center">
              <div class="cg-row-actions">
                <button type="button" class="cg-action-btn" data-action="edit" data-id="${r.autor_editorial_id}"><i class="fa fa-pencil-square-o"></i><span>Editar</span></button>
                <button type="button" class="cg-action-btn" data-action="${r.es_activo ? 'deactivate' : 'activate'}" data-id="${r.autor_editorial_id}"><i class="fa ${r.es_activo ? 'fa-times-circle-o' : 'fa-check-circle-o'}"></i><span>${r.es_activo ? 'Inactivar' : 'Activar'}</span></button>
                <button type="button" class="cg-action-btn" data-action="delete" data-id="${r.autor_editorial_id}"><i class="fa fa-trash-o"></i><span>Eliminar</span></button>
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
        nombre_completo: document.getElementById('naNombre').value.trim(),
        cargo_editorial: document.getElementById('naCargo').value.trim(),
        email_editorial: document.getElementById('naEmail').value.trim(),
        avatar_url: document.getElementById('naAvatar').value.trim(),
        red_linkedin_url: document.getElementById('naLinkedin').value.trim(),
        biografia_corta: document.getElementById('naBio').value.trim(),
        estatus: document.getElementById('naEstatus').value,
      };
      try {
        const res = await apiFetch(editing ? `/api/cruds/noticias-autores/${editing}` : '/api/cruds/noticias-autores', {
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
        const r = cache.find((x) => String(x.autor_editorial_id) === id);
        if (!r) return;
        idHidden.value = r.autor_editorial_id;
        idDisplay.value = `#${r.autor_editorial_id}`;
        document.getElementById('naNombre').value = r.nombre_completo;
        document.getElementById('naCargo').value = r.cargo_editorial;
        document.getElementById('naEmail').value = r.email_editorial || '';
        document.getElementById('naAvatar').value = r.avatar_url || '';
        document.getElementById('naLinkedin').value = r.red_linkedin_url || '';
        document.getElementById('naBio').value = r.biografia_corta || '';
        document.getElementById('naEstatus').value = r.estatus;
        btnDeleteTop.disabled = false;
      } else if (action === 'activate' || action === 'deactivate') {
        try {
          const res = await apiFetch(`/api/cruds/noticias-autores/${id}/status`, {
            method: 'PATCH',
            body: JSON.stringify({ estatus: action === 'activate' ? 'ACTIVO' : 'INACTIVO' }),
          });
          showFeedback(res.mensaje);
          await reload();
        } catch (err) { showFeedback(err.message, 'error'); }
      } else if (action === 'delete') {
        if (!confirm(`¿Eliminar autor #${id}?`)) return;
        try {
          const res = await apiFetch(`/api/cruds/noticias-autores/${id}`, { method: 'DELETE' });
          showFeedback(res.mensaje);
          if (idHidden.value === id) reset();
          await reload();
        } catch (err) { showFeedback(err.message, 'error'); }
      }
    });

    btnDeleteTop?.addEventListener('click', async () => {
      if (!idHidden.value || !confirm(`¿Eliminar autor #${idHidden.value}?`)) return;
      try {
        const res = await apiFetch(`/api/cruds/noticias-autores/${idHidden.value}`, { method: 'DELETE' });
        showFeedback(res.mensaje);
        reset();
        await reload();
      } catch (err) { showFeedback(err.message, 'error'); }
    });
  }

  /* ===================== 3. ETIQUETAS ===================== */
  if (modulo === 'noticias-etiquetas') {
    const form = document.getElementById('notTagForm');
    const idHidden = document.getElementById('ntIdHidden');
    const idDisplay = document.getElementById('ntIdDisplay');

    const reset = () => {
      form.reset();
      idHidden.value = '';
      idDisplay.value = 'Automático';
      btnDeleteTop.disabled = true;
    };

    const reload = async () => {
      const { registros } = await apiFetch('/api/cruds/noticias-etiquetas');
      cache = registros;
      tbody.innerHTML = registros
        .map((r) => `
          <tr data-status="${esc(r.estatus)}">
            <td class="cg-col-id">#${r.etiqueta_id}</td>
            <td><strong>#${esc(r.nombre_etiqueta)}</strong><br><small class="cg-muted cg-mono">${esc(r.slug_etiqueta)}</small></td>
            <td class="th-center"><strong>${r.total_usos}</strong></td>
            <td class="th-center"><span class="cg-badge badge-${esc(r.estado_slug)}">${esc(r.estatus)}</span></td>
            <td class="th-center">
              <div class="cg-row-actions">
                <button type="button" class="cg-action-btn" data-action="edit" data-id="${r.etiqueta_id}"><i class="fa fa-pencil-square-o"></i><span>Editar</span></button>
                <button type="button" class="cg-action-btn" data-action="${r.es_activo ? 'deactivate' : 'activate'}" data-id="${r.etiqueta_id}"><i class="fa ${r.es_activo ? 'fa-times-circle-o' : 'fa-check-circle-o'}"></i><span>${r.es_activo ? 'Inactivar' : 'Activar'}</span></button>
                <button type="button" class="cg-action-btn" data-action="delete" data-id="${r.etiqueta_id}"><i class="fa fa-trash-o"></i><span>Eliminar</span></button>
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
        nombre_etiqueta: document.getElementById('ntNombre').value.trim(),
        slug_etiqueta: document.getElementById('ntSlug').value.trim(),
        estatus: document.getElementById('ntEstatus').value,
      };
      try {
        const res = await apiFetch(editing ? `/api/cruds/noticias-etiquetas/${editing}` : '/api/cruds/noticias-etiquetas', {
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
        const r = cache.find((x) => String(x.etiqueta_id) === id);
        if (!r) return;
        idHidden.value = r.etiqueta_id;
        idDisplay.value = `#${r.etiqueta_id}`;
        document.getElementById('ntNombre').value = r.nombre_etiqueta;
        document.getElementById('ntSlug').value = r.slug_etiqueta;
        document.getElementById('ntEstatus').value = r.estatus;
        btnDeleteTop.disabled = false;
      } else if (action === 'activate' || action === 'deactivate') {
        try {
          const res = await apiFetch(`/api/cruds/noticias-etiquetas/${id}/status`, {
            method: 'PATCH',
            body: JSON.stringify({ estatus: action === 'activate' ? 'ACTIVO' : 'INACTIVO' }),
          });
          showFeedback(res.mensaje);
          await reload();
        } catch (err) { showFeedback(err.message, 'error'); }
      } else if (action === 'delete') {
        if (!confirm(`¿Eliminar etiqueta #${id}?`)) return;
        try {
          const res = await apiFetch(`/api/cruds/noticias-etiquetas/${id}`, { method: 'DELETE' });
          showFeedback(res.mensaje);
          if (idHidden.value === id) reset();
          await reload();
        } catch (err) { showFeedback(err.message, 'error'); }
      }
    });

    btnDeleteTop?.addEventListener('click', async () => {
      if (!idHidden.value || !confirm(`¿Eliminar etiqueta #${idHidden.value}?`)) return;
      try {
        const res = await apiFetch(`/api/cruds/noticias-etiquetas/${idHidden.value}`, { method: 'DELETE' });
        showFeedback(res.mensaje);
        reset();
        await reload();
      } catch (err) { showFeedback(err.message, 'error'); }
    });
  }

  /* ===================== 4. ARTÍCULOS ===================== */
  if (modulo === 'noticias-articulos') {
    const form = document.getElementById('notArtForm');
    const idHidden = document.getElementById('artIdHidden');
    const codigoDisplay = document.getElementById('artCodigoDisplay');

    const setCheckedTags = (ids = []) => {
      const set = new Set(ids.map(String));
      document.querySelectorAll('input[name="art_etiquetas"]').forEach((cb) => {
        cb.checked = set.has(cb.value);
      });
    };

    const getCheckedTags = () =>
      Array.from(document.querySelectorAll('input[name="art_etiquetas"]:checked')).map((cb) => Number(cb.value));

    const reset = () => {
      form.reset();
      idHidden.value = '';
      codigoDisplay.value = 'Automático';
      setCheckedTags([]);
    };

    const reload = async () => {
      const { registros } = await apiFetch('/api/cruds/noticias-articulos');
      cache = registros;
      tbody.innerHTML = registros
        .map((r) => `
          <tr data-status="${esc(r.estatus)}">
            <td class="cg-col-id"><span class="cg-mono">${esc(r.codigo_articulo)}</span><br><small class="cg-muted">${esc(r.tipo_contenido)}</small></td>
            <td><strong>${esc(r.titulo)}</strong><br><small class="cg-muted">${esc(r.nombre_categoria)} • ${esc(r.autor_nombre)}${r.es_destacado_bool ? ' • ★ Destacado' : ''}</small></td>
            <td><small>${esc(r.fecha_pub_fmt)}</small><br><small class="cg-muted">${r.total_vistas} vistas • ${r.tiempo_lectura_min} min</small></td>
            <td class="th-center"><span class="cg-badge badge-${esc(r.estado_slug)}">${esc(r.estatus)}</span></td>
            <td class="th-center">
              <div class="cg-row-actions">
                <button type="button" class="cg-action-btn" data-action="edit" data-id="${r.articulo_id}"><i class="fa fa-pencil-square-o"></i><span>Editar</span></button>
                ${r.es_publicado
                  ? `<a href="/noticias/${esc(r.slug_url)}" target="_blank" class="cg-action-btn"><i class="fa fa-external-link"></i><span>Ver</span></a>
                     <button type="button" class="cg-action-btn" data-action="archive" data-id="${r.articulo_id}"><i class="fa fa-archive"></i><span>Archivar</span></button>`
                  : `<button type="button" class="cg-action-btn" data-action="publish" data-id="${r.articulo_id}"><i class="fa fa-check-circle-o"></i><span>Publicar</span></button>`}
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
        tipo_contenido: document.getElementById('artTipo').value,
        estatus: document.getElementById('artEstatus').value,
        categoria_noticia_id: document.getElementById('artCategoria').value,
        autor_editorial_id: document.getElementById('artAutor').value,
        titulo: document.getElementById('artTitulo').value.trim(),
        subtitulo_bajada: document.getElementById('artSubtitulo').value.trim(),
        slug_url: document.getElementById('artSlug').value.trim(),
        resumen_extracto: document.getElementById('artResumen').value.trim(),
        contenido_html: document.getElementById('artContenido').value.trim(),
        imagen_portada_url: document.getElementById('artImagen').value.trim(),
        imagen_portada_alt: document.getElementById('artImagenAlt').value.trim(),
        pie_foto_portada: document.getElementById('artImagenAlt').value.trim(),
        video_plataforma: document.getElementById('artVideoPlat').value,
        video_principal_url: document.getElementById('artVideoUrl').value.trim(),
        video_duracion_segundos: document.getElementById('artVideoDur').value || null,
        fecha_publicacion: document.getElementById('artFechaPub').value || null,
        orden_destacado: document.getElementById('artOrdenDest').value,
        es_destacado_portada: document.getElementById('artDestacado').checked,
        es_ultima_hora: document.getElementById('artUltimaHora').checked,
        etiquetas_ids: getCheckedTags(),
      };
      try {
        const res = await apiFetch(editing ? `/api/cruds/noticias-articulos/${editing}` : '/api/cruds/noticias-articulos', {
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
        const r = cache.find((x) => String(x.articulo_id) === id);
        if (!r) return;
        idHidden.value = r.articulo_id;
        codigoDisplay.value = `${r.codigo_articulo} (#${r.articulo_id})`;
        document.getElementById('artTipo').value = r.tipo_contenido;
        document.getElementById('artEstatus').value = r.estatus;
        document.getElementById('artCategoria').value = r.categoria_noticia_id;
        document.getElementById('artAutor').value = r.autor_editorial_id;
        document.getElementById('artTitulo').value = r.titulo;
        document.getElementById('artSubtitulo').value = r.subtitulo_bajada || '';
        document.getElementById('artSlug').value = r.slug_url;
        document.getElementById('artResumen').value = r.resumen_extracto;
        document.getElementById('artContenido').value = r.contenido_html;
        document.getElementById('artImagen').value = r.imagen_portada_url;
        document.getElementById('artImagenAlt').value = r.imagen_portada_alt || r.pie_foto_portada || '';
        document.getElementById('artVideoPlat').value = r.video_plataforma || 'NINGUNO';
        document.getElementById('artVideoUrl').value = r.video_principal_url || '';
        document.getElementById('artVideoDur').value = r.video_duracion_segundos || '';
        document.getElementById('artFechaPub').value = r.fecha_pub_input || '';
        document.getElementById('artOrdenDest').value = r.orden_destacado || 99;
        document.getElementById('artDestacado').checked = Boolean(r.es_destacado_bool);
        document.getElementById('artUltimaHora').checked = Boolean(r.es_ultima_hora_bool);
        setCheckedTags(r.etiquetas_array || []);
      } else if (action === 'publish' || action === 'archive') {
        try {
          const res = await apiFetch(`/api/cruds/noticias-articulos/${id}/status`, {
            method: 'PATCH',
            body: JSON.stringify({ estatus: action === 'publish' ? 'PUBLICADO' : 'ARCHIVADO' }),
          });
          showFeedback(res.mensaje);
          await reload();
        } catch (err) { showFeedback(err.message, 'error'); }
      }
    });
  }
});
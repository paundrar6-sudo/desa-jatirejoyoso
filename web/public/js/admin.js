(function () {
  'use strict';

  const state = {
    csrfToken: '',
    authenticated: false,
    type: 'articles',
    editingId: null,
    records: [],
    gallery: [],
    galleryUsage: null,
    galleryEditingId: null,
    galleryFilter: { status: 'all', category: '', query: '', sort: 'newest' },
    gallerySelection: new Set(),
    galleryReorderTimer: null,
  };

  const els = {
    loginCard: document.getElementById('adminLoginCard'),
    loginForm: document.getElementById('adminLoginForm'),
    loginStatus: document.getElementById('adminLoginStatus'),
    dashboard: document.getElementById('adminDashboard'),
    tabs: document.getElementById('adminTabs'),
    logoutBtn: document.getElementById('adminLogoutBtn'),
    formCard: document.getElementById('adminFormCard'),
    listCard: document.getElementById('adminListCard'),
    form: document.getElementById('adminContentForm'),
    formTitle: document.getElementById('adminFormTitle'),
    formStatus: document.getElementById('adminFormStatus'),
    submitBtn: document.getElementById('adminSubmitBtn'),
    resetBtn: document.getElementById('adminResetBtn'),
    listTitle: document.getElementById('adminListTitle'),
    tableHead: document.getElementById('adminTableHead'),
    tableBody: document.getElementById('adminTableBody'),
    listStatus: document.getElementById('adminListStatus'),
    galleryCard: document.getElementById('adminGalleryCard'),
    galleryDropzone: document.getElementById('galleryDropzone'),
    galleryFileInput: document.getElementById('galleryFileInput'),
    galleryUploadList: document.getElementById('galleryUploadList'),
    galleryUploadStatus: document.getElementById('galleryUploadStatus'),
    galleryForm: document.getElementById('adminGalleryForm'),
    galleryFormTitle: document.getElementById('adminGalleryFormTitle'),
    galleryFormStatus: document.getElementById('galleryFormStatus'),
    gallerySaveBtn: document.getElementById('gallerySaveBtn'),
    galleryCancelBtn: document.getElementById('galleryCancelBtn'),
    galleryListStatus: document.getElementById('galleryListStatus'),
    galleryGrid: document.getElementById('galleryGrid'),
    galleryEmptyState: document.getElementById('galleryEmptyState'),
    galleryStatusPills: document.getElementById('galleryStatusPills'),
    galleryCategoryFilter: document.getElementById('galleryCategoryFilter'),
    gallerySearch: document.getElementById('gallerySearch'),
    gallerySort: document.getElementById('gallerySort'),
    galleryDraftNote: document.getElementById('galleryDraftNote'),
    galleryDraftNoteBtn: document.getElementById('galleryDraftNoteBtn'),
    galleryDraftCount: document.getElementById('galleryDraftCount'),
    galleryBulkBar: document.getElementById('galleryBulkBar'),
    galleryBulkCount: document.getElementById('galleryBulkCount'),
    galleryBulkPublish: document.getElementById('galleryBulkPublish'),
    galleryBulkDelete: document.getElementById('galleryBulkDelete'),
    galleryBulkClear: document.getElementById('galleryBulkClear'),
    galleryBulkCategory: document.getElementById('galleryBulkCategory'),
    galleryBulkApplyCategory: document.getElementById('galleryBulkApplyCategory'),
    galleryEditModal: document.getElementById('galleryEditModal'),
    galleryModalClose: document.getElementById('galleryModalClose'),
    galleryModalPreview: document.getElementById('galleryModalPreview'),
    confirmModal: document.getElementById('adminConfirmModal'),
    confirmText: document.getElementById('adminConfirmText'),
    confirmOk: document.getElementById('adminConfirmOk'),
    confirmCancel: document.getElementById('adminConfirmCancel'),
    quotaFill: document.getElementById('adminQuotaFill'),
    quotaText: document.getElementById('adminQuotaText'),
  };

  const imageFieldSetters = {};

  const TYPE_LABELS = {
    articles: 'Berita',
    officials: 'Aparatur',
    events: 'Agenda',
  };

  const TABLE_COLUMNS = {
    articles: ['ID', 'Judul', 'Tanggal', 'Penempatan', 'Grup', 'Status', 'Aksi'],
    officials: ['ID', 'Nama', 'Jabatan', 'Posisi', 'Unit/Dusun', 'Foto', 'Urutan', 'Aksi'],
    events: ['ID', 'Tanggal', 'Judul', 'Kategori', 'Lokasi', 'Waktu', 'Aksi'],
  };

  const ORG_POSITION_LABELS = {
    kades: 'Kepala Desa',
    sekdes: 'Sekretaris Desa',
    kasiPemerintahan: 'Kasi Pemerintahan',
    kasiKesejahteraan: 'Kasi Kesejahteraan',
    kasiPelayanan: 'Kasi Pelayanan',
    kaurTu: 'Kaur Tata Usaha',
    kaurKeuangan: 'Kaur Keuangan',
    kaurPerencanaan: 'Kaur Perencanaan',
    kadus: 'Kepala Dusun',
    staff: 'Staff Administrasi Desa',
  };

  function orgPositionOf(record) {
    if (record.position && ORG_POSITION_LABELS[record.position]) return record.position;
    const role = String(record.role || '').toLowerCase();
    const unit = String(record.unit || '').toLowerCase();
    const tier = Number(record.tier);
    if (tier === 1 && role.indexOf('kepala desa') !== -1) return 'kades';
    if (tier === 2 && role.indexOf('sekretaris') !== -1) return 'sekdes';
    if (tier === 3 && role.indexOf('pemerintahan') !== -1) return 'kasiPemerintahan';
    if (tier === 3 && role.indexOf('kesejahteraan') !== -1) return 'kasiKesejahteraan';
    if (tier === 3 && role.indexOf('pelayanan') !== -1) return 'kasiPelayanan';
    if (tier === 4 && (role.indexOf('tata usaha') !== -1 || /(^|\s)tu(\s|$)/.test(role))) {
      return 'kaurTu';
    }
    if (tier === 4 && role.indexOf('keuangan') !== -1) return 'kaurKeuangan';
    if (tier === 4 && role.indexOf('perencanaan') !== -1) return 'kaurPerencanaan';
    if (tier === 5 && (role.indexOf('kepala dusun') !== -1 || unit.indexOf('dusun') !== -1)) {
      return 'kadus';
    }
    if (tier === 6) return 'staff';
    return '';
  }

  function cell(text) {
    const td = document.createElement('td');
    td.textContent = text === undefined || text === null ? '' : String(text);
    return td;
  }

  function actionCell(id) {
    const td = document.createElement('td');
    const edit = document.createElement('button');
    edit.type = 'button';
    edit.className = 'admin-btn admin-btn-ghost';
    edit.textContent = 'Edit';
    edit.dataset.action = 'edit';
    edit.dataset.id = String(id);

    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'admin-btn admin-btn-danger';
    remove.textContent = 'Hapus';
    remove.dataset.action = 'delete';
    remove.dataset.id = String(id);

    const wrap = document.createElement('div');
    wrap.style.display = 'flex';
    wrap.style.gap = '6px';
    wrap.style.flexWrap = 'wrap';
    wrap.append(edit, remove);
    td.appendChild(wrap);
    return td;
  }

  function showStatus(element, message, type) {
    if (!element) return;
    element.textContent = message;
    element.className = 'admin-status show ' + (type || 'success');
  }

  function hideStatus(element) {
    if (!element) return;
    element.className = 'admin-status';
  }

  async function api(url, options = {}) {
    const headers = new Headers(options.headers || {});
    if (options.body) {
      headers.set('content-type', 'application/json');
    }
    if (options.method && options.method !== 'GET') {
      headers.set('x-csrf-token', state.csrfToken);
    }
    const response = await fetch(url, { ...options, headers, credentials: 'same-origin' });
    let data = null;
    try {
      data = await response.json();
    } catch (error) {
      data = null;
    }
    return { ok: response.ok, status: response.status, data };
  }

  async function loadBitmap(file) {
    if (typeof createImageBitmap === 'function') {
      try {
        return await createImageBitmap(file, { imageOrientation: 'from-image' });
      } catch (error) {
        return await createImageBitmap(file);
      }
    }
    return await new Promise((resolve, reject) => {
      const image = new Image();
      const url = URL.createObjectURL(file);
      image.onload = () => {
        URL.revokeObjectURL(url);
        resolve(image);
      };
      image.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('Gambar tidak dapat dibaca.'));
      };
      image.src = url;
    });
  }

  function imageSize(source) {
    return {
      width: source.width || source.naturalWidth || 0,
      height: source.height || source.naturalHeight || 0,
    };
  }

  async function renderVariant(source, maxEdge, type, quality) {
    const size = imageSize(source);
    const scale = Math.min(1, maxEdge / Math.max(size.width, size.height));
    const width = Math.max(1, Math.round(size.width * scale));
    const height = Math.max(1, Math.round(size.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Kompresi gambar tidak didukung browser ini.');
    context.drawImage(source, 0, 0, width, height);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, type, quality));
    if (!blob) throw new Error('Gagal mengompresi gambar.');
    return { blob, width, height };
  }

  async function buildUpload(file) {
    const bitmap = await loadBitmap(file);
    try {
      let display = await renderVariant(bitmap, 1600, 'image/webp', 0.78);
      if (!display.blob) {
        display = await renderVariant(bitmap, 1600, 'image/jpeg', 0.82);
      }
      const download = await renderVariant(bitmap, 1600, 'image/jpeg', 0.82);
      return { display, download };
    } finally {
      if (bitmap && typeof bitmap.close === 'function') bitmap.close();
    }
  }

  function stripExtension(name) {
    return (name || '').replace(/\.[^./\\]+$/, '').trim().slice(0, 200);
  }

  async function uploadImage(file, scope, extra = {}) {
    if (!/^image\/(jpeg|png|webp)$/i.test(file.type)) {
      throw new Error('Format harus JPG, PNG, atau WebP.');
    }
    const built = await buildUpload(file);
    const form = new FormData();
    form.append('file', built.display.blob, 'foto.webp');
    if (scope === 'gallery' && built.download) {
      form.append('download', built.download.blob, 'foto.jpg');
    }
    form.append('width', String(built.display.width));
    form.append('height', String(built.display.height));
    if (extra.title) form.append('title', extra.title);

    async function send() {
      return fetch('/api/admin/media?scope=' + scope, {
        method: 'POST',
        body: form,
        credentials: 'same-origin',
        headers: { 'x-csrf-token': state.csrfToken },
      });
    }

    let response;
    try {
      response = await send();
    } catch (error) {
      // Network error (jaringan lambat/dev server sibuk): coba sekali lagi.
      await new Promise((resolve) => setTimeout(resolve, 800));
      try {
        response = await send();
      } catch (retryError) {
        throw new Error('Gagal terhubung ke server. Periksa koneksi lalu coba lagi.');
      }
    }

    let data = null;
    try {
      data = await response.json();
    } catch (error) {
      data = null;
    }
    if (!response.ok) {
      if (response.status === 401) {
        state.authenticated = false;
        applyAuthState();
      }
      const message = (data && data.error) || 'Gagal mengunggah foto.';
      throw new Error(message);
    }
    return data;
  }

  function initImageField(field) {
    const scope = field.dataset.scope;
    const hidden = field.querySelector('input[type="hidden"]');
    const dropzone = field.querySelector('[data-dropzone]');
    const input = field.querySelector('[data-file-input]');
    const preview = field.querySelector('[data-preview]');
    const status = field.querySelector('[data-image-status]');
    const clearBtn = field.querySelector('[data-image-clear]');
    if (!scope || !hidden || !dropzone || !input) return;

    function setValue(url) {
      hidden.value = url || '';
      if (url) {
        preview.src = url;
        preview.hidden = false;
        dropzone.classList.add('has-image');
      } else {
        preview.removeAttribute('src');
        preview.hidden = true;
        dropzone.classList.remove('has-image');
      }
    }

    function setStatus(message, type) {
      if (!status) return;
      status.textContent = message || '';
      status.className = 'admin-image-status' + (type ? ' ' + type : '');
    }

    async function handleFile(file) {
      if (!file) return;
      setStatus('Mengompres...', '');
      dropzone.classList.add('is-busy');
      try {
        const result = await uploadImage(file, scope);
        setValue(result.url);
        setStatus('Foto tersimpan.', 'success');
      } catch (error) {
        setStatus(error.message || 'Gagal mengunggah.', 'error');
      } finally {
        dropzone.classList.remove('is-busy');
      }
    }

    dropzone.addEventListener('click', () => input.click());
    dropzone.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        input.click();
      }
    });
    input.addEventListener('change', async () => {
      const file = input.files && input.files[0];
      input.value = '';
      await handleFile(file);
    });
    ['dragenter', 'dragover'].forEach((eventName) => {
      dropzone.addEventListener(eventName, (event) => {
        event.preventDefault();
        dropzone.classList.add('is-dragover');
      });
    });
    ['dragleave', 'dragend'].forEach((eventName) => {
      dropzone.addEventListener(eventName, () => dropzone.classList.remove('is-dragover'));
    });
    dropzone.addEventListener('drop', async (event) => {
      event.preventDefault();
      dropzone.classList.remove('is-dragover');
      const file = event.dataTransfer && event.dataTransfer.files[0];
      await handleFile(file);
    });
    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        setValue('');
        setStatus('');
      });
    }

    imageFieldSetters[scope] = setValue;
  }

  function applyAuthState() {
    if (state.authenticated) {
      els.loginCard.classList.add('admin-hidden');
      els.dashboard.classList.remove('admin-hidden');
      if (els.tabs) els.tabs.classList.remove('admin-hidden');
    } else {
      els.loginCard.classList.remove('admin-hidden');
      els.dashboard.classList.add('admin-hidden');
      if (els.tabs) els.tabs.classList.add('admin-hidden');
    }
  }

  async function loadAuthStatus() {
    try {
      const result = await api('/api/admin/auth');
      if (!result.ok || !result.data) {
        showStatus(els.loginStatus, 'Gagal memeriksa status sesi.', 'error');
        return;
      }
      state.csrfToken = result.data.csrfToken || '';
      state.authenticated = Boolean(result.data.authenticated);
      applyAuthState();
      if (state.authenticated) await loadCurrent();
    } catch (error) {
      showStatus(els.loginStatus, 'Gagal terhubung ke server.', 'error');
    }
  }

  function setFormFieldsEnabled(type) {
    els.form.querySelectorAll('[data-type-fields]').forEach((group) => {
      const isActive = group.dataset.typeFields === type;
      group.classList.toggle('admin-hidden', !isActive);
      // Disable input di kelompok non-aktif agar tidak memicu validasi native
      // (input required yang tersembunyi display:none memblokir submit diam-diam).
      group.querySelectorAll('input, select, textarea, button').forEach((field) => {
        field.disabled = !isActive;
      });
    });
  }

  function syncOfficialUnitField() {
    if (state.type !== 'officials') return;
    const position = els.form.elements.namedItem('position');
    const unit = els.form.elements.namedItem('unit');
    if (!position || !unit) return;
    const isKadus = position.value === 'kadus';
    unit.disabled = !isKadus;
    unit.required = isKadus;
  }

  function resetForm() {
    state.editingId = null;
    els.form.reset();
    setFormFieldsEnabled(state.type);
    syncOfficialUnitField();
    const labels = {
      articles: 'Tambah Berita',
      officials: 'Tambah Aparatur',
      events: 'Tambah Agenda',
    };
    els.formTitle.textContent = labels[state.type] || 'Tambah Data';
    els.submitBtn.textContent = 'Simpan';
    if (imageFieldSetters.articles) imageFieldSetters.articles('');
    if (imageFieldSetters.officials) imageFieldSetters.officials('');
    hideStatus(els.formStatus);
  }

  function setListTitle() {
    els.listTitle.textContent = 'Daftar ' + TYPE_LABELS[state.type];
  }

  function renderTable() {
    els.tableHead.replaceChildren();
    els.tableBody.replaceChildren();

    const headRow = document.createElement('tr');
    TABLE_COLUMNS[state.type].forEach((column) => {
      const th = document.createElement('th');
      th.textContent = column;
      headRow.appendChild(th);
    });
    els.tableHead.appendChild(headRow);

    state.records.forEach((record) => {
      const row = document.createElement('tr');
      if (state.type === 'articles') {
        let groups = [];
        try {
          groups = JSON.parse(record.filter_groups || '[]');
        } catch (error) {
          groups = [];
        }
        row.append(
          cell(record.id),
          cell(record.title),
          cell(record.published_at),
          cell(record.placement),
          cell(groups.join(', ')),
          cell(Number(record.is_published) === 1 ? 'Terbit' : 'Draft'),
          actionCell(record.id)
        );
      } else if (state.type === 'officials') {
        const positionLabel = ORG_POSITION_LABELS[orgPositionOf(record)] || '-';
        row.append(
          cell(record.id),
          cell(record.name),
          cell(record.role),
          cell(positionLabel),
          cell(record.unit),
          cell(record.photo),
          cell(record.sort_order),
          actionCell(record.id)
        );
      } else {
        row.append(
          cell(record.id),
          cell(record.event_date),
          cell(record.title),
          cell(record.category),
          cell(record.location),
          cell(record.event_time),
          actionCell(record.id)
        );
      }
      els.tableBody.appendChild(row);
    });

    if (!state.records.length) {
      const emptyRow = document.createElement('tr');
      const emptyCell = document.createElement('td');
      emptyCell.colSpan = TABLE_COLUMNS[state.type].length;
      emptyCell.textContent = 'Belum ada data.';
      emptyRow.appendChild(emptyCell);
      els.tableBody.appendChild(emptyRow);
    }
  }

  async function loadList() {
    hideStatus(els.listStatus);
    setListTitle();
    try {
      const result = await api('/api/admin/content?type=' + state.type);
      if (result.status === 401) {
        state.authenticated = false;
        applyAuthState();
        return;
      }
      if (!result.ok || !Array.isArray(result.data)) {
        showStatus(els.listStatus, (result.data && result.data.error) || 'Gagal memuat data.', 'error');
        return;
      }
      state.records = result.data;
      renderTable();
    } catch (error) {
      showStatus(els.listStatus, 'Gagal terhubung ke server.', 'error');
    }
  }

  function switchType(type) {
    state.type = type;
    els.tabs.querySelectorAll('.admin-tab').forEach((tab) => {
      tab.classList.toggle('active', tab.dataset.type === type);
    });
    const isGallery = type === 'gallery';
    els.formCard.classList.toggle('admin-hidden', isGallery);
    els.listCard.classList.toggle('admin-hidden', isGallery);
    els.galleryCard.classList.toggle('admin-hidden', !isGallery);
    if (isGallery) {
      hideGalleryEditForm();
      loadGallery();
      return;
    }
    resetForm();
    loadList();
  }

  function loadCurrent() {
    if (state.type === 'gallery') {
      loadGallery();
    } else {
      loadList();
    }
  }

  let confirmResolve = null;

  function confirmAction(message) {
    return new Promise((resolve) => {
      if (!els.confirmModal || !els.confirmText || !els.confirmOk || !els.confirmCancel) {
        resolve(window.confirm(message));
        return;
      }
      confirmResolve = resolve;
      els.confirmText.textContent = message;
      els.confirmModal.classList.remove('admin-hidden');
      els.confirmCancel.focus();
    });
  }

  function settleConfirm(answer) {
    if (!confirmResolve) return;
    const resolve = confirmResolve;
    confirmResolve = null;
    if (els.confirmModal) els.confirmModal.classList.add('admin-hidden');
    resolve(answer);
  }

  function fillForm(record) {
    els.form.reset();

    if (state.type === 'articles') {
      let groups = [];
      try {
        groups = JSON.parse(record.filter_groups || '[]');
      } catch (error) {
        groups = [];
      }
      els.form.elements.namedItem('title').value = record.title || '';
      els.form.elements.namedItem('category').value = record.category || '';
      els.form.elements.namedItem('badge').value = record.badge || '';
      els.form.elements.namedItem('author').value = record.author || '';
      els.form.elements.namedItem('published_at').value = record.published_at || '';
      els.form.elements.namedItem('placement').value = record.placement || 'info';
      els.form.elements.namedItem('excerpt').value = record.excerpt || '';
      els.form.querySelectorAll('input[name="filter_groups"]').forEach((checkbox) => {
        checkbox.checked = groups.includes(checkbox.value);
      });
      els.form.elements.namedItem('is_published').checked = Number(record.is_published) === 1;
    } else if (state.type === 'officials') {
      els.form.elements.namedItem('official_name').value = record.name || '';
      els.form.elements.namedItem('role').value = record.role || '';
      els.form.elements.namedItem('position').value = orgPositionOf(record);
      els.form.elements.namedItem('unit').value = record.unit || '';
      els.form.elements.namedItem('sort_order').value = record.sort_order;
      syncOfficialUnitField();
    } else {
      els.form.elements.namedItem('event_date').value = record.event_date || '';
      els.form.elements.namedItem('event_title').value = record.title || '';
      els.form.elements.namedItem('event_category').value = record.category || '';
      els.form.elements.namedItem('location').value = record.location || '';
      els.form.elements.namedItem('event_time').value = record.event_time || '';
      els.form.elements.namedItem('description').value = record.description || '';
    }

    if (state.type === 'articles' && imageFieldSetters.articles) {
      imageFieldSetters.articles(record.image || '');
    }
    if (state.type === 'officials' && imageFieldSetters.officials) {
      imageFieldSetters.officials(record.photo || '');
    }

    state.editingId = record.id;
    els.formTitle.textContent =
      'Edit ' + TYPE_LABELS[state.type] + ' #' + record.id;
    els.submitBtn.textContent = 'Perbarui';
  }

  function buildPayload() {
    if (state.type === 'articles') {
      return {
        title: els.form.elements.namedItem('title').value,
        category: els.form.elements.namedItem('category').value,
        badge: els.form.elements.namedItem('badge').value,
        author: els.form.elements.namedItem('author').value,
        published_at: els.form.elements.namedItem('published_at').value,
        placement: els.form.elements.namedItem('placement').value,
        excerpt: els.form.elements.namedItem('excerpt').value,
        filter_groups: Array.from(
          els.form.querySelectorAll('input[name="filter_groups"]:checked')
        ).map((checkbox) => checkbox.value),
        is_published: els.form.elements.namedItem('is_published').checked,
        image: els.form.elements.namedItem('image').value || null,
      };
    }

    if (state.type === 'officials') {
      const position = els.form.elements.namedItem('position').value;
      return {
        name: els.form.elements.namedItem('official_name').value,
        role: els.form.elements.namedItem('role').value,
        position: position,
        unit: position === 'kadus' ? els.form.elements.namedItem('unit').value : '',
        photo: els.form.elements.namedItem('photo').value,
        sort_order: Number(els.form.elements.namedItem('sort_order').value),
      };
    }

    return {
      event_date: els.form.elements.namedItem('event_date').value,
      title: els.form.elements.namedItem('event_title').value,
      category: els.form.elements.namedItem('event_category').value,
      location: els.form.elements.namedItem('location').value,
      event_time: els.form.elements.namedItem('event_time').value,
      description: els.form.elements.namedItem('description').value,
    };
  }

  async function handleSubmit(event) {
    event.preventDefault();
    hideStatus(els.formStatus);
    els.submitBtn.disabled = true;
    els.submitBtn.textContent = state.editingId ? 'Memperbarui...' : 'Menyimpan...';

    try {
      const payload = buildPayload();
      const url = state.editingId
        ? '/api/admin/content?type=' + state.type + '&id=' + state.editingId
        : '/api/admin/content?type=' + state.type;

      const result = await api(url, {
        method: state.editingId ? 'PUT' : 'POST',
        body: JSON.stringify(payload),
      });

      if (result.status === 401) {
        state.authenticated = false;
        applyAuthState();
        return;
      }
      if (result.status === 403) {
        await loadAuthStatus();
        showStatus(els.formStatus, 'Sesi/CSRF diperbarui. Silakan coba lagi.', 'error');
        return;
      }
      if (!result.ok) {
        showStatus(els.formStatus, (result.data && result.data.error) || 'Gagal menyimpan data.', 'error');
        return;
      }

      showStatus(els.formStatus, state.editingId ? 'Data diperbarui.' : 'Data ditambahkan.');
      resetForm();
      await loadList();
    } catch (error) {
      showStatus(els.formStatus, 'Gagal terhubung ke server.', 'error');
    } finally {
      els.submitBtn.disabled = false;
      els.submitBtn.textContent = state.editingId ? 'Perbarui' : 'Simpan';
    }
  }

  async function handleDelete(id) {
    const record = state.records.find((item) => Number(item.id) === id);
    const label = record ? (record.title || record.name || '') : '';
    const suffix = label ? ' "' + label + '"' : '';
    const ok = await confirmAction(
      'Hapus ' + (label ? '' : 'data ') + 'data #' + id + suffix + '? Tindakan ini tidak dapat dibatalkan.'
    );
    if (!ok) return;
    hideStatus(els.listStatus);
    try {
      const result = await api('/api/admin/content?type=' + state.type + '&id=' + id, {
        method: 'DELETE',
      });
      if (result.status === 401) {
        state.authenticated = false;
        applyAuthState();
        return;
      }
      if (!result.ok) {
        showStatus(els.listStatus, (result.data && result.data.error) || 'Gagal menghapus data.', 'error');
        return;
      }
      await loadList();
    } catch (error) {
      showStatus(els.listStatus, 'Gagal terhubung ke server.', 'error');
    }
  }

  const GALLERY_STATUS_LABELS = { draft: 'Draft', published: 'Terbit' };

  function formatBytes(bytes) {
    const value = Number(bytes) || 0;
    if (value < 1024) return value + ' B';
    if (value < 1024 * 1024) return Math.round(value / 1024) + ' KB';
    return (value / (1024 * 1024)).toFixed(1) + ' MB';
  }

  function renderQuota(usage) {
    if (!els.quotaFill || !els.quotaText) return;
    if (!usage) {
      els.quotaText.textContent = 'Kapasitas penyimpanan tidak tersedia.';
      return;
    }
    const percent = Math.max(0, Math.min(100, Number(usage.percent) || 0));
    els.quotaFill.style.width = percent + '%';
    els.quotaFill.classList.toggle('warn', Boolean(usage.warn) && !usage.blocked);
    els.quotaFill.classList.toggle('danger', Boolean(usage.blocked));
    let text =
      formatBytes(usage.bytes) + ' dari ' + formatBytes(usage.limit) + ' terpakai (' + usage.percent + '%)';
    if (usage.blocked) text += ' — unggahan diblokir, hapus foto lama.';
    else if (usage.warn) text += ' — kapasitas hampir penuh.';
    els.quotaText.textContent = text;
  }

  function filteredGallery() {
    const { status, category, query, sort } = state.galleryFilter;
    const q = query.trim().toLowerCase();
    const items = state.gallery.filter((item) => {
      if (status === 'draft' && Number(item.is_published) === 1) return false;
      if (status === 'published' && Number(item.is_published) !== 1) return false;
      if (category && item.category !== category) return false;
      if (q && !(item.title || '').toLowerCase().includes(q)) return false;
      return true;
    });

    if (sort === 'custom') return items;

    const direction = sort === 'oldest' ? 1 : -1;
    return items.slice().sort((a, b) => {
      const aTime = String(a.created_at || '');
      const bTime = String(b.created_at || '');
      if (aTime !== bTime) return aTime < bTime ? -direction : direction;
      return (a.id - b.id) * direction;
    });
  }

  function setGallerySortMode(mode) {
    const value = mode === 'oldest' || mode === 'custom' ? mode : 'newest';
    state.galleryFilter.sort = value;
    if (els.gallerySort) els.gallerySort.value = value;
  }

  function updateDraftNote() {
    if (!els.galleryDraftNote || !els.galleryDraftCount) return;
    const drafts = state.gallery.filter((item) => Number(item.is_published) !== 1).length;
    els.galleryDraftCount.textContent = String(drafts);
    els.galleryDraftNote.hidden = drafts === 0;
  }

  function updateBulkBar() {
    if (!els.galleryBulkBar || !els.galleryBulkCount) return;
    const count = state.gallerySelection.size;
    els.galleryBulkBar.hidden = count === 0;
    els.galleryBulkCount.textContent = String(count);
    if (els.galleryBulkPublish) {
      els.galleryBulkPublish.disabled = false;
    }
  }

  function clearGallerySelection() {
    state.gallerySelection.clear();
    updateBulkBar();
    els.galleryGrid
      ?.querySelectorAll('.admin-gcard.selected')
      .forEach((card) => card.classList.remove('selected'));
  }

  function galleryCard(item) {
    const published = Number(item.is_published) === 1;
    const card = document.createElement('article');
    card.className = 'admin-gcard' + (published ? ' is-published' : ' is-draft');
    card.dataset.id = String(item.id);
    card.draggable = true;

    const media = document.createElement('div');
    media.className = 'admin-gcard-media';

    const select = document.createElement('input');
    select.type = 'checkbox';
    select.className = 'admin-gcard-select';
    select.checked = state.gallerySelection.has(item.id);
    select.setAttribute('aria-label', 'Pilih foto ' + (item.title || item.id));
    select.addEventListener('click', (event) => event.stopPropagation());
    select.addEventListener('change', () => {
      if (select.checked) state.gallerySelection.add(item.id);
      else state.gallerySelection.delete(item.id);
      card.classList.toggle('selected', select.checked);
      updateBulkBar();
    });

    const thumb = document.createElement('img');
    thumb.className = 'admin-gcard-thumb';
    thumb.loading = 'lazy';
    thumb.alt = '';
    thumb.src = '/media/' + item.media_key;
    thumb.addEventListener('click', () => {
      if (typeof window.openLightbox === 'function') {
        window.openLightbox('/media/' + item.media_key, item.title || 'Galeri Desa', {
          icon: 'fa-solid fa-images',
          caption: [item.category, item.taken_at].filter(Boolean).join(' · '),
        });
      }
    });

    const statusBadge = document.createElement('span');
    statusBadge.className = 'admin-gcard-status ' + (published ? 'badge-published' : 'badge-draft');
    statusBadge.textContent = GALLERY_STATUS_LABELS[published ? 'published' : 'draft'];

    media.append(select, thumb, statusBadge);

    const body = document.createElement('div');
    body.className = 'admin-gcard-body';
    const title = document.createElement('strong');
    title.className = 'admin-gcard-title';
    title.textContent = item.title || '(tanpa judul)';
    const meta = document.createElement('span');
    meta.className = 'admin-gcard-meta';
    meta.textContent = [item.category || 'Tanpa kategori', item.taken_at].filter(Boolean).join(' · ');
    body.append(title, meta);

    const actions = document.createElement('div');
    actions.className = 'admin-gcard-actions';
    actions.setAttribute('role', 'group');

    function makeBtn(label, cls, handler, ariaLabel) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'admin-btn ' + cls;
      btn.textContent = label;
      if (ariaLabel) btn.setAttribute('aria-label', ariaLabel);
      btn.addEventListener('click', handler);
      return btn;
    }

    actions.append(
      makeBtn('Edit', 'admin-btn-ghost', () => showGalleryEditForm(item)),
      published
        ? makeBtn('Batal terbit', 'admin-btn-ghost', () => toggleGalleryPublish(item, false))
        : makeBtn('Terbitkan', 'admin-btn-primary', () => toggleGalleryPublish(item, true)),
      makeBtn('Hapus', 'admin-btn-danger', () => handleGalleryDelete(item.id))
    );

    const reorderWrap = document.createElement('div');
    reorderWrap.className = 'admin-gcard-reorder';
    reorderWrap.append(
      makeBtn('▲', 'admin-btn-ghost admin-reorder-btn', () => moveGalleryCard(item.id, -1), 'Naikkan urutan'),
      makeBtn('▼', 'admin-btn-ghost admin-reorder-btn', () => moveGalleryCard(item.id, 1), 'Turunkan urutan')
    );

    card.append(media, body, actions, reorderWrap);

    card.addEventListener('dragstart', (event) => handleGalleryDragStart(event, item.id));
    card.addEventListener('dragover', (event) => {
      event.preventDefault();
      card.classList.add('drag-over');
    });
    card.addEventListener('dragleave', () => card.classList.remove('drag-over'));
    card.addEventListener('dragend', () => {
      els.galleryGrid
        ?.querySelectorAll('.admin-gcard.drag-over')
        .forEach((el) => el.classList.remove('drag-over'));
    });
    card.addEventListener('drop', (event) => handleGalleryDrop(event, item.id));

    return card;
  }

  function renderGallery() {
    if (!els.galleryGrid) return;
    const items = filteredGallery();
    els.galleryGrid.replaceChildren();
    items.forEach((item) => els.galleryGrid.appendChild(galleryCard(item)));
    if (els.galleryEmptyState) els.galleryEmptyState.hidden = items.length > 0;
    updateDraftNote();
    updateBulkBar();
  }

  async function loadGallery() {
    hideStatus(els.galleryListStatus);
    try {
      const result = await api('/api/admin/gallery');
      if (result.status === 401) {
        state.authenticated = false;
        applyAuthState();
        return;
      }
      if (!result.ok || !result.data || !Array.isArray(result.data.items)) {
        showStatus(els.galleryListStatus, (result.data && result.data.error) || 'Gagal memuat galeri.', 'error');
        return;
      }
      state.gallery = result.data.items;
      state.galleryUsage = result.data.usage || null;
      renderQuota(state.galleryUsage);
      renderGallery();
    } catch (error) {
      console.error('loadGallery gagal:', error);
      showStatus(els.galleryListStatus, 'Gagal terhubung ke server.', 'error');
    }
  }

  const UPLOAD_ROW_LIFETIME_MS = 6000;
  let uploadStatusTimer = null;

  function dismissUploadRow(row) {
    if (!row || row.dataset.dismissed === '1') return;
    row.dataset.dismissed = '1';
    row.classList.add('is-leaving');
    setTimeout(() => row.remove(), 450);
  }

  function makeUploadRow(file, stateText) {
    const row = document.createElement('div');
    row.className = 'admin-upload-row';
    const preview = document.createElement('img');
    preview.className = 'admin-upload-thumb';
    preview.alt = '';
    const nameWrap = document.createElement('span');
    nameWrap.className = 'admin-upload-name';
    nameWrap.textContent = file.name;
    const stateLabel = document.createElement('span');
    stateLabel.className = 'admin-upload-state';
    stateLabel.textContent = stateText;
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'admin-upload-close';
    closeBtn.setAttribute('aria-label', 'Tutup notifikasi');
    closeBtn.textContent = '×';
    closeBtn.addEventListener('click', () => dismissUploadRow(row));
    row.append(preview, nameWrap, stateLabel, closeBtn);
    if (typeof URL.createObjectURL === 'function') {
      preview.src = URL.createObjectURL(file);
      preview.addEventListener('load', () => URL.revokeObjectURL(preview.src), { once: true });
    }
    return { row, stateLabel };
  }

  function scheduleUploadStatusHide() {
    if (uploadStatusTimer) clearTimeout(uploadStatusTimer);
    uploadStatusTimer = setTimeout(() => hideStatus(els.galleryUploadStatus), UPLOAD_ROW_LIFETIME_MS);
  }

  async function handleGalleryFiles(fileList) {
    const files = Array.from(fileList || []).filter((file) =>
      /^image\/(jpeg|png|webp)$/i.test(file.type)
    );
    if (!files.length) return;
    // Batch baru: hapus notifikasi batch sebelumnya agar tidak menumpuk.
    if (els.galleryUploadList) els.galleryUploadList.replaceChildren();
    if (uploadStatusTimer) clearTimeout(uploadStatusTimer);
    hideStatus(els.galleryUploadStatus);

    let failed = 0;
    for (const file of files) {
      const { row, stateLabel } = makeUploadRow(file, 'Mengompres... (' + formatBytes(file.size) + ')');
      els.galleryUploadList.appendChild(row);

      try {
        const uploaded = await uploadImage(file, 'gallery', { title: stripExtension(file.name) });
        const uploadedBytes = uploaded && uploaded.bytes ? uploaded.bytes : null;
        stateLabel.textContent =
          'Tersimpan sebagai draft' +
          (uploadedBytes ? ' \u00b7 ' + formatBytes(file.size) + ' \u2192 ' + formatBytes(uploadedBytes) : '');
        row.classList.add('is-done');
        setTimeout(() => dismissUploadRow(row), UPLOAD_ROW_LIFETIME_MS);
      } catch (error) {
        failed += 1;
        stateLabel.textContent = error.message || 'Gagal mengunggah.';
        row.classList.add('is-failed');
      }
    }

    await loadGallery();
    const saved = files.length - failed;
    const message = failed
      ? saved + ' foto tersimpan, ' + failed + ' gagal.'
      : files.length + ' foto tersimpan sebagai draft.';
    showStatus(els.galleryUploadStatus, message, failed ? 'error' : 'success');
    if (!failed) scheduleUploadStatusHide();
  }

  function hideGalleryEditForm() {
    state.galleryEditingId = null;
    if (els.galleryEditModal) els.galleryEditModal.classList.add('admin-hidden');
    els.galleryForm.reset();
    if (els.galleryModalPreview) {
      els.galleryModalPreview.removeAttribute('src');
      els.galleryModalPreview.hidden = true;
    }
    hideStatus(els.galleryFormStatus);
  }

  function showGalleryEditForm(item) {
    state.galleryEditingId = item.id;
    els.galleryForm.reset();
    els.galleryForm.elements.namedItem('gallery_title').value = item.title || '';
    els.galleryForm.elements.namedItem('gallery_category').value = item.category || '';
    els.galleryForm.elements.namedItem('gallery_taken_at').value = item.taken_at || '';
    els.galleryForm.elements.namedItem('gallery_sort_order').value = item.sort_order || 0;
    els.galleryForm.elements.namedItem('gallery_description').value = item.description || '';
    els.galleryForm.elements.namedItem('gallery_published').checked =
      Number(item.is_published) === 1;
    if (els.galleryModalPreview) {
      els.galleryModalPreview.src = '/media/' + item.media_key;
      els.galleryModalPreview.hidden = false;
    }
    if (els.galleryFormTitle) els.galleryFormTitle.textContent = 'Edit Foto #' + item.id;
    if (els.galleryEditModal) els.galleryEditModal.classList.remove('admin-hidden');
    hideStatus(els.galleryFormStatus);
  }

  async function handleGallerySubmit(event) {
    event.preventDefault();
    if (!state.galleryEditingId) return;
    hideStatus(els.galleryFormStatus);

    const published = els.galleryForm.elements.namedItem('gallery_published').checked;
    const category = els.galleryForm.elements.namedItem('gallery_category').value;
    if (published && !category) {
      showStatus(els.galleryFormStatus, 'Pilih kategori sebelum menerbitkan foto.', 'error');
      return;
    }

    const payload = {
      title: els.galleryForm.elements.namedItem('gallery_title').value,
      category: category || null,
      taken_at: els.galleryForm.elements.namedItem('gallery_taken_at').value || null,
      description: els.galleryForm.elements.namedItem('gallery_description').value,
      sort_order: Number(els.galleryForm.elements.namedItem('gallery_sort_order').value) || 0,
      is_published: published,
    };

    const id = state.galleryEditingId;
    els.gallerySaveBtn.disabled = true;
    els.gallerySaveBtn.textContent = 'Menyimpan...';
    try {
      const result = await api('/api/admin/gallery?id=' + id, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      if (result.status === 401) {
        state.authenticated = false;
        applyAuthState();
        return;
      }
      if (!result.ok) {
        showStatus(els.galleryFormStatus, (result.data && result.data.error) || 'Gagal menyimpan foto.', 'error');
        return;
      }
      hideGalleryEditForm();
      await loadGallery();
      showStatus(els.galleryListStatus, 'Foto #' + id + ' diperbarui.', 'success');
    } catch (error) {
      showStatus(els.galleryFormStatus, 'Gagal terhubung ke server.', 'error');
    } finally {
      els.gallerySaveBtn.disabled = false;
      els.gallerySaveBtn.textContent = 'Simpan';
    }
  }

  async function handleGalleryDelete(id) {
    if (!(await confirmAction('Hapus foto #' + id + ' beserta file aslinya? Tindakan ini tidak dapat dibatalkan.'))) {
      return;
    }
    hideStatus(els.galleryListStatus);
    try {
      const result = await api('/api/admin/gallery?id=' + id, { method: 'DELETE' });
      if (result.status === 401) {
        state.authenticated = false;
        applyAuthState();
        return;
      }
      if (!result.ok) {
        showStatus(els.galleryListStatus, (result.data && result.data.error) || 'Gagal menghapus foto.', 'error');
        return;
      }
      state.gallerySelection.delete(id);
      if (state.galleryEditingId === id) hideGalleryEditForm();
      await loadGallery();
      showStatus(els.galleryListStatus, 'Foto #' + id + ' dihapus.', 'success');
    } catch (error) {
      showStatus(els.galleryListStatus, 'Gagal terhubung ke server.', 'error');
    }
  }

  async function toggleGalleryPublish(item, publish) {
    const question = publish
      ? 'Terbitkan foto #' + item.id + (item.category ? ' (kategori: ' + item.category + ')?' : '? Tanpa kategori otomatis masuk Lainnya.')
      : 'Sembunyikan foto #' + item.id + ' dari halaman publik?';
    if (!(await confirmAction(question))) return;
    hideStatus(els.galleryListStatus);
    try {
      const result = await api('/api/admin/gallery?id=' + item.id, {
        method: 'PUT',
        body: JSON.stringify({
          title: item.title,
          category: item.category || null,
          taken_at: item.taken_at || null,
          description: item.description || '',
          sort_order: item.sort_order || 0,
          is_published: publish,
        }),
      });
      if (result.status === 401) {
        state.authenticated = false;
        applyAuthState();
        return;
      }
      if (!result.ok) {
        showStatus(els.galleryListStatus, (result.data && result.data.error) || 'Gagal memperbarui status.', 'error');
        return;
      }
      await loadGallery();
      const message = publish
        ? 'Foto #' + item.id + ' diterbitkan' + (item.category ? '.' : ' (kategori: Lainnya).')
        : 'Foto #' + item.id + ' disembunyikan.';
      showStatus(els.galleryListStatus, message, 'success');
    } catch (error) {
      showStatus(els.galleryListStatus, 'Gagal terhubung ke server.', 'error');
    }
  }

  async function bulkGalleryPublish() {
    const targets = state.gallery.filter(
      (item) => state.gallerySelection.has(item.id) && Number(item.is_published) !== 1
    );
    if (!targets.length) {
      clearGallerySelection();
      return;
    }
    if (!(await confirmAction('Terbitkan ' + targets.length + ' foto? Foto tanpa kategori otomatis masuk Lainnya.'))) {
      return;
    }
    hideStatus(els.galleryListStatus);
    let failed = 0;
    for (const item of targets) {
      try {
        const result = await api('/api/admin/gallery?id=' + item.id, {
          method: 'PUT',
          body: JSON.stringify({
            title: item.title,
            category: item.category || null,
            taken_at: item.taken_at || null,
            description: item.description || '',
            sort_order: item.sort_order || 0,
            is_published: true,
          }),
        });
        if (!result.ok) failed += 1;
      } catch (error) {
        failed += 1;
      }
    }
    clearGallerySelection();
    await loadGallery();
    let message = targets.length + ' foto diterbitkan (tanpa kategori masuk ke Lainnya).';
    if (failed) message = (targets.length - failed) + ' diterbitkan, ' + failed + ' gagal.';
    showStatus(els.galleryListStatus, message, failed ? 'error' : 'success');
  }

  async function bulkGalleryApplyCategory() {
    const category = els.galleryBulkCategory ? els.galleryBulkCategory.value : '';
    if (!category) {
      showStatus(els.galleryListStatus, 'Pilih kategori pada dropdown terlebih dahulu.', 'error');
      return;
    }
    const targets = state.gallery.filter((item) => state.gallerySelection.has(item.id));
    if (!targets.length) {
      clearGallerySelection();
      return;
    }
    if (!(await confirmAction('Terapkan kategori "' + category + '" ke ' + targets.length + ' foto terpilih?'))) {
      return;
    }
    hideStatus(els.galleryListStatus);
    let failed = 0;
    for (const item of targets) {
      try {
        const result = await api('/api/admin/gallery?id=' + item.id, {
          method: 'PUT',
          body: JSON.stringify({
            title: item.title,
            category,
            taken_at: item.taken_at || null,
            description: item.description || '',
            sort_order: item.sort_order || 0,
            is_published: Number(item.is_published) === 1,
          }),
        });
        if (!result.ok) failed += 1;
      } catch (error) {
        failed += 1;
      }
    }
    if (els.galleryBulkCategory) els.galleryBulkCategory.value = '';
    clearGallerySelection();
    await loadGallery();
    const message = failed
      ? (targets.length - failed) + ' kategori diterapkan, ' + failed + ' gagal.'
      : 'Kategori "' + category + '" diterapkan ke ' + targets.length + ' foto.';
    showStatus(els.galleryListStatus, message, failed ? 'error' : 'success');
  }

  async function bulkGalleryDelete() {
    const ids = Array.from(state.gallerySelection);
    if (!ids.length) return;
    if (!(await confirmAction('Hapus ' + ids.length + ' foto beserta file aslinya? Tindakan ini tidak dapat dibatalkan.'))) {
      return;
    }
    hideStatus(els.galleryListStatus);
    let failed = 0;
    for (const id of ids) {
      try {
        const result = await api('/api/admin/gallery?id=' + id, { method: 'DELETE' });
        if (!result.ok) failed += 1;
        else state.gallerySelection.delete(id);
      } catch (error) {
        failed += 1;
      }
    }
    clearGallerySelection();
    await loadGallery();
    const message = failed
      ? (ids.length - failed) + ' terhapus, ' + failed + ' gagal.'
      : ids.length + ' foto dihapus.';
    showStatus(els.galleryListStatus, message, failed ? 'error' : 'success');
  }

  function handleGalleryDragStart(event, id) {
    event.dataTransfer.setData('text/plain', String(id));
    event.dataTransfer.effectAllowed = 'move';
  }

  function handleGalleryDrop(event, targetId) {
    event.preventDefault();
    const sourceId = Number(event.dataTransfer.getData('text/plain'));
    if (!sourceId || sourceId === targetId) return;
    reorderGalleryLocal(sourceId, targetId);
  }

  function reorderGalleryLocal(sourceId, targetId) {
    const current = filteredGallery();
    const from = current.findIndex((item) => item.id === sourceId);
    const to = current.findIndex((item) => item.id === targetId);
    if (from === -1 || to === -1) return;
    const moved = current.splice(from, 1)[0];
    current.splice(to, 0, moved);

    const visibleIds = new Set(current.map((item) => item.id));
    const rest = state.gallery.filter((item) => !visibleIds.has(item.id));
    state.gallery = current.concat(rest);
    setGallerySortMode('custom');
    renderGallery();
    scheduleGalleryReorderPersist();
  }

  function moveGalleryCard(id, direction) {
    const current = filteredGallery();
    const index = current.findIndex((item) => item.id === id);
    const target = index + direction;
    if (index === -1 || target < 0 || target >= current.length) return;
    const moved = current.splice(index, 1)[0];
    current.splice(target, 0, moved);

    const visibleIds = new Set(current.map((item) => item.id));
    const rest = state.gallery.filter((item) => !visibleIds.has(item.id));
    state.gallery = current.concat(rest);
    setGallerySortMode('custom');
    renderGallery();
    scheduleGalleryReorderPersist();
  }

  function scheduleGalleryReorderPersist() {
    if (state.galleryReorderTimer) clearTimeout(state.galleryReorderTimer);
    state.galleryReorderTimer = setTimeout(persistGalleryOrder, 900);
  }

  async function persistGalleryOrder() {
    const order = state.gallery.map((item) => item.id);
    try {
      const result = await api('/api/admin/gallery?action=reorder', {
        method: 'POST',
        body: JSON.stringify({ order }),
      });
      if (result.status === 401) {
        state.authenticated = false;
        applyAuthState();
        return;
      }
      if (!result.ok) {
        showStatus(els.galleryListStatus, (result.data && result.data.error) || 'Gagal menyimpan urutan.', 'error');
        return;
      }
      showStatus(els.galleryListStatus, 'Urutan galeri tersimpan.', 'success');
    } catch (error) {
      showStatus(els.galleryListStatus, 'Gagal terhubung ke server.', 'error');
    }
  }

  function bindGalleryControls() {
    if (els.galleryStatusPills) {
      els.galleryStatusPills.querySelectorAll('.admin-pill').forEach((pill) => {
        pill.addEventListener('click', () => {
          els.galleryStatusPills
            .querySelectorAll('.admin-pill')
            .forEach((item) => item.classList.remove('active'));
          pill.classList.add('active');
          state.galleryFilter.status = pill.dataset.status || 'all';
          renderGallery();
        });
      });
    }
    if (els.galleryCategoryFilter) {
      els.galleryCategoryFilter.addEventListener('change', () => {
        state.galleryFilter.category = els.galleryCategoryFilter.value;
        renderGallery();
      });
    }
    if (els.gallerySearch) {
      els.gallerySearch.addEventListener('input', () => {
        state.galleryFilter.query = els.gallerySearch.value || '';
        renderGallery();
      });
    }
    if (els.gallerySort) {
      setGallerySortMode(els.gallerySort.value);
      els.gallerySort.addEventListener('change', () => {
        setGallerySortMode(els.gallerySort.value);
        renderGallery();
      });
    }
    if (els.galleryDraftNoteBtn) {
      els.galleryDraftNoteBtn.addEventListener('click', () => {
        const draftPill = els.galleryStatusPills?.querySelector('[data-status="draft"]');
        if (draftPill) draftPill.click();
      });
    }
    if (els.galleryBulkPublish) {
      els.galleryBulkPublish.addEventListener('click', bulkGalleryPublish);
    }
    if (els.galleryBulkApplyCategory) {
      els.galleryBulkApplyCategory.addEventListener('click', bulkGalleryApplyCategory);
    }
    if (els.galleryBulkDelete) {
      els.galleryBulkDelete.addEventListener('click', bulkGalleryDelete);
    }
    if (els.galleryBulkClear) {
      els.galleryBulkClear.addEventListener('click', clearGallerySelection);
    }
    if (els.galleryModalClose) {
      els.galleryModalClose.addEventListener('click', hideGalleryEditForm);
    }
    if (els.galleryEditModal) {
      els.galleryEditModal.addEventListener('click', (event) => {
        if (event.target === els.galleryEditModal) hideGalleryEditForm();
      });
    }
  }

  els.loginForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    hideStatus(els.loginStatus);
    const password = els.loginForm.elements.namedItem('password').value;
    try {
      const result = await api('/api/admin/auth', {
        method: 'POST',
        body: JSON.stringify({ password }),
      });
      if (!result.ok) {
        showStatus(els.loginStatus, (result.data && result.data.error) || 'Login gagal.', 'error');
        return;
      }
      els.loginForm.reset();
      state.authenticated = true;
      applyAuthState();
      await loadCurrent();
    } catch (error) {
      showStatus(els.loginStatus, 'Gagal terhubung ke server.', 'error');
    }
  });

  els.logoutBtn.addEventListener('click', async () => {
    if (!(await confirmAction('Keluar dari panel admin? Sesi loginmu akan diakhiri.'))) return;
    try {
      await api('/api/admin/auth', { method: 'DELETE' });
    } catch (error) {
      // ignore
    }
    state.authenticated = false;
    applyAuthState();
  });

  if (els.confirmOk) {
    els.confirmOk.addEventListener('click', () => settleConfirm(true));
  }
  if (els.confirmCancel) {
    els.confirmCancel.addEventListener('click', () => settleConfirm(false));
  }
  if (els.confirmModal) {
    els.confirmModal.addEventListener('click', (event) => {
      if (event.target === els.confirmModal) settleConfirm(false);
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && !els.confirmModal.classList.contains('admin-hidden')) {
        settleConfirm(false);
      }
    });
  }

  els.tabs.addEventListener('click', (event) => {
    const tab = event.target.closest('.admin-tab');
    if (!tab) return;
    switchType(tab.dataset.type);
  });

  els.resetBtn.addEventListener('click', resetForm);
  els.form.addEventListener('submit', handleSubmit);
  const officialPositionSelect = els.form.elements.namedItem('position');
  if (officialPositionSelect) {
    officialPositionSelect.addEventListener('change', syncOfficialUnitField);
  }

  els.tableBody.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-action]');
    if (!button) return;
    const id = Number(button.dataset.id);
    if (button.dataset.action === 'edit') {
      const record = state.records.find((item) => Number(item.id) === id);
      if (record) fillForm(record);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    if (button.dataset.action === 'delete') {
      handleDelete(id);
    }
  });

  if (els.galleryDropzone && els.galleryFileInput) {
    els.galleryDropzone.addEventListener('click', () => els.galleryFileInput.click());
    els.galleryDropzone.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        els.galleryFileInput.click();
      }
    });
    ['dragenter', 'dragover'].forEach((eventName) => {
      els.galleryDropzone.addEventListener(eventName, (event) => {
        event.preventDefault();
        els.galleryDropzone.classList.add('is-dragover');
      });
    });
    ['dragleave', 'dragend'].forEach((eventName) => {
      els.galleryDropzone.addEventListener(eventName, () =>
        els.galleryDropzone.classList.remove('is-dragover')
      );
    });
    els.galleryDropzone.addEventListener('drop', (event) => {
      event.preventDefault();
      els.galleryDropzone.classList.remove('is-dragover');
      handleGalleryFiles(event.dataTransfer && event.dataTransfer.files);
    });
    els.galleryFileInput.addEventListener('change', () => {
      const files = Array.from(els.galleryFileInput.files || []);
      els.galleryFileInput.value = '';
      handleGalleryFiles(files);
    });
  }

  if (els.galleryForm) {
    els.galleryForm.addEventListener('submit', handleGallerySubmit);
  }
  if (els.galleryCancelBtn) {
    els.galleryCancelBtn.addEventListener('click', hideGalleryEditForm);
  }
  bindGalleryControls();
  document.addEventListener('keydown', (event) => {
    if (
      event.key === 'Escape' &&
      els.galleryEditModal &&
      !els.galleryEditModal.classList.contains('admin-hidden')
    ) {
      hideGalleryEditForm();
    }
  });

  document.querySelectorAll('[data-image-field]').forEach(initImageField);

  loadAuthStatus();
})();

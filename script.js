/* =============================================================
   JobTrack — Application Logic
   All data is persisted in localStorage. No frameworks, no
   backend. Sections: Constants, Storage, Sample data, State,
   Rendering, Dashboard, Applications view, Form modal,
   Delete modal, Toasts, Theme, Navigation, Init.
   ============================================================= */

(() => {
  'use strict';

  /* ---------------------------------------------------------
     Constants
  --------------------------------------------------------- */
  const STORAGE_KEY = 'jobtrack.applications';
  const THEME_KEY = 'jobtrack.theme';
  const SETTINGS_KEY = 'jobtrack.settings';

  const STATUS_LIST = ['Applied', 'Interview', 'Selected', 'Rejected'];
  const STATUS_COLOR_VAR = {
    Applied: '--applied-fg',
    Interview: '--interview-fg',
    Selected: '--selected-fg',
    Rejected: '--rejected-fg'
  };

  /* ---------------------------------------------------------
     Storage helpers
  --------------------------------------------------------- */
  function loadApplications() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      console.error('Failed to read applications from storage', e);
      return null;
    }
  }

  function saveApplications(apps) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(apps));
    } catch (e) {
      console.error('Failed to save applications', e);
    }
  }

  /* ---------------------------------------------------------
     Sample data (only used on first launch)
  --------------------------------------------------------- */
  function buildSampleData() {
    const today = new Date();
    const daysAgo = (n) => {
      const d = new Date(today);
      d.setDate(d.getDate() - n);
      return d.toISOString().slice(0, 10);
    };

    return [
      { id: cryptoId(), company: 'Google', position: 'Frontend Developer', location: 'Bengaluru, India', date: daysAgo(2), jobType: 'Full-time', status: 'Interview', url: 'https://careers.google.com', notes: 'Recruiter call went well, technical round next week.', createdAt: Date.now() - 2 * 86400000 },
      { id: cryptoId(), company: 'Microsoft', position: 'Software Engineer', location: 'Hyderabad, India', date: daysAgo(5), jobType: 'Full-time', status: 'Applied', url: 'https://careers.microsoft.com', notes: '', createdAt: Date.now() - 5 * 86400000 },
      { id: cryptoId(), company: 'Amazon', position: 'Web Developer', location: 'Chennai, India', date: daysAgo(9), jobType: 'Full-time', status: 'Rejected', url: 'https://amazon.jobs', notes: 'Did not pass the OA.', createdAt: Date.now() - 9 * 86400000 },
      { id: cryptoId(), company: 'Infosys', position: 'UI Developer', location: 'Pune, India', date: daysAgo(12), jobType: 'Full-time', status: 'Selected', url: '', notes: 'Offer letter received!', createdAt: Date.now() - 12 * 86400000 },
      { id: cryptoId(), company: 'TCS', position: 'Junior Software Engineer', location: 'Remote', date: daysAgo(15), jobType: 'Contract', status: 'Applied', url: '', notes: '', createdAt: Date.now() - 15 * 86400000 },
      { id: cryptoId(), company: 'Accenture', position: 'Frontend Developer', location: 'Bengaluru, India', date: daysAgo(20), jobType: 'Internship', status: 'Interview', url: '', notes: 'Second interview scheduled.', createdAt: Date.now() - 20 * 86400000 },
      { id: cryptoId(), company: 'Deloitte', position: 'Software Engineer', location: 'Gurugram, India', date: daysAgo(24), jobType: 'Full-time', status: 'Rejected', url: '', notes: '', createdAt: Date.now() - 24 * 86400000 },
      { id: cryptoId(), company: 'Wipro', position: 'Web Developer', location: 'Remote', date: daysAgo(30), jobType: 'Freelance', status: 'Selected', url: '', notes: 'Accepted a 3-month contract.', createdAt: Date.now() - 30 * 86400000 }
    ];
  }

  function cryptoId() {
    return 'app_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 9);
  }

  /* ---------------------------------------------------------
     State
  --------------------------------------------------------- */
  let applications = loadApplications();
  if (!applications) {
    applications = buildSampleData();
    saveApplications(applications);
  }

  let deleteTargetId = null;
  let currentView = 'dashboard';

  /* ---------------------------------------------------------
     DOM references
  --------------------------------------------------------- */
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  const statsGrid = $('#statsGrid');
  const overviewBody = $('#overviewBody');
  const recentList = $('#recentList');

  const appsTableBody = $('#appsTableBody');
  const appsCards = $('#appsCards');
  const emptyState = $('#emptyState');
  const resultsCount = $('#resultsCount');

  const topSearch = $('#topSearch');
  const appsSearch = $('#appsSearch');
  const filterStatus = $('#filterStatus');
  const filterType = $('#filterType');
  const sortBy = $('#sortBy');

  const formModalOverlay = $('#formModalOverlay');
  const appForm = $('#appForm');
  const formModalTitle = $('#formModalTitle');
  const submitFormBtn = $('#submitFormBtn');

  const deleteModalOverlay = $('#deleteModalOverlay');

  const toastContainer = $('#toastContainer');

  /* ---------------------------------------------------------
     Utilities
  --------------------------------------------------------- */
  function escapeHtml(str) {
    return String(str ?? '').replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  function initials(name) {
    return (name || '?')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0].toUpperCase())
      .join('');
  }

  function formatDate(dateStr) {
    if (!dateStr) return '—';
    const d = new Date(dateStr + 'T00:00:00');
    if (isNaN(d)) return dateStr;
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }

  function badgeClass(status) {
    return 'badge badge-' + status.toLowerCase();
  }

  function statusCssVar(status) {
    return `var(${STATUS_COLOR_VAR[status] || '--applied-fg'})`;
  }

  /* ---------------------------------------------------------
     Stat computation
  --------------------------------------------------------- */
  function computeStats() {
    const total = applications.length;
    const counts = { Applied: 0, Interview: 0, Selected: 0, Rejected: 0 };
    applications.forEach((a) => { if (counts[a.status] !== undefined) counts[a.status]++; });
    return { total, counts };
  }

  /* ---------------------------------------------------------
     Render: Stat cards
  --------------------------------------------------------- */
  const STAT_DEFS = [
    { key: 'total', label: 'Total Applications', sub: 'All time', icon: 'total',
      svg: '<svg viewBox="0 0 24 24" fill="none"><rect x="3" y="3" width="7" height="9" rx="2" stroke="currentColor" stroke-width="1.8"/><rect x="14" y="3" width="7" height="5" rx="2" stroke="currentColor" stroke-width="1.8"/><rect x="14" y="12" width="7" height="9" rx="2" stroke="currentColor" stroke-width="1.8"/><rect x="3" y="16" width="7" height="5" rx="2" stroke="currentColor" stroke-width="1.8"/></svg>' },
    { key: 'Applied', label: 'Applied', sub: 'Awaiting response', icon: 'applied',
      svg: '<svg viewBox="0 0 24 24" fill="none"><path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>' },
    { key: 'Interview', label: 'Interviews', sub: 'In progress', icon: 'interview',
      svg: '<svg viewBox="0 0 24 24" fill="none"><path d="M8 10h.01M12 10h.01M16 10h.01M5 4h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H9l-4 4v-4H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>' },
    { key: 'Selected', label: 'Selected', sub: 'Offers received', icon: 'selected',
      svg: '<svg viewBox="0 0 24 24" fill="none"><path d="m5 13 4 4L19 7" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>' },
    { key: 'Rejected', label: 'Rejected', sub: 'Not selected', icon: 'rejected',
      svg: '<svg viewBox="0 0 24 24" fill="none"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/></svg>' }
  ];

  function renderStats() {
    const { total, counts } = computeStats();
    const values = { total, ...counts };

    statsGrid.innerHTML = STAT_DEFS.map((def) => `
      <div class="stat-card ${def.key === 'total' ? 'is-total' : ''}">
        <div class="stat-icon icon-${def.icon}">${def.svg}</div>
        <div class="stat-number">${values[def.key]}</div>
        <div class="stat-label">${def.label}</div>
        <div class="stat-sub">${def.sub}</div>
      </div>
    `).join('');
  }

  /* ---------------------------------------------------------
     Render: Overview (donut + legend)
  --------------------------------------------------------- */
  function renderOverview() {
    const { total, counts } = computeStats();

    if (total === 0) {
      overviewBody.innerHTML = `<p style="color:var(--text-faint); font-size:13px; text-align:center; padding:20px 0;">Add applications to see your status breakdown.</p>`;
      return;
    }

    // Build conic-gradient stops for the donut
    let cumulative = 0;
    const stops = STATUS_LIST.map((status) => {
      const value = counts[status];
      const pct = (value / total) * 100;
      const start = cumulative;
      cumulative += pct;
      return `${statusCssVar(status)} ${start}% ${cumulative}%`;
    }).join(', ');

    const legendRows = STATUS_LIST.map((status) => {
      const value = counts[status];
      const pct = total ? Math.round((value / total) * 100) : 0;
      return `
        <div class="legend-row">
          <span class="legend-dot" style="background:${statusCssVar(status)}"></span>
          <span class="legend-label">${status}</span>
          <div class="progress-track"><div class="progress-fill" style="width:${pct}%; background:${statusCssVar(status)}"></div></div>
          <span class="legend-value">${value}</span>
        </div>`;
    }).join('');

    overviewBody.innerHTML = `
      <div class="donut-wrap">
        <div class="donut" style="background: conic-gradient(${stops})"></div>
        <div class="donut-hole">
          <strong>${total}</strong>
          <span>Total</span>
        </div>
      </div>
      <div class="legend">${legendRows}</div>
    `;
  }

  /* ---------------------------------------------------------
     Render: Recent applications (dashboard)
  --------------------------------------------------------- */
  function renderRecent() {
    const recent = [...applications]
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
      .slice(0, 5);

    if (recent.length === 0) {
      recentList.innerHTML = `<p style="color:var(--text-faint); font-size:13px; padding:12px 4px;">No applications yet. Add your first one to see it here.</p>`;
      return;
    }

    recentList.innerHTML = recent.map((app) => `
      <div class="recent-item">
        <div class="recent-main">
          <span class="recent-logo">${initials(app.company)}</span>
          <div class="recent-titles">
            <div class="recent-company">${escapeHtml(app.company)}</div>
            <div class="recent-position">${escapeHtml(app.position)}</div>
          </div>
        </div>
        <span class="recent-meta recent-date">${formatDate(app.date)}</span>
        <span class="recent-meta recent-type">${escapeHtml(app.jobType)}</span>
        <span class="${badgeClass(app.status)}">${app.status}</span>
        <div class="recent-actions">
          <button class="row-btn" data-edit="${app.id}" aria-label="Edit ${escapeHtml(app.company)} application">
            <svg viewBox="0 0 24 24" fill="none"><path d="m16.5 3.5 4 4L8 20H4v-4L16.5 3.5Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>
          </button>
          <button class="row-btn danger" data-delete="${app.id}" aria-label="Delete ${escapeHtml(app.company)} application">
            <svg viewBox="0 0 24 24" fill="none"><path d="M4 7h16M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2m2 0-1 13a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2L6 7h12Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>
          </button>
        </div>
      </div>
    `).join('');
  }

  function renderDashboard() {
    renderStats();
    renderOverview();
    renderRecent();
  }

  /* ---------------------------------------------------------
     Applications view: filter, search, sort
  --------------------------------------------------------- */
  function getFilteredApplications() {
    const query = (appsSearch.value || '').trim().toLowerCase();
    const status = filterStatus.value;
    const type = filterType.value;
    const sort = sortBy.value;

    let list = applications.filter((app) => {
      const matchesQuery = !query ||
        app.company.toLowerCase().includes(query) ||
        app.position.toLowerCase().includes(query) ||
        (app.location || '').toLowerCase().includes(query);
      const matchesStatus = status === 'all' || app.status === status;
      const matchesType = type === 'all' || app.jobType === type;
      return matchesQuery && matchesStatus && matchesType;
    });

    list.sort((a, b) => {
      switch (sort) {
        case 'oldest': return new Date(a.date) - new Date(b.date) || a.createdAt - b.createdAt;
        case 'az': return a.company.localeCompare(b.company);
        case 'za': return b.company.localeCompare(a.company);
        case 'newest':
        default: return new Date(b.date) - new Date(a.date) || b.createdAt - a.createdAt;
      }
    });

    return list;
  }

  function renderApplicationsView() {
    const list = getFilteredApplications();

    resultsCount.textContent = applications.length === 0
      ? ''
      : `Showing ${list.length} of ${applications.length} application${applications.length === 1 ? '' : 's'}`;

    if (applications.length === 0) {
      appsTableBody.innerHTML = '';
      appsCards.innerHTML = '';
      emptyState.hidden = false;
      $('.table-wrap').style.display = 'none';
      appsCards.style.display = 'none';
      return;
    }

    emptyState.hidden = true;
    $('.table-wrap').style.display = '';
    appsCards.style.display = '';

    if (list.length === 0) {
      appsTableBody.innerHTML = `<tr><td colspan="7" style="text-align:center; color:var(--text-faint); padding:32px;">No applications match your search or filters.</td></tr>`;
      appsCards.innerHTML = `<p style="text-align:center; color:var(--text-faint); font-size:13px; padding:24px;">No applications match your search or filters.</p>`;
      return;
    }

    appsTableBody.innerHTML = list.map((app) => `
      <tr>
        <td>
          <div class="cell-company">
            <span class="recent-logo">${initials(app.company)}</span>
            ${escapeHtml(app.company)}
          </div>
        </td>
        <td>${escapeHtml(app.position)}</td>
        <td class="cell-muted">${escapeHtml(app.location) || '—'}</td>
        <td class="cell-muted">${formatDate(app.date)}</td>
        <td class="cell-muted">${escapeHtml(app.jobType)}</td>
        <td><span class="${badgeClass(app.status)}">${app.status}</span></td>
        <td>
          <div class="cell-actions">
            <button class="row-btn" data-edit="${app.id}" aria-label="Edit ${escapeHtml(app.company)} application">
              <svg viewBox="0 0 24 24" fill="none"><path d="m16.5 3.5 4 4L8 20H4v-4L16.5 3.5Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>
            </button>
            <button class="row-btn danger" data-delete="${app.id}" aria-label="Delete ${escapeHtml(app.company)} application">
              <svg viewBox="0 0 24 24" fill="none"><path d="M4 7h16M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2m2 0-1 13a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2L6 7h12Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>
            </button>
          </div>
        </td>
      </tr>
    `).join('');

    appsCards.innerHTML = list.map((app) => `
      <div class="app-card">
        <div class="app-card-top">
          <div class="app-card-company">
            <span class="recent-logo">${initials(app.company)}</span>
            <div>
              <h4>${escapeHtml(app.company)}</h4>
              <p>${escapeHtml(app.position)}</p>
            </div>
          </div>
          <span class="${badgeClass(app.status)}">${app.status}</span>
        </div>
        <div class="app-card-meta">
          <div><strong>Location</strong>${escapeHtml(app.location) || '—'}</div>
          <div><strong>Date Applied</strong>${formatDate(app.date)}</div>
          <div><strong>Job Type</strong>${escapeHtml(app.jobType)}</div>
        </div>
        <div class="app-card-actions">
          <button class="row-btn" data-edit="${app.id}"><svg viewBox="0 0 24 24" fill="none"><path d="m16.5 3.5 4 4L8 20H4v-4L16.5 3.5Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg> Edit</button>
          <button class="row-btn danger" data-delete="${app.id}"><svg viewBox="0 0 24 24" fill="none"><path d="M4 7h16M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2m2 0-1 13a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2L6 7h12Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg> Delete</button>
        </div>
      </div>
    `).join('');
  }

  /* ---------------------------------------------------------
     Render everything that depends on `applications`
  --------------------------------------------------------- */
  function renderAll() {
    renderDashboard();
    renderApplicationsView();
  }

  /* ---------------------------------------------------------
     Row action delegation (edit / delete), shared by
     dashboard recent list, table, and mobile cards
  --------------------------------------------------------- */
  document.addEventListener('click', (e) => {
    const editBtn = e.target.closest('[data-edit]');
    const deleteBtn = e.target.closest('[data-delete]');
    if (editBtn) openFormModal(editBtn.dataset.edit);
    if (deleteBtn) openDeleteModal(deleteBtn.dataset.delete);
  });

  /* ---------------------------------------------------------
     Form modal: add / edit
  --------------------------------------------------------- */
  const fields = {
    id: $('#appId'),
    company: $('#fCompany'),
    position: $('#fPosition'),
    location: $('#fLocation'),
    date: $('#fDate'),
    jobType: $('#fJobType'),
    status: $('#fStatus'),
    url: $('#fUrl'),
    notes: $('#fNotes')
  };

  function openFormModal(editId) {
    clearFormErrors();
    if (editId) {
      const app = applications.find((a) => a.id === editId);
      if (!app) return;
      formModalTitle.textContent = 'Edit Application';
      submitFormBtn.textContent = 'Save Changes';
      fields.id.value = app.id;
      fields.company.value = app.company;
      fields.position.value = app.position;
      fields.location.value = app.location || '';
      fields.date.value = app.date;
      fields.jobType.value = app.jobType;
      fields.status.value = app.status;
      fields.url.value = app.url || '';
      fields.notes.value = app.notes || '';
    } else {
      formModalTitle.textContent = 'Add Application';
      submitFormBtn.textContent = 'Add Application';
      appForm.reset();
      fields.id.value = '';
      fields.jobType.value = 'Full-time';
      // default the date to today for convenience
      fields.date.value = new Date().toISOString().slice(0, 10);
    }
    formModalOverlay.hidden = false;
    document.body.style.overflow = 'hidden';
    setTimeout(() => fields.company.focus(), 50);
  }

  function closeFormModal() {
    formModalOverlay.hidden = true;
    document.body.style.overflow = '';
  }

  function clearFormErrors() {
    ['fCompany', 'fPosition', 'fDate', 'fStatus'].forEach((id) => {
      $('#err-' + id).textContent = '';
      $('#' + id).closest('.field').classList.remove('has-error');
    });
  }

  function setFieldError(id, message) {
    $('#err-' + id).textContent = message;
    $('#' + id).closest('.field').classList.add('has-error');
  }

  function validateForm() {
    clearFormErrors();
    let valid = true;
    if (!fields.company.value.trim()) { setFieldError('fCompany', 'Company name is required.'); valid = false; }
    if (!fields.position.value.trim()) { setFieldError('fPosition', 'Job position is required.'); valid = false; }
    if (!fields.date.value) { setFieldError('fDate', 'Application date is required.'); valid = false; }
    if (!fields.status.value) { setFieldError('fStatus', 'Status is required.'); valid = false; }
    return valid;
  }

  appForm.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!validateForm()) {
      showToast('Please fix the highlighted fields.', 'error');
      return;
    }

    const isEdit = !!fields.id.value;
    const payload = {
      company: fields.company.value.trim(),
      position: fields.position.value.trim(),
      location: fields.location.value.trim(),
      date: fields.date.value,
      jobType: fields.jobType.value,
      status: fields.status.value,
      url: fields.url.value.trim(),
      notes: fields.notes.value.trim()
    };

    if (isEdit) {
      const idx = applications.findIndex((a) => a.id === fields.id.value);
      if (idx !== -1) applications[idx] = { ...applications[idx], ...payload };
      showToast('Application updated successfully.', 'success');
    } else {
      applications.unshift({ id: cryptoId(), createdAt: Date.now(), ...payload });
      showToast('Application added successfully.', 'success');
    }

    saveApplications(applications);
    renderAll();
    closeFormModal();
  });

  $('#formModalClose').addEventListener('click', closeFormModal);
  $('#cancelFormBtn').addEventListener('click', closeFormModal);
  formModalOverlay.addEventListener('click', (e) => { if (e.target === formModalOverlay) closeFormModal(); });

  $$('[data-action="add-application"]').forEach((btn) => {
    btn.addEventListener('click', () => openFormModal(null));
  });

  /* ---------------------------------------------------------
     Delete modal
  --------------------------------------------------------- */
  function openDeleteModal(id) {
    deleteTargetId = id;
    deleteModalOverlay.hidden = false;
    document.body.style.overflow = 'hidden';
  }

  function closeDeleteModal() {
    deleteModalOverlay.hidden = true;
    document.body.style.overflow = '';
    deleteTargetId = null;
  }

  $('#cancelDeleteBtn').addEventListener('click', closeDeleteModal);
  deleteModalOverlay.addEventListener('click', (e) => { if (e.target === deleteModalOverlay) closeDeleteModal(); });

  $('#confirmDeleteBtn').addEventListener('click', () => {
    if (!deleteTargetId) return;
    applications = applications.filter((a) => a.id !== deleteTargetId);
    saveApplications(applications);
    renderAll();
    showToast('Application deleted successfully.', 'success');
    closeDeleteModal();
  });

  /* ---------------------------------------------------------
     Escape key closes any open modal
  --------------------------------------------------------- */
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!formModalOverlay.hidden) closeFormModal();
      if (!deleteModalOverlay.hidden) closeDeleteModal();
    }
  });

  /* ---------------------------------------------------------
     Toasts
  --------------------------------------------------------- */
  const successIcon = '<svg class="toast-icon" viewBox="0 0 24 24" fill="none" style="color:var(--selected-fg)"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="1.7"/><path d="m8.5 12.5 2.5 2.5 5-5.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const errorIcon = '<svg class="toast-icon" viewBox="0 0 24 24" fill="none" style="color:var(--rejected-fg)"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="1.7"/><path d="M12 8v5M12 16h.01" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';

  function showToast(message, type = 'success') {
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `${type === 'error' ? errorIcon : successIcon}<span>${escapeHtml(message)}</span>`;
    toastContainer.appendChild(toast);
    setTimeout(() => {
      toast.classList.add('leaving');
      setTimeout(() => toast.remove(), 260);
    }, 3200);
  }

  /* ---------------------------------------------------------
     Search / filter / sort listeners
  --------------------------------------------------------- */
  function syncSearchInputs(value) {
    topSearch.value = value;
    appsSearch.value = value;
  }

  topSearch.addEventListener('input', () => {
    syncSearchInputs(topSearch.value);
    if (currentView !== 'applications') switchView('applications');
    renderApplicationsView();
  });
  appsSearch.addEventListener('input', () => {
    syncSearchInputs(appsSearch.value);
    renderApplicationsView();
  });
  filterStatus.addEventListener('change', renderApplicationsView);
  filterType.addEventListener('change', renderApplicationsView);
  sortBy.addEventListener('change', renderApplicationsView);

  /* ---------------------------------------------------------
     Navigation / view switching
  --------------------------------------------------------- */
  const viewTitles = { dashboard: 'Dashboard', applications: 'Applications', settings: 'Settings' };

  function switchView(view) {
    currentView = view;
    $$('.view').forEach((el) => { el.hidden = el.dataset.viewPanel !== view; });
    $$('.nav-item[data-view]').forEach((el) => {
      el.classList.toggle('is-active', el.dataset.view === view);
    });
    $('#pageTitle').textContent = viewTitles[view] || 'Dashboard';
    if (view === 'applications') renderApplicationsView();
    closeSidebarMobile();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  $$('.nav-item[data-view]').forEach((btn) => {
    btn.addEventListener('click', () => switchView(btn.dataset.view));
  });
  $('.link-btn[data-view]')?.addEventListener('click', () => switchView('applications'));

  /* ---------------------------------------------------------
     Mobile sidebar toggle
  --------------------------------------------------------- */
  const sidebar = $('#sidebar');
  const mobileOverlay = $('#mobileOverlay');

  function openSidebarMobile() {
    sidebar.classList.add('is-open');
    mobileOverlay.classList.add('is-open');
  }
  function closeSidebarMobile() {
    sidebar.classList.remove('is-open');
    mobileOverlay.classList.remove('is-open');
  }

  $('#menuBtn').addEventListener('click', openSidebarMobile);
  $('#sidebarClose').addEventListener('click', closeSidebarMobile);
  mobileOverlay.addEventListener('click', closeSidebarMobile);

  /* ---------------------------------------------------------
     Theme (light / dark) — persisted in localStorage
  --------------------------------------------------------- */
  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem(THEME_KEY, theme);
    $$('.theme-card').forEach((card) => {
      card.classList.toggle('is-active', card.dataset.theme === theme);
    });
  }

  $$('.theme-card').forEach((card) => {
    card.addEventListener('click', () => applyTheme(card.dataset.theme));
  });

  function initTheme() {
    const saved = localStorage.getItem(THEME_KEY);
    const preferred = saved || (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    applyTheme(preferred);
  }

  /* ---------------------------------------------------------
     Settings: profile + preferences persistence
  --------------------------------------------------------- */
  function loadSettings() {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function saveSettings(settings) {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  }

  function initSettings() {
    const settings = loadSettings();
    if (settings) {
      if (settings.name) $('#settingsName').value = settings.name;
      if (settings.email) $('#settingsEmail').value = settings.email;
      if (settings.title) $('#settingsTitle').value = settings.title;
      if (typeof settings.emailNotifs === 'boolean') $('#toggleEmail').checked = settings.emailNotifs;
      if (typeof settings.compact === 'boolean') $('#toggleCompact').checked = settings.compact;
    }
  }

  $('#saveProfileBtn').addEventListener('click', () => {
    saveSettings({
      name: $('#settingsName').value.trim(),
      email: $('#settingsEmail').value.trim(),
      title: $('#settingsTitle').value.trim(),
      emailNotifs: $('#toggleEmail').checked,
      compact: $('#toggleCompact').checked
    });
    showToast('Profile saved successfully.', 'success');
  });

  $('#toggleEmail').addEventListener('change', () => {
    const settings = loadSettings() || {};
    settings.emailNotifs = $('#toggleEmail').checked;
    saveSettings(settings);
  });

  $('#toggleCompact').addEventListener('change', () => {
    const settings = loadSettings() || {};
    settings.compact = $('#toggleCompact').checked;
    saveSettings(settings);
    document.body.classList.toggle('compact-view', $('#toggleCompact').checked);
  });

  /* ---------------------------------------------------------
     Init
  --------------------------------------------------------- */
  function init() {
    initTheme();
    initSettings();
    renderAll();
    switchView('dashboard');
  }

  document.addEventListener('DOMContentLoaded', init);
})();

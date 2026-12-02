(function () {
  'use strict';

  const CONTENT_URL = '/api/content';

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function icon(classes) {
    const node = document.createElement('i');
    node.className = classes;
    return node;
  }

  function formatIdDate(dateString) {
    const [year, month, day] = dateString.split('-').map(Number);
    return new Date(year, month - 1, day).toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  }

  function badgeClass(badge) {
    if (badge === 'Agenda') return 'info';
    if (badge === 'Kesehatan') return 'success';
    return '';
  }

  function renderError(container, message) {
    if (!container) return;
    container.replaceChildren();
    const notice = el('p', 'news-empty-state', message);
    container.appendChild(notice);
  }

  function renderHomeNews(articles) {
    const grid = document.getElementById('homeNewsGrid');
    if (!grid) return;
    const items = articles.filter((a) => a.placement === 'home').slice(0, 3);
    grid.replaceChildren();

    if (!items.length) {
      renderError(grid, 'Belum ada berita untuk ditampilkan.');
      return;
    }

    items.forEach((article) => {
      const card = el('article', 'news-card');
      const badge = el('div', 'news-badge', article.badge || 'Berita');
      const body = el('div', 'news-content');
      const date = el('span', 'news-date');
      date.appendChild(icon('fa-regular fa-calendar'));
      date.appendChild(document.createTextNode(' ' + formatIdDate(article.published_at)));
      const title = el('h3', null, article.title);
      const excerpt = el('p', null, article.excerpt);
      const link = el('a', 'read-more', 'Selengkapnya →');
      link.href = '/informasi';

      body.append(date, title, excerpt, link);
      card.append(badge, body);
      grid.appendChild(card);
    });
  }

  function renderNewsList(articles, filter) {
    const list = document.getElementById('newsList');
    if (!list) return;

    const infoArticles = articles.filter((a) => a.placement === 'info');
    let items = infoArticles;
    if (filter !== 'all') {
      items = infoArticles.filter((a) => (a.filter_groups || []).includes(filter));
    }
    list.replaceChildren();

    if (!items.length) {
      renderError(list, 'Belum ada berita untuk kategori ini.');
      return;
    }

    items.forEach((article) => {
      const card = el('article', 'news-card-horizontal');
      const badge = el('div', 'news-card-badge ' + badgeClass(article.badge), article.badge || 'Berita');
      const body = el('div', 'news-card-body');
      const date = el('span', 'news-date');
      date.appendChild(icon('fa-regular fa-calendar'));
      date.appendChild(document.createTextNode(' ' + formatIdDate(article.published_at)));
      const title = el('h2', null, article.title);
      const excerpt = el('p', null, article.excerpt);

      const meta = el('div', 'news-meta');
      if (article.author) {
        const author = el('span');
        author.appendChild(icon('fa-solid fa-user'));
        author.appendChild(document.createTextNode(' Oleh: ' + article.author));
        meta.appendChild(author);
      }
      if (article.category) {
        const category = el('span');
        category.appendChild(icon('fa-solid fa-tag'));
        category.appendChild(document.createTextNode(' ' + article.category));
        meta.appendChild(category);
      }

      body.append(date, title, excerpt, meta);
      card.append(badge, body);
      list.appendChild(card);
    });
  }

  function bindNewsFilterPills(articles) {
    const wrap = document.getElementById('newsFilterPills');
    if (!wrap) return;
    const pills = wrap.querySelectorAll('.pill');
    pills.forEach((pill) => {
      pill.addEventListener('click', () => {
        pills.forEach((item) => item.classList.remove('active'));
        pill.classList.add('active');
        renderNewsList(articles, pill.dataset.filter || 'all');
      });
    });
  }

  const ORG_TIER_ORDER = [1, 2, 3, 6, 4, 5];
  const ORG_POSITION_TIERS = {
    kades: 1,
    sekdes: 2,
    kasiPemerintahan: 3,
    kasiKesejahteraan: 3,
    kasiPelayanan: 3,
    kaurTu: 4,
    kaurKeuangan: 4,
    kaurPerencanaan: 4,
    kadus: 5,
    staff: 6,
  };
  const ORG_KASI_KEYS = ['kasiPemerintahan', 'kasiKesejahteraan', 'kasiPelayanan'];
  const ORG_KAUR_KEYS = ['kaurTu', 'kaurKeuangan', 'kaurPerencanaan'];

  function buildOrgEdges(nodeKeys) {
    const present = new Set(nodeKeys);
    const has = (key) => present.has(key);
    const kadusKeys = nodeKeys.filter((key) => key.indexOf('kadus') === 0);
    const staffKeys = nodeKeys.filter((key) => key.indexOf('staff') === 0);
    const edges = [];
    const seen = new Set();

    const add = (from, to, type) => {
      if (!from || !to || from === to || !has(from) || !has(to)) return;
      const id = from + '|' + to + '|' + type;
      if (seen.has(id)) return;
      seen.add(id);
      edges.push({ from: from, to: to, type: type });
    };

    add('kades', 'sekdes', 'command');
    ORG_KAUR_KEYS.forEach((key) => add('sekdes', key, 'command'));
    kadusKeys.forEach((key) => add('kades', key, 'command'));
    staffKeys.forEach((key) => add('kasiPelayanan', key, 'command'));

    ORG_KASI_KEYS.forEach((key) => add('kades', key, 'coordination'));
    ORG_KASI_KEYS.forEach((from) => {
      kadusKeys.forEach((key) => add(from, key, 'coordination'));
    });
    staffKeys.forEach((key) => add('kasiPelayanan', key, 'coordination'));

    return edges;
  }

  let orgLinesState = null;

  function normalizeOrgText(value) {
    return String(value || '')
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .trim();
  }

  function orgTierOf(official) {
    const position = String(official.position || '');
    if (ORG_POSITION_TIERS[position]) return ORG_POSITION_TIERS[position];
    return Number(official.tier) || 0;
  }

  function orgDusunSuffix(unit) {
    return String(unit || '')
      .replace(/dusun/gi, '')
      .replace(/[^a-zA-Z]/g, '');
  }

  function orgGridRowClass(count) {
    const cols = Math.min(Math.max(count, 1), 6);
    const row = el('div', 'org-row-grid');
    row.style.setProperty('--org-cols', String(cols));
    return row;
  }

  function orgNodeKey(official) {
    const position = String(official.position || '');
    if (ORG_POSITION_TIERS[position]) {
      if (position === 'kadus') {
        const suffix = orgDusunSuffix(official.unit);
        if (!suffix) return 'kadus';
        return 'kadus' + suffix.charAt(0).toUpperCase() + suffix.slice(1);
      }
      return position;
    }

    const tier = Number(official.tier);
    if (tier === 1) return 'kades';
    if (tier === 2) return 'sekdes';
    if (tier === 6) return 'staff';

    const role = normalizeOrgText(official.role);

    if (tier === 3) {
      if (role.indexOf('pemerintahan') !== -1) return 'kasiPemerintahan';
      if (role.indexOf('kesejahteraan') !== -1) return 'kasiKesejahteraan';
      if (role.indexOf('pelayanan') !== -1) return 'kasiPelayanan';
    }
    if (tier === 4) {
      if (role.indexOf('tata usaha') !== -1 || /(^|\s)tu(\s|$)/.test(role)) return 'kaurTu';
      if (role.indexOf('keuangan') !== -1) return 'kaurKeuangan';
      if (role.indexOf('perencanaan') !== -1) return 'kaurPerencanaan';
    }
    if (tier === 5) {
      const suffix = orgDusunSuffix(official.unit);
      if (suffix) return 'kadus' + suffix.charAt(0).toUpperCase() + suffix.slice(1);
    }
    return '';
  }

  function renderOfficials(officials) {
    const wrapper = document.getElementById('orgStructure');
    if (!wrapper) return;
    wrapper.replaceChildren();

    const usedKeys = new Set();

    ORG_TIER_ORDER.forEach((tier) => {
      const members = officials.filter((o) => orgTierOf(o) === tier);
      if (!members.length) return;

      const block = el('div', 'org-tier-block');
      let row;
      if (tier <= 2) {
        row = el('div', 'org-row-flex row-center');
      } else if (tier === 6 && members.length === 1) {
        row = el('div', 'org-row-grid grid-3 org-staff-row');
        row.style.setProperty('--org-cols', '3');
      } else if (members.length === 1) {
        row = el('div', 'org-row-flex row-center');
      } else {
        row = orgGridRowClass(members.length);
      }

      members.forEach((official) => {
        const card = el('article', 'team-card team-spotlight-card');
        if (tier === 6) card.classList.add('org-staff-card');

        const baseKey = orgNodeKey(official);
        if (baseKey) {
          let nodeKey = baseKey;
          let counter = 2;
          while (usedKeys.has(nodeKey)) {
            nodeKey = baseKey + counter;
            counter += 1;
          }
          usedKeys.add(nodeKey);
          card.dataset.orgNode = nodeKey;
          card.tabIndex = 0;
        }
        card.dataset.orgTier = String(tier);

        const avatarWrap = el('div', 'avatar-photo-wrap');
        const img = document.createElement('img');
        img.src = official.photo;
        img.alt = 'Foto ' + official.name;
        img.className = 'avatar-photo';
        avatarWrap.appendChild(img);

        const body = el('div', 'team-card__body');
        const name = el('h3', 'team-name', official.name);
        const role = el('span', 'role', official.role);
        body.append(name, role);

        if (official.unit) {
          const unit = el('small', 'org-unit', official.unit);
          body.appendChild(unit);
        }

        card.append(avatarWrap, body);
        row.appendChild(card);
      });

      block.appendChild(row);
      wrapper.appendChild(block);
    });

    setupOrgLines(wrapper);
  }

  function teardownOrgLines() {
    if (!orgLinesState) return;
    const state = orgLinesState;
    if (state.ro) state.ro.disconnect();
    if (state.controller) state.controller.abort();
    if (state.raf) cancelAnimationFrame(state.raf);
    orgLinesState = null;
  }

  function setupOrgLines(wrapper) {
    teardownOrgLines();

    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('class', 'org-lines');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');

    const commandGroup = document.createElementNS(ns, 'g');
    commandGroup.setAttribute('class', 'org-edge-group org-edge-group--command');
    const coordinationGroup = document.createElementNS(ns, 'g');
    coordinationGroup.setAttribute('class', 'org-edge-group org-edge-group--coordination');
    const focusGroup = document.createElementNS(ns, 'g');
    focusGroup.setAttribute('class', 'org-edge-group org-edge-group--focus');
    svg.append(commandGroup, coordinationGroup, focusGroup);

    wrapper.insertBefore(svg, wrapper.firstChild);
    wrapper.dataset.orgLinesVersion = '0';

    const controller = new AbortController();
    const state = {
      wrapper: wrapper,
      svg: svg,
      groups: { command: commandGroup, coordination: coordinationGroup, focus: focusGroup },
      controller: controller,
      ro: null,
      raf: 0,
      version: 0,
      lastSig: '',
      hoverNode: '',
      paths: [],
      schedule: null,
    };
    orgLinesState = state;

    const schedule = () => {
      if (state.raf) return;
      state.raf = requestAnimationFrame(() => {
        state.raf = 0;
        drawOrgLines(state);
      });
    };
    state.schedule = schedule;

    if (typeof ResizeObserver !== 'undefined') {
      state.ro = new ResizeObserver(schedule);
      state.ro.observe(wrapper);
      wrapper.querySelectorAll('.org-row-flex, .org-row-grid').forEach((row) => {
        state.ro.observe(row);
      });
      wrapper.querySelectorAll('[data-org-node]').forEach((card) => {
        state.ro.observe(card);
      });
    }

    window.addEventListener('resize', schedule, { signal: controller.signal });
    const mobileQuery = window.matchMedia('(max-width: 992px)');
    const clearHoverOnMobile = () => {
      if (mobileQuery.matches) setOrgHover(state, '');
    };
    if (mobileQuery.addEventListener) {
      mobileQuery.addEventListener('change', clearHoverOnMobile, { signal: controller.signal });
    }
    wrapper.addEventListener('transitionend', schedule, { signal: controller.signal });
    wrapper.addEventListener('pointerover', (event) => handleOrgPointer(state, event, true), {
      signal: controller.signal,
    });
    wrapper.addEventListener('pointerout', (event) => handleOrgPointer(state, event, false), {
      signal: controller.signal,
    });
    wrapper.addEventListener('focusin', (event) => handleOrgPointer(state, event, true), {
      signal: controller.signal,
    });
    wrapper.addEventListener('focusout', (event) => handleOrgPointer(state, event, false), {
      signal: controller.signal,
    });
    wrapper.querySelectorAll('img').forEach((img) => {
      if (!img.complete) img.addEventListener('load', schedule, { signal: controller.signal });
    });
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(schedule).catch(() => {});
    }

    schedule();
  }

  function isOrgMobileViewport() {
    return Boolean(
      typeof window !== 'undefined' &&
        window.matchMedia &&
        window.matchMedia('(max-width: 992px)').matches
    );
  }

  function handleOrgPointer(state, event, entering) {
    if (isOrgMobileViewport()) {
      if (state.hoverNode) setOrgHover(state, '');
      return;
    }

    const target = event.target;
    const card = target && target.closest ? target.closest('[data-org-node]') : null;

    if (!card || !state.wrapper.contains(card)) {
      if (!entering) setOrgHover(state, '');
      return;
    }
    if (!entering) {
      const related = event.relatedTarget;
      if (related && card.contains(related)) return;
      if (state.hoverNode === card.dataset.orgNode) setOrgHover(state, '');
      return;
    }
    setOrgHover(state, card.dataset.orgNode || '');
  }

  function setOrgHover(state, nodeKey) {
    if (state.hoverNode === nodeKey) return;
    state.hoverNode = nodeKey;
    applyOrgHover(state);
  }

  function applyOrgHover(state) {
    const nodeKey = state.hoverNode;
    const active = Boolean(nodeKey);
    state.svg.classList.toggle('has-related', active);

    state.paths.forEach((item) => {
      const related = active && (item.from === nodeKey || item.to === nodeKey);
      item.element.classList.toggle('is-related', related);
    });

    const relatedNodes = new Set();
    if (active) {
      relatedNodes.add(nodeKey);
      state.paths.forEach((item) => {
        if (item.from === nodeKey) relatedNodes.add(item.to);
        if (item.to === nodeKey) relatedNodes.add(item.from);
      });
    }

    state.wrapper.querySelectorAll('[data-org-node]').forEach((card) => {
      const key = card.dataset.orgNode;
      card.classList.toggle('is-org-related', active && relatedNodes.has(key));
      card.classList.toggle('is-org-dimmed', active && !relatedNodes.has(key));
    });

    const focusGroup = state.groups.focus;
    if (!focusGroup) return;
    focusGroup.replaceChildren();
    if (!active) return;

    const ns = state.svg.namespaceURI;
    const spans = { left: [], right: [] };
    state.paths.forEach((item) => {
      if (!item.bypass || !item.railSide) return;
      if (item.from !== nodeKey && item.to !== nodeKey) return;
      const start = Math.min(item.exitY, item.entryY);
      const end = Math.max(item.exitY, item.entryY);
      if (!(end > start + 0.5)) return;
      (spans[item.railSide] = spans[item.railSide] || []).push({
        type: item.type,
        railX: item.railX,
        start: start,
        end: end,
        from: item.from,
        to: item.to,
      });
    });

    ['left', 'right'].forEach((side) => {
      const items = spans[side];
      if (!items || !items.length) return;

      const merged = [];
      items
        .slice()
        .sort((a, b) => a.start - b.start)
        .forEach((item) => {
          const last = merged[merged.length - 1];
          if (last && item.start <= last.end + 0.5) {
            last.end = Math.max(last.end, item.end);
            return;
          }
          merged.push({ start: item.start, end: item.end, type: item.type, railX: item.railX, from: item.from, to: item.to });
        });

      merged.forEach((segment) => {
        const path = document.createElementNS(ns, 'path');
        path.setAttribute(
          'd',
          'M ' +
            roundCoord(segment.railX) +
            ' ' +
            roundCoord(segment.start) +
            ' V ' +
            roundCoord(segment.end)
        );
        path.setAttribute(
          'class',
          'org-line org-line--' + segment.type + ' org-line--rail-focus is-related'
        );
        path.setAttribute('data-rail-focus', 'true');
        path.setAttribute('data-rail-side', side);
        path.setAttribute('data-rail-x', String(roundCoord(segment.railX)));
        path.setAttribute('data-from', segment.from);
        path.setAttribute('data-to', segment.to);
        focusGroup.appendChild(path);
      });
    });
  }

  function clampValue(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function roundCoord(value) {
    return Math.round(value * 10) / 10;
  }

  function centeredOffset(index, total) {
    if (total <= 1) return 0;
    const raw = (index - (total - 1) / 2) * 4;
    return clampValue(raw, -10, 10);
  }

  function drawOrgLines(state) {
    const wrapper = state.wrapper;
    if (!wrapper.isConnected) return;

    const base = wrapper.getBoundingClientRect();
    const width = Math.max(1, wrapper.clientWidth);
    const height = Math.max(1, wrapper.clientHeight);
    if (!width || !height) return;

    const rows = Array.from(wrapper.querySelectorAll('.org-row-flex, .org-row-grid')).map((row) => {
      const rect = row.getBoundingClientRect();
      return {
        element: row,
        top: rect.top - base.top,
        bottom: rect.bottom - base.top,
        height: rect.height,
      };
    });
    if (!rows.length) return;

    const nodes = {};
    wrapper.querySelectorAll('[data-org-node]').forEach((card) => {
      const key = card.dataset.orgNode;
      if (!key || nodes[key]) return;
      const rect = card.getBoundingClientRect();
      const row = card.closest('.org-row-flex, .org-row-grid');
      const rowIndex = rows.findIndex((item) => item.element === row);
      if (rowIndex === -1) return;
      nodes[key] = {
        key: key,
        left: rect.left - base.left,
        right: rect.right - base.left,
        top: rect.top - base.top,
        bottom: rect.bottom - base.top,
        width: rect.width,
        centerX: rect.left - base.left + rect.width / 2,
        rowIndex: rowIndex,
      };
    });

    const signature = [
      width,
      height,
      rows.map((row) => row.top.toFixed(1) + ':' + row.height.toFixed(1)).join(','),
      Object.keys(nodes)
        .sort()
        .map((key) => {
          const node = nodes[key];
          return (
            key +
            ':' +
            node.left.toFixed(1) +
            ':' +
            node.top.toFixed(1) +
            ':' +
            node.width.toFixed(1)
          );
        })
        .join(','),
    ].join('|');

    if (signature === state.lastSig && state.version > 0) return;

    const nodeKeys = Object.keys(nodes).sort();
    const edges = buildOrgEdges(nodeKeys).filter(
      (edge) => nodes[edge.from] && nodes[edge.to] && nodes[edge.to].rowIndex > nodes[edge.from].rowIndex
    );

    state.groups.command.replaceChildren();
    state.groups.coordination.replaceChildren();
    state.paths = [];

    if (!edges.length) {
      state.lastSig = signature;
      state.version += 1;
      wrapper.dataset.orgLinesVersion = String(state.version);
      applyOrgHover(state);
      return;
    }

    const pairCount = {};
    const byFrom = {};
    const byTo = {};

    edges.forEach((edge) => {
      const pairKey = edge.from + '|' + edge.to;
      pairCount[pairKey] = (pairCount[pairKey] || 0) + 1;
      (byFrom[edge.from] = byFrom[edge.from] || []).push(edge);
      (byTo[edge.to] = byTo[edge.to] || []).push(edge);
    });

    edges.forEach((edge) => {
      edge.bypass = nodes[edge.to].rowIndex - nodes[edge.from].rowIndex > 1;
      edge.railSide = edge.type === 'command' ? 'right' : 'left';

      const duplicate = pairCount[edge.from + '|' + edge.to] > 1;
      if (duplicate) {
        const offset = edge.type === 'command' ? -4 : 4;
        edge.fromDx = offset;
        edge.toDx = offset;
      } else if (!edge.bypass) {
        edge.fromDx = 0;
        edge.toDx = 0;
      } else {
        edge.fromDx = centeredOffset(byFrom[edge.from].indexOf(edge), byFrom[edge.from].length);
        edge.toDx = centeredOffset(byTo[edge.to].indexOf(edge), byTo[edge.to].length);
      }
    });

    const computed = window.getComputedStyle(wrapper);
    const padLeft = parseFloat(computed.paddingLeft) || 0;
    const padRight = parseFloat(computed.paddingRight) || 0;
    const railX = {
      left: Math.max(10, padLeft * 0.55),
      right: width - Math.max(10, padRight * 0.55),
    };
    const typeOffset = { command: -2.5, coordination: 2.5 };

    const gapMid = (gapIndex, type) => {
      const gapTop = rows[gapIndex].bottom;
      const gapBottom = rows[gapIndex + 1] ? rows[gapIndex + 1].top : gapTop + 16;
      const center = (gapTop + gapBottom) / 2 + typeOffset[type];
      return clampValue(center, gapTop + 3, Math.max(gapTop + 3, gapBottom - 3));
    };

    edges.forEach((edge) => {
      if (!edge.bypass) return;
      const from = nodes[edge.from];
      const to = nodes[edge.to];
      edge.exitGap = from.rowIndex;
      edge.entryGap = to.rowIndex - 1;
      edge.exitY = gapMid(edge.exitGap, edge.type);
      edge.entryY = gapMid(edge.entryGap, edge.type);
      edge.railX = railX[edge.railSide];
      edge.startX = clampValue(from.centerX + edge.fromDx, from.left + 10, from.right - 10);
      edge.endX = clampValue(to.centerX + edge.toDx, to.left + 10, to.right - 10);
    });

    const ns = 'http://www.w3.org/2000/svg';
    state.svg.setAttribute('viewBox', '0 0 ' + width + ' ' + height);
    state.svg.setAttribute('width', String(width));
    state.svg.setAttribute('height', String(height));

    const makePath = (d, type, extraClass) => {
      const path = document.createElementNS(ns, 'path');
      path.setAttribute('d', d);
      path.setAttribute(
        'class',
        'org-line org-line--' + type + (extraClass ? ' ' + extraClass : '')
      );
      return path;
    };

    const groupFor = (type) => (type === 'command' ? state.groups.command : state.groups.coordination);

    ['left', 'right'].forEach((side) => {
      const items = edges.filter((edge) => edge.bypass && edge.railSide === side);
      if (!items.length) return;
      const type = side === 'left' ? 'coordination' : 'command';
      const yStart = Math.min.apply(null, items.map((edge) => edge.exitY));
      const yEnd = Math.max.apply(null, items.map((edge) => edge.entryY));
      if (yEnd <= yStart + 1) return;

      const trunk = makePath(
        'M ' +
          roundCoord(railX[side]) +
          ' ' +
          roundCoord(yStart) +
          ' V ' +
          roundCoord(yEnd),
        type,
        'org-line--trunk'
      );
      trunk.setAttribute('data-rail-side', side);
      trunk.setAttribute('data-rail-x', String(roundCoord(railX[side])));
      groupFor(type).appendChild(trunk);
    });

    edges.forEach((edge) => {
      const from = nodes[edge.from];
      const to = nodes[edge.to];
      const startX = clampValue(from.centerX + edge.fromDx, from.left + 10, from.right - 10);
      const endX = clampValue(to.centerX + edge.toDx, to.left + 10, to.right - 10);

      let d;
      if (!edge.bypass) {
        d =
          'M ' +
          roundCoord(startX) +
          ' ' +
          roundCoord(from.bottom) +
          ' L ' +
          roundCoord(endX) +
          ' ' +
          roundCoord(to.top);
      } else {
        d =
          'M ' +
          roundCoord(startX) +
          ' ' +
          roundCoord(from.bottom) +
          ' V ' +
          roundCoord(edge.exitY) +
          ' H ' +
          roundCoord(edge.railX) +
          ' M ' +
          roundCoord(edge.railX) +
          ' ' +
          roundCoord(edge.entryY) +
          ' H ' +
          roundCoord(endX) +
          ' V ' +
          roundCoord(to.top);
      }

      const path = makePath(d, edge.type, null);
      path.setAttribute('data-edge-type', edge.type);
      path.setAttribute('data-from', edge.from);
      path.setAttribute('data-to', edge.to);
      path.setAttribute('data-start-x', String(roundCoord(startX)));
      path.setAttribute('data-end-x', String(roundCoord(endX)));
      if (edge.bypass) {
        path.setAttribute('data-rail-side', edge.railSide);
        path.setAttribute('data-rail-x', String(roundCoord(edge.railX)));
        path.setAttribute('data-exit-gap', String(edge.exitGap));
        path.setAttribute('data-exit-y', String(roundCoord(edge.exitY)));
        path.setAttribute('data-entry-gap', String(edge.entryGap));
        path.setAttribute('data-entry-y', String(roundCoord(edge.entryY)));
      }

      groupFor(edge.type).appendChild(path);
      state.paths.push({
        element: path,
        from: edge.from,
        to: edge.to,
        type: edge.type,
        bypass: edge.bypass,
        railSide: edge.railSide,
        railX: edge.railX,
        exitY: edge.exitY,
        entryY: edge.entryY,
      });
    });

    state.lastSig = signature;
    state.version += 1;
    wrapper.dataset.orgLinesVersion = String(state.version);
    applyOrgHover(state);
  }
  const GALLERY_URL = '/api/gallery';
  const GALLERY_PAGE_SIZE = 24;
  const GALLERY_SEARCH_DEBOUNCE_MS = 300;
  const galleryState = {
    category: null,
    query: '',
    sort: 'newest',
    offset: 0,
    total: 0,
    loading: false,
    count: 0,
    requestSeq: 0,
    controller: null,
    debounceTimer: null,
  };

  function galleryDownloadUrl(item) {
    const base = item.download_key ? '/media/' + item.download_key : '/media/' + item.media_key;
    return base + '?download=1&name=' + encodeURIComponent(item.title || 'foto-desa');
  }

  function galleryEmptyMessage() {
    if (galleryState.query) {
      return 'Tidak ada foto dengan nama file "' + galleryState.query + '".';
    }
    return 'Belum ada foto yang dipublikasikan.';
  }

  function updateGalleryFooter() {
    const moreBtn = document.getElementById('galleryLoadMore');
    const empty = document.getElementById('galleryEmpty');
    const hasMore = galleryState.count < galleryState.total;
    if (moreBtn) {
      moreBtn.hidden = !hasMore;
      moreBtn.disabled = false;
      moreBtn.textContent = 'Muat Lebih Banyak';
    }
    if (empty) {
      empty.textContent = galleryEmptyMessage();
      empty.hidden = galleryState.count > 0;
    }
  }

  function renderGalleryItems(items, append) {
    const grid = document.getElementById('galleryGrid');
    if (!grid) return;
    if (!append) grid.replaceChildren();

    items.forEach((item) => {
      const card = document.createElement('figure');
      card.className = 'gallery-card';

      const media = document.createElement('button');
      media.type = 'button';
      media.className = 'gallery-card-media';
      media.setAttribute('aria-label', 'Lihat foto: ' + (item.title || 'kegiatan desa'));
      const img = document.createElement('img');
      img.src = '/media/' + item.media_key;
      img.alt = item.title || 'Foto kegiatan desa';
      img.loading = 'lazy';
      if (item.width) img.width = item.width;
      if (item.height) img.height = item.height;
      media.appendChild(img);
      media.addEventListener('click', () => {
        if (typeof window.openLightbox !== 'function') return;
        const metaParts = [item.category, item.taken_at ? formatIdDate(item.taken_at) : null]
          .filter(Boolean)
          .join(' · ');
        window.openLightbox('/media/' + item.media_key, item.title || 'Galeri Desa', {
          icon: 'fa-solid fa-images',
          downloadUrl: galleryDownloadUrl(item),
          downloadName: item.title || 'foto-desa',
          caption: item.description || metaParts,
        });
      });

      const caption = document.createElement('figcaption');
      const title = el('strong', 'gallery-card-title', item.title);
      const meta = el('span', 'gallery-card-meta', [
        item.category,
        item.taken_at ? formatIdDate(item.taken_at) : null,
      ]
        .filter(Boolean)
        .join(' · '));
      const download = document.createElement('a');
      download.className = 'gallery-card-download';
      download.href = galleryDownloadUrl(item);
      download.setAttribute('download', item.title || 'foto-desa');
      download.appendChild(icon('fa-solid fa-download'));
      download.appendChild(document.createTextNode(' Unduh'));
      caption.append(title, meta, download);

      card.append(media, caption);
      grid.appendChild(card);
    });
  }

  async function loadGalleryPage(reset) {
    const grid = document.getElementById('galleryGrid');
    if (!grid) return;
    if (!reset && galleryState.loading) return;

    if (reset) {
      galleryState.offset = 0;
      galleryState.count = 0;
      if (galleryState.controller) galleryState.controller.abort();
      galleryState.controller = typeof AbortController === 'function' ? new AbortController() : null;
    }

    const seq = ++galleryState.requestSeq;
    galleryState.loading = true;
    const moreBtn = document.getElementById('galleryLoadMore');
    if (moreBtn) {
      moreBtn.disabled = true;
      moreBtn.textContent = 'Memuat...';
    }
    try {
      const params = new URLSearchParams({
        limit: String(GALLERY_PAGE_SIZE),
        offset: String(galleryState.offset),
        sort: galleryState.sort,
      });
      if (galleryState.category) params.set('category', galleryState.category);
      if (galleryState.query) params.set('q', galleryState.query);
      const response = await fetch(GALLERY_URL + '?' + params.toString(), {
        headers: { Accept: 'application/json' },
        signal: reset && galleryState.controller ? galleryState.controller.signal : undefined,
      });
      if (seq !== galleryState.requestSeq) return;
      if (!response.ok) throw new Error('HTTP ' + response.status);
      const data = await response.json();
      if (seq !== galleryState.requestSeq) return;
      const items = Array.isArray(data.items) ? data.items : [];
      renderGalleryItems(items, !reset);
      galleryState.count += items.length;
      galleryState.total = Number(data.total) || 0;
      galleryState.offset = galleryState.count;
      updateGalleryFooter();
    } catch (error) {
      if (seq !== galleryState.requestSeq) return;
      if (error && error.name === 'AbortError') return;
      renderError(grid, 'Gagal memuat galeri.');
    } finally {
      if (seq === galleryState.requestSeq) {
        galleryState.loading = false;
        updateGalleryFooter();
      }
    }
  }

  function bindGalleryFilters() {
    const wrap = document.getElementById('galleryFilterPills');
    if (!wrap) return;
    wrap.querySelectorAll('.pill').forEach((pill) => {
      pill.addEventListener('click', () => {
        wrap.querySelectorAll('.pill').forEach((item) => item.classList.remove('active'));
        pill.classList.add('active');
        const value = pill.dataset.galleryFilter || 'all';
        galleryState.category = value === 'all' ? null : value;
        loadGalleryPage(true);
      });
    });
  }

  function bindGallerySearchAndSort() {
    const search = document.getElementById('gallerySearch');
    if (search) {
      search.addEventListener('input', () => {
        galleryState.query = search.value.trim();
        if (galleryState.debounceTimer) clearTimeout(galleryState.debounceTimer);
        galleryState.debounceTimer = setTimeout(() => loadGalleryPage(true), GALLERY_SEARCH_DEBOUNCE_MS);
      });
    }

    const sort = document.getElementById('gallerySort');
    if (sort) {
      galleryState.sort = sort.value === 'oldest' ? 'oldest' : 'newest';
      sort.addEventListener('change', () => {
        galleryState.sort = sort.value === 'oldest' ? 'oldest' : 'newest';
        loadGalleryPage(true);
      });
    }
  }

  function initGallery() {
    if (!document.getElementById('galleryGrid')) return;
    bindGalleryFilters();
    bindGallerySearchAndSort();
    const moreBtn = document.getElementById('galleryLoadMore');
    if (moreBtn) moreBtn.addEventListener('click', () => loadGalleryPage(false));
    loadGalleryPage(true);
  }

  async function loadContent() {
    const needsContent =
      document.getElementById('homeNewsGrid') ||
      document.getElementById('newsList') ||
      document.getElementById('orgStructure');
    if (!needsContent) return;

    try {
      const response = await fetch(CONTENT_URL, { headers: { Accept: 'application/json' } });
      if (!response.ok) throw new Error('HTTP ' + response.status);
      const data = await response.json();

      const articles = Array.isArray(data.articles) ? data.articles : [];
      const officials = Array.isArray(data.officials) ? data.officials : [];
      const events = Array.isArray(data.events) ? data.events : [];

      window.__villageContent = data;
      document.documentElement.dataset.contentLoaded = 'true';

      renderHomeNews(articles);
      renderNewsList(articles, 'all');
      bindNewsFilterPills(articles);
      renderOfficials(officials);
      window.__villageEvents = events;
      document.dispatchEvent(new CustomEvent('village:content', { detail: data }));
    } catch (error) {
      renderError(document.getElementById('homeNewsGrid'), 'Gagal memuat berita.');
      renderError(document.getElementById('newsList'), 'Gagal memuat berita.');
      renderError(document.getElementById('orgStructure'), 'Gagal memuat struktur organisasi.');
      document.documentElement.dataset.contentLoaded = 'error';
    }
  }

  function boot() {
    loadContent();
    initGallery();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();

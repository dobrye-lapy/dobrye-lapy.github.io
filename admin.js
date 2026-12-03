/* =========================================================
   «Добрые лапы» — админ-панель (демо, localStorage)
   ========================================================= */
(() => {
  'use strict';

  const S = window.DLStore;
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const esc = S.escapeHtml;
  const icon = (id) => `<svg class="icon" aria-hidden="true"><use href="#${id}"/></svg>`;
  const norm = (s) => String(s || '').toLowerCase().replace(/ё/g, 'е');

  let data = S.load();
  let current = 'dashboard';
  let flashId = null;

  const ROUTES = {
    dashboard: 'Дашборд',
    pets: 'Питомцы',
    applications: 'Заявки «Хочу забрать домой»',
    campaigns: 'Сборы',
    news: 'Новости',
    stories: 'Истории пристройства',
    volunteers: 'Волонтёры',
  };

  const filters = {
    pets: { q: '', species: '', status: '' },
    applications: { q: '', status: '' },
    campaigns: { q: '', published: '' },
    news: { q: '', category: '', published: '' },
    stories: { q: '', published: '' },
    volunteers: { q: '', direction: '', status: '' },
  };

  /* =========================================================
     Хранилище, уведомления
     ========================================================= */
  function persist() {
    try {
      S.save(data);
      return true;
    } catch (e) {
      toast('Не удалось сохранить: хранилище браузера переполнено. Попробуйте фото меньшего размера.', { type: 'error' });
      return false;
    }
  }

  const toastBox = $('#toasts');
  function toast(message, { type = 'success', actionLabel, onAction, duration = 4500 } = {}) {
    const el = document.createElement('div');
    el.className = `toast toast--${type}`;
    el.setAttribute('role', type === 'error' ? 'alert' : 'status');
    el.innerHTML = `${icon(type === 'error' ? 'i-alert' : 'i-check')}<span class="toast__text">${esc(message)}</span>`;
    let timer;
    const remove = () => {
      clearTimeout(timer);
      el.classList.add('is-leaving');
      setTimeout(() => el.remove(), 250);
    };
    if (actionLabel && onAction) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'toast__action';
      btn.textContent = actionLabel;
      btn.addEventListener('click', () => { remove(); onAction(); });
      el.appendChild(btn);
      duration = Math.max(duration, 7000);
      // Пауза таймера, пока пользователь взаимодействует с уведомлением
      el.addEventListener('mouseenter', () => clearTimeout(timer));
      el.addEventListener('focusin', () => clearTimeout(timer));
      el.addEventListener('mouseleave', () => { timer = setTimeout(remove, 3000); });
    }
    toastBox.appendChild(el);
    timer = setTimeout(remove, duration);
  }

  /* Фото с заглушкой */
  document.addEventListener('error', (e) => {
    const img = e.target;
    if (img.tagName === 'IMG' && img.dataset.fallback !== undefined && !img.dataset.failed) {
      img.dataset.failed = '1';
      img.src = S.fallbackPhoto(img.dataset.fallback);
    }
  }, true);
  const imgAttrs = (src, label) => `src="${esc(src || S.fallbackPhoto(label))}" data-fallback="${esc(label)}"`;

  /* =========================================================
     Навигация и боковое меню
     ========================================================= */
  const sidebar = $('#sidebar');
  const backdrop = $('#sidebarBackdrop');
  const burger = $('#burger');
  const mobileQuery = window.matchMedia('(max-width: 960px)');

  function setSidebar(open) {
    sidebar.classList.toggle('is-open', open);
    backdrop.hidden = !open;
    burger.setAttribute('aria-expanded', String(open));
    if (open) $('.side-link[aria-current="page"]', sidebar)?.focus();
  }
  burger.addEventListener('click', () => setSidebar(true));
  $('#sidebarClose').addEventListener('click', () => { setSidebar(false); burger.focus(); });
  backdrop.addEventListener('click', () => setSidebar(false));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && sidebar.classList.contains('is-open')) {
      setSidebar(false);
      burger.focus();
    }
  });
  mobileQuery.addEventListener('change', () => setSidebar(false));

  function route() {
    const r = location.hash.slice(1);
    current = ROUTES[r] ? r : 'dashboard';
    $$('[data-panel]').forEach((p) => { p.hidden = p.dataset.panel !== current; });
    $$('.side-link').forEach((a) => {
      if (a.dataset.route === current) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    $('#pageTitle').textContent = ROUTES[current];
    document.title = `${ROUTES[current]} — Админ-панель (демо) · Добрые лапы`;
    if (mobileQuery.matches) setSidebar(false);
    render(current);
  }
  window.addEventListener('hashchange', () => {
    route();
    window.scrollTo(0, 0);
    $('#pageTitle').focus({ preventScroll: true });
  });

  /* =========================================================
     Общие помощники рендера
     ========================================================= */
  function statusSelect(coll, id, value, map, label, extraClass = '') {
    return `<select class="status-select is-${esc(value)} ${extraClass}" data-coll="${coll}" data-id="${esc(id)}" aria-label="${esc(label)}">
      ${Object.entries(map).map(([k, v]) => `<option value="${k}" ${k === value ? 'selected' : ''}>${esc(v)}</option>`).join('')}
    </select>`;
  }
  const badge = (cls, text) => `<span class="badge is-${cls}">${esc(text)}</span>`;
  const pubBadge = (published) => badge(published ? 'published' : 'draft', published ? 'Опубликовано' : 'Черновик');

  function emptyState(title, text, iconId = 'i-search') {
    return `<div class="empty"><span class="empty__icon">${icon(iconId)}</span><p class="empty__title">${esc(title)}</p><p>${esc(text)}</p></div>`;
  }

  function setCount(coll, shown, total) {
    const el = document.getElementById(`${coll}Count`);
    if (!el) return;
    const active = Object.values(filters[coll]).some(Boolean);
    el.textContent = active ? `Показано ${shown} из ${total}` : `Всего: ${total}`;
  }

  const actBtn = (act, coll, id, iconId, label, danger = false) =>
    `<button class="icon-btn ${danger ? 'icon-btn--danger' : ''}" type="button" data-act="${act}" data-coll="${coll}" data-id="${esc(id)}" aria-label="${esc(label)}" title="${esc(label.split(':')[0])}">${icon(iconId)}</button>`;

  const flashCls = (id) => (id === flashId ? 'is-flash' : '');

  /* =========================================================
     Дашборд
     ========================================================= */
  function renderDashboard() {
    const inShelter = data.pets.filter((p) => p.status !== 'adopted');
    const available = data.pets.filter((p) => p.status === 'available').length;
    const reserved = data.pets.filter((p) => p.status === 'reserved').length;
    const adoptedSys = data.pets.filter((p) => p.status === 'adopted').length;
    const newApps = data.applications.filter((a) => a.status === 'new').length;
    const raised = data.campaigns.reduce((s, c) => s + (Number(c.raised) || 0), 0);

    const card = (href, iconId, orange, label, value, sub, preset = '') => `
      <a class="stat-card" href="#${href}" ${preset ? `data-preset="${preset}"` : ''}>
        <span class="stat-card__icon ${orange ? 'stat-card__icon--orange' : ''}">${icon(iconId)}</span>
        <span class="stat-card__label">${label}</span>
        <span class="stat-card__value">${value}</span>
        <span class="stat-card__sub">${sub}</span>
      </a>`;

    $('#dashStats').innerHTML = [
      card('pets', 'i-paw', false, 'Питомцев в приюте', S.formatNumber(inShelter.length), `ищут дом: ${available} · бронь: ${reserved}`, 'pets:status:'),
      card('applications', 'i-inbox', true, 'Заявок на пристройство', S.formatNumber(data.applications.length), `новых: ${newApps}`, 'applications:status:'),
      card('pets', 'i-home', false, 'Пристроено животных', S.formatNumber(S.adoptedTotal(data)), `в системе: ${adoptedSys} · до неё: ${S.formatNumber(data.settings.adoptedBase)}`, 'pets:status:adopted'),
      card('campaigns', 'i-heart', true, 'Собрано пожертвований', S.formatMoney(raised), `по ${data.campaigns.length} ${S.plural(data.campaigns.length, ['сбору', 'сборам', 'сборам'])} · демо`),
    ].join('');

    // Последние заявки
    const apps = [...data.applications].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 5);
    $('#dashApps').innerHTML = apps.length ? `
      <div class="table-wrap"><table class="table">
        <thead><tr><th scope="col">Дата</th><th scope="col">Заявитель</th><th scope="col">Питомец</th><th scope="col">Статус</th><th scope="col"><span class="sr-only">Действия</span></th></tr></thead>
        <tbody>${apps.map((a) => `
          <tr>
            <td data-label="Дата">${esc(S.formatDateTime(a.createdAt))}</td>
            <td class="cell-primary" data-label="Заявитель"><div class="cell-title">${esc(a.name)}</div><div class="cell-sub">${esc(a.phone)}</div></td>
            <td data-label="Питомец">${esc(a.petName)}</td>
            <td data-label="Статус">${badge(a.status, S.APP_STATUS[a.status])}</td>
            <td class="actions"><button class="btn btn--ghost btn--sm" type="button" data-act="view" data-coll="applications" data-id="${esc(a.id)}" aria-label="Открыть заявку: ${esc(a.name)}">Открыть</button></td>
          </tr>`).join('')}
        </tbody></table></div>` : emptyState('Заявок пока нет', 'Они появятся, когда посетители сайта нажмут «Хочу забрать домой».', 'i-inbox');

    // Статусы питомцев
    const total = data.pets.length || 1;
    const seg = (n, color) => `<span style="width:${(n / total) * 100}%;background:${color}"></span>`;
    $('#dashPets').innerHTML = `
      <div class="status-bar" role="img" aria-label="Ищут дом: ${available}, забронированы: ${reserved}, пристроены: ${adoptedSys}">
        ${seg(available, 'var(--sage-600)')}${seg(reserved, '#E0A23B')}${seg(adoptedSys, 'var(--blue-700)')}
      </div>
      <ul class="legend">
        <li><span class="dot dot--available"></span>Ищут дом<b>${available}</b></li>
        <li><span class="dot dot--reserved"></span>Забронированы<b>${reserved}</b></li>
        <li><span class="dot dot--adopted"></span>Пристроены (в системе)<b>${adoptedSys}</b></li>
      </ul>`;

    // Сборы
    $('#dashCampaigns').innerHTML = data.campaigns.length ? `<ul class="mini-progress">${data.campaigns.slice(0, 4).map((c) => {
      const pct = S.progress(c.raised, c.goal);
      return `<li>
        <div class="mini-progress__head"><span>${esc(c.title)}</span><span>${pct}%</span></div>
        <div class="progress ${pct >= 100 ? 'progress--done' : ''}" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}" aria-label="${esc(c.title)}"><div class="progress__bar" style="width:${pct}%"></div></div>
        <span class="mini-progress__sub">${S.formatMoney(c.raised)} из ${S.formatMoney(c.goal)}${c.published ? '' : ' · скрыт'}</span>
      </li>`;
    }).join('')}</ul>` : emptyState('Сборов нет', 'Создайте первый сбор.', 'i-target');
  }

  /* =========================================================
     Питомцы
     ========================================================= */
  function renderPets() {
    const f = filters.pets;
    const q = norm(f.q);
    const all = [...data.pets].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    const list = all.filter((p) =>
      (!f.species || p.species === f.species) &&
      (!f.status || p.status === f.status) &&
      (!q || norm(`${p.name} ${p.character} ${(p.traits || []).join(' ')}`).includes(q)));
    setCount('pets', list.length, all.length);

    $('#petsTable').innerHTML = list.length ? `
      <div class="table-wrap"><table class="table">
        <thead><tr>
          <th scope="col">Питомец</th><th scope="col">Возраст</th><th scope="col">Характер</th>
          <th scope="col">Статус</th><th scope="col"><span class="sr-only">Действия</span></th>
        </tr></thead>
        <tbody>${list.map((p) => {
          const sex = p.sex === 'f' ? 'девочка' : 'мальчик';
          return `<tr class="${flashCls(p.id)}">
            <td class="cell-primary" data-label="Питомец"><div class="cell-main">
              <img class="thumb" ${imgAttrs(p.photo, p.name)} alt="" width="48" height="48" loading="lazy">
              <div><div class="cell-title">${esc(p.name)}</div><div class="cell-sub">${esc(S.SPECIES[p.species])} · ${sex}</div></div>
            </div></td>
            <td data-label="Возраст">${esc(S.formatAge(p.ageMonths))}</td>
            <td data-label="Характер"><span class="cell-clamp">${esc(p.character)}</span></td>
            <td data-label="Статус">${statusSelect('pets', p.id, p.status, S.PET_STATUS, `Статус: ${p.name}`)}</td>
            <td class="actions">
              ${actBtn('edit', 'pets', p.id, 'i-edit', `Редактировать: ${p.name}`)}
              ${actBtn('delete', 'pets', p.id, 'i-trash', `Удалить: ${p.name}`, true)}
            </td>
          </tr>`;
        }).join('')}</tbody>
      </table></div>`
      : all.length
        ? emptyState('Ничего не найдено', 'Измените запрос или сбросьте фильтры.')
        : emptyState('Питомцев пока нет', 'Нажмите «Добавить питомца», чтобы создать первую карточку.', 'i-paw');
  }

  /* =========================================================
     Заявки
     ========================================================= */
  function renderApplications() {
    const f = filters.applications;
    const q = norm(f.q);
    const all = [...data.applications].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    // Быстрые вкладки по статусам
    const counts = { '': all.length };
    Object.keys(S.APP_STATUS).forEach((k) => { counts[k] = all.filter((a) => a.status === k).length; });
    $('#appsTabs').innerHTML = [['', 'Все'], ...Object.entries(S.APP_STATUS)].map(([k, v]) =>
      `<button class="status-tab" type="button" data-tab="${k}" aria-pressed="${f.status === k}">${esc(v)} <b>${counts[k]}</b></button>`).join('');

    const list = all.filter((a) =>
      (!f.status || a.status === f.status) &&
      (!q || norm(`${a.name} ${a.phone} ${a.petName} ${a.comment}`).includes(q) || a.phone.replace(/\D/g, '').includes(q.replace(/\D/g, '') || '¤')));
    setCount('applications', list.length, all.length);

    $('#applicationsTable').innerHTML = list.length ? `
      <div class="table-wrap"><table class="table">
        <thead><tr>
          <th scope="col">Заявитель</th><th scope="col">Питомец</th><th scope="col">Комментарий</th>
          <th scope="col">Получена</th><th scope="col">Статус</th><th scope="col"><span class="sr-only">Действия</span></th>
        </tr></thead>
        <tbody>${list.map((a) => {
          const pet = data.pets.find((p) => p.id === a.petId);
          return `<tr class="${flashCls(a.id)}">
            <td class="cell-primary" data-label="Заявитель">
              <div class="cell-title">${esc(a.name)}</div>
              <a class="phone-link" href="tel:${esc(a.phone.replace(/[^\d+]/g, ''))}">${esc(a.phone)}</a>
            </td>
            <td data-label="Питомец"><div class="cell-main">
              ${pet ? `<img class="thumb" ${imgAttrs(pet.photo, pet.name)} alt="" width="48" height="48" loading="lazy">` : ''}
              <div><div class="cell-title">${esc(a.petName)}</div><div class="cell-sub">${pet ? esc(S.PET_STATUS[pet.status]) : 'карточка удалена'}</div></div>
            </div></td>
            <td data-label="Комментарий"><span class="cell-clamp">${a.comment ? esc(a.comment) : '<span class="cell-sub">—</span>'}</span></td>
            <td data-label="Получена"><span class="cell-sub">${esc(S.formatDateTime(a.createdAt))}</span></td>
            <td data-label="Статус">${statusSelect('applications', a.id, a.status, S.APP_STATUS, `Статус заявки: ${a.name}`)}</td>
            <td class="actions">
              ${actBtn('view', 'applications', a.id, 'i-eye', `Подробнее: заявка ${a.name}`)}
              ${actBtn('delete', 'applications', a.id, 'i-trash', `Удалить заявку: ${a.name}`, true)}
            </td>
          </tr>`;
        }).join('')}</tbody>
      </table></div>`
      : all.length
        ? emptyState('Ничего не найдено', 'Измените запрос или выберите другой статус.')
        : emptyState('Заявок пока нет', 'Откройте сайт и нажмите «Хочу забрать домой» на карточке питомца — заявка появится здесь.', 'i-inbox');
  }

  $('#appsTabs').addEventListener('click', (e) => {
    const tab = e.target.closest('[data-tab]');
    if (!tab) return;
    filters.applications.status = tab.dataset.tab;
    $('#appsStatus').value = tab.dataset.tab;
    renderApplications();
    $(`[data-tab="${tab.dataset.tab}"]`, $('#appsTabs')).focus();
  });

  /* =========================================================
     Сборы
     ========================================================= */
  function renderCampaigns() {
    const f = filters.campaigns;
    const q = norm(f.q);
    const all = data.campaigns;
    const firstPublished = all.find((c) => c.published);
    const list = all.filter((c) =>
      (!f.published || (f.published === 'yes') === !!c.published) &&
      (!q || norm(`${c.title} ${c.description}`).includes(q)));
    setCount('campaigns', list.length, all.length);

    $('#campaignsList').innerHTML = list.length ? list.map((c) => {
      const pct = S.progress(c.raised, c.goal);
      const isMain = c === firstPublished;
      return `<article class="item-card ${flashCls(c.id)}" aria-labelledby="camp-${esc(c.id)}">
        <div class="item-card__top">
          <h2 class="item-card__title" id="camp-${esc(c.id)}">${esc(c.title)}</h2>
          ${isMain ? badge('active', 'Главный на сайте') : pubBadge(c.published)}
        </div>
        <p class="item-card__text">${esc(c.description)}</p>
        <div class="item-card__nums">
          <span class="item-card__raised">${S.formatMoney(c.raised)}</span>
          <span class="item-card__goal">из ${S.formatMoney(c.goal)}</span>
        </div>
        <div class="progress progress--lg ${pct >= 100 ? 'progress--done' : ''}" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}" aria-label="Прогресс: ${esc(c.title)}">
          <div class="progress__bar" style="width:${pct}%"></div>
        </div>
        <span class="item-card__pct">${pct >= 100 ? 'Цель достигнута' : `${pct}% · осталось ${S.formatMoney(Math.max(0, c.goal - c.raised))}`}</span>
        <div class="item-card__foot">
          ${c.published && !isMain ? `<button class="btn btn--ghost btn--sm" type="button" data-act="main" data-coll="campaigns" data-id="${esc(c.id)}">Сделать главным</button>` : ''}
          <span class="spacer"></span>
          ${actBtn('toggle', 'campaigns', c.id, c.published ? 'i-eye-off' : 'i-eye', `${c.published ? 'Скрыть с сайта' : 'Показать на сайте'}: ${c.title}`)}
          ${actBtn('edit', 'campaigns', c.id, 'i-edit', `Редактировать: ${c.title}`)}
          ${actBtn('delete', 'campaigns', c.id, 'i-trash', `Удалить: ${c.title}`, true)}
        </div>
      </article>`;
    }).join('')
      : all.length ? emptyState('Ничего не найдено', 'Измените запрос или фильтр.')
        : emptyState('Сборов пока нет', 'Нажмите «Новый сбор», чтобы открыть первый.', 'i-target');
  }

  /* =========================================================
     Новости
     ========================================================= */
  function renderNews() {
    const f = filters.news;
    const q = norm(f.q);
    const all = [...data.news].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    const list = all.filter((n) =>
      (!f.category || n.category === f.category) &&
      (!f.published || (f.published === 'yes') === !!n.published) &&
      (!q || norm(`${n.title} ${n.text} ${n.place}`).includes(q)));
    setCount('news', list.length, all.length);

    $('#newsTable').innerHTML = list.length ? `
      <div class="table-wrap"><table class="table">
        <thead><tr><th scope="col">Новость</th><th scope="col">Дата события</th><th scope="col">Публикация</th><th scope="col"><span class="sr-only">Действия</span></th></tr></thead>
        <tbody>${list.map((n) => `
          <tr class="${flashCls(n.id)}">
            <td class="cell-primary" data-label="Новость">
              <div class="cell-title">${esc(n.title)}</div>
              <div class="cell-sub">${esc(S.NEWS_CATEGORY[n.category] || '')}</div>
            </td>
            <td data-label="Дата события">${n.eventDate ? `${esc(S.formatDate(n.eventDate))}${n.eventTime ? `<div class="cell-sub">${esc(n.eventTime)}</div>` : ''}` : '<span class="cell-sub">—</span>'}</td>
            <td data-label="Публикация">${pubBadge(n.published)}</td>
            <td class="actions">
              ${actBtn('toggle', 'news', n.id, n.published ? 'i-eye-off' : 'i-eye', `${n.published ? 'Снять с публикации' : 'Опубликовать'}: ${n.title}`)}
              ${actBtn('edit', 'news', n.id, 'i-edit', `Редактировать: ${n.title}`)}
              ${actBtn('delete', 'news', n.id, 'i-trash', `Удалить: ${n.title}`, true)}
            </td>
          </tr>`).join('')}
        </tbody></table></div>`
      : all.length ? emptyState('Ничего не найдено', 'Измените запрос или фильтры.')
        : emptyState('Новостей пока нет', 'Создайте анонс дня открытых дверей или сбора корма.', 'i-news');
  }

  /* =========================================================
     Истории
     ========================================================= */
  function renderStories() {
    const f = filters.stories;
    const q = norm(f.q);
    const all = [...data.stories].sort((a, b) => (S.parseDate(b.adoptedAt) || 0) - (S.parseDate(a.adoptedAt) || 0));
    const list = all.filter((s) =>
      (!f.published || (f.published === 'yes') === !!s.published) &&
      (!q || norm(`${s.petName} ${s.title} ${s.text}`).includes(q)));
    setCount('stories', list.length, all.length);

    $('#storiesList').innerHTML = list.length ? list.map((s) => `
      <article class="item-card ${flashCls(s.id)}" aria-labelledby="story-${esc(s.id)}">
        <div class="item-card__media"><img ${imgAttrs(s.photo, s.petName)} alt="${esc(s.petName)}" loading="lazy" width="640" height="360"></div>
        <div class="item-card__top">
          <div>
            <p class="cell-sub">${esc(s.petName)}${s.adoptedAt ? ` · дома с ${esc(S.formatDate(s.adoptedAt))}` : ''}</p>
            <h2 class="item-card__title" id="story-${esc(s.id)}">${esc(s.title)}</h2>
          </div>
          ${pubBadge(s.published)}
        </div>
        <p class="item-card__text">${esc(s.text)}</p>
        <div class="item-card__foot">
          <span class="spacer"></span>
          ${actBtn('toggle', 'stories', s.id, s.published ? 'i-eye-off' : 'i-eye', `${s.published ? 'Снять с публикации' : 'Опубликовать'}: ${s.title}`)}
          ${actBtn('edit', 'stories', s.id, 'i-edit', `Редактировать: ${s.title}`)}
          ${actBtn('delete', 'stories', s.id, 'i-trash', `Удалить: ${s.title}`, true)}
        </div>
      </article>`).join('')
      : all.length ? emptyState('Ничего не найдено', 'Измените запрос или фильтр.')
        : emptyState('Историй пока нет', 'Расскажите, как сложилась судьба пристроенных питомцев.', 'i-award');
  }

  /* =========================================================
     Волонтёры
     ========================================================= */
  $('#volDirectionFilter').insertAdjacentHTML('beforeend',
    S.VOL_DIRECTIONS.map((d) => `<option value="${esc(d)}">${esc(d)}</option>`).join(''));

  function renderVolunteers() {
    const f = filters.volunteers;
    const q = norm(f.q);
    const all = [...data.volunteers].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    const list = all.filter((v) =>
      (!f.direction || v.direction === f.direction) &&
      (!f.status || v.status === f.status) &&
      (!q || norm(`${v.name} ${v.phone} ${v.comment}`).includes(q) || v.phone.replace(/\D/g, '').includes(q.replace(/\D/g, '') || '¤')));
    setCount('volunteers', list.length, all.length);

    $('#volunteersTable').innerHTML = list.length ? `
      <div class="table-wrap"><table class="table">
        <thead><tr><th scope="col">Волонтёр</th><th scope="col">Направление</th><th scope="col">О себе</th><th scope="col">Получена</th><th scope="col">Статус</th><th scope="col"><span class="sr-only">Действия</span></th></tr></thead>
        <tbody>${list.map((v) => `
          <tr class="${flashCls(v.id)}">
            <td class="cell-primary" data-label="Волонтёр">
              <div class="cell-title">${esc(v.name)}</div>
              <a class="phone-link" href="tel:${esc(v.phone.replace(/[^\d+]/g, ''))}">${esc(v.phone)}</a>
            </td>
            <td data-label="Направление">${esc(v.direction)}</td>
            <td data-label="О себе"><span class="cell-clamp">${v.comment ? esc(v.comment) : '<span class="cell-sub">—</span>'}</span></td>
            <td data-label="Получена"><span class="cell-sub">${esc(S.formatDateTime(v.createdAt))}</span></td>
            <td data-label="Статус">${statusSelect('volunteers', v.id, v.status, S.VOL_STATUS, `Статус волонтёра: ${v.name}`)}</td>
            <td class="actions">
              ${actBtn('view', 'volunteers', v.id, 'i-eye', `Подробнее: ${v.name}`)}
              ${actBtn('delete', 'volunteers', v.id, 'i-trash', `Удалить анкету: ${v.name}`, true)}
            </td>
          </tr>`).join('')}
        </tbody></table></div>`
      : all.length ? emptyState('Ничего не найдено', 'Измените запрос или фильтры.')
        : emptyState('Анкет пока нет', 'Анкеты появятся, когда посетители сайта заполнят форму волонтёра.', 'i-users');
  }

  /* =========================================================
     Рендер
     ========================================================= */
  const RENDERERS = {
    dashboard: renderDashboard,
    pets: renderPets,
    applications: renderApplications,
    campaigns: renderCampaigns,
    news: renderNews,
    stories: renderStories,
    volunteers: renderVolunteers,
  };

  function renderBadges() {
    const set = (k, n) => { $(`[data-badge="${k}"]`).textContent = n ? String(n) : ''; };
    set('pets', data.pets.filter((p) => p.status !== 'adopted').length);
    set('applications', data.applications.filter((a) => a.status === 'new').length);
    set('volunteers', data.volunteers.filter((v) => v.status === 'new').length);
  }

  function render(section = current) {
    RENDERERS[section]();
    renderBadges();
    flashId = null;
  }

  /* =========================================================
     Фильтры и поиск
     ========================================================= */
  let searchTimer;
  $$('[data-filter]').forEach((el) => {
    const apply = () => {
      filters[el.dataset.filter][el.dataset.key] = el.value.trim();
      render(el.dataset.filter);
    };
    if (el.type === 'search') {
      el.addEventListener('input', () => { clearTimeout(searchTimer); searchTimer = setTimeout(apply, 160); });
      el.addEventListener('keydown', (e) => { if (e.key === 'Escape' && el.value) { e.stopPropagation(); el.value = ''; apply(); } });
    } else {
      el.addEventListener('change', apply);
    }
  });

  // Карточки дашборда с предустановленным фильтром
  document.addEventListener('click', (e) => {
    const a = e.target.closest('[data-preset]');
    if (!a) return;
    const [coll, key, value] = a.dataset.preset.split(':');
    if (key) {
      filters[coll][key] = value;
      const control = $(`[data-filter="${coll}"][data-key="${key}"]`);
      if (control) control.value = value;
    }
  });

  /* =========================================================
     Модальные окна: общие механики
     ========================================================= */
  const openers = new WeakMap();

  function showModal(dialog, opener) {
    openers.set(dialog, opener || document.activeElement);
    dialog.showModal();
    document.body.classList.add('modal-open');
  }

  function restoreFocus(dialog) {
    const opener = openers.get(dialog);
    if (opener && document.contains(opener) && opener.offsetParent !== null) opener.focus();
    else ($(`[data-panel="${current}"] .toolbar__add`) || $(`[data-panel="${current}"] input`) || $('#pageTitle')).focus();
  }

  $$('dialog.modal').forEach((dialog) => {
    dialog.addEventListener('close', () => {
      if (!$$('dialog[open]').length) document.body.classList.remove('modal-open');
      if (dialog.id !== 'confirmDialog') restoreFocus(dialog);
    });
    dialog.addEventListener('mousedown', (e) => { dialog._downOnBackdrop = e.target === dialog; });
    dialog.addEventListener('click', (e) => {
      if (e.target === dialog && dialog._downOnBackdrop) requestClose(dialog);
      else if (e.target.closest('[data-close]')) requestClose(dialog);
    });
    dialog.addEventListener('cancel', (e) => {
      e.preventDefault();
      requestClose(dialog);
    });
  });

  async function requestClose(dialog) {
    if (dialog.id === 'formDialog' && formState.dirty) {
      const ok = await confirmAction({
        title: 'Закрыть без сохранения?',
        text: 'Внесённые изменения будут потеряны.',
        okLabel: 'Закрыть без сохранения',
        danger: true,
      });
      if (!ok) return;
    }
    if (dialog.id === 'confirmDialog') return; // управляется confirmAction
    dialog.close();
  }

  /** Диалог подтверждения. Возвращает Promise<boolean>. */
  function confirmAction({ title, text, okLabel = 'Удалить', danger = true }) {
    return new Promise((resolve) => {
      const dlg = $('#confirmDialog');
      const ok = $('#confirmOk');
      const cancel = $('#confirmCancel');
      const prev = document.activeElement;
      $('#confirmTitle').textContent = title;
      $('#confirmText').textContent = text;
      ok.textContent = okLabel;
      ok.className = `btn ${danger ? 'btn--danger' : 'btn--primary'}`;
      $('.confirm-icon', dlg).hidden = !danger;
      const finish = (result) => {
        ok.onclick = null;
        cancel.onclick = null;
        dlg.removeEventListener('cancel', onCancel);
        dlg.removeEventListener('click', onBackdrop);
        dlg.close();
        if (!result && prev && document.contains(prev)) prev.focus();
        resolve(result);
      };
      const onCancel = (e) => { e.preventDefault(); finish(false); };
      const onBackdrop = (e) => { if (e.target === dlg) finish(false); };
      ok.onclick = () => finish(true);
      cancel.onclick = () => finish(false);
      dlg.addEventListener('cancel', onCancel);
      dlg.addEventListener('click', onBackdrop);
      dlg.showModal();
      document.body.classList.add('modal-open');
      cancel.focus();
    });
  }

  /* =========================================================
     Схемы форм
     ========================================================= */
  const urlRe = /^https?:\/\/[^\s/$.?#].[^\s]*$/i;
  const timeRe = /^([01]?\d|2[0-3]):[0-5]\d(\s*[–-]\s*([01]?\d|2[0-3]):[0-5]\d)?$/;
  const today = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };

  const SCHEMAS = {
    pets: {
      label: 'Питомец',
      titleAdd: 'Новый питомец',
      titleEdit: 'Редактирование питомца',
      insert: 'start',
      fields: [
        { name: 'name', label: 'Кличка', type: 'text', required: true, minLength: 2, maxLength: 40, half: true },
        { name: 'species', label: 'Вид', type: 'select', required: true, half: true, options: [['', 'Выберите вид'], ...Object.entries(S.SPECIES)] },
        { name: 'sex', label: 'Пол', type: 'select', required: true, half: true, options: [['', 'Выберите пол'], ['m', 'Мальчик'], ['f', 'Девочка']] },
        { name: 'status', label: 'Статус', type: 'select', required: true, half: true, options: Object.entries(S.PET_STATUS) },
        { name: 'ageYears', label: 'Возраст, полных лет', type: 'number', min: 0, max: 30, integer: true, half: true },
        { name: 'ageRest', label: 'и месяцев', type: 'number', min: 0, max: 11, integer: true, half: true },
        { name: 'character', label: 'Характер', type: 'textarea', required: true, minLength: 10, maxLength: 300, counter: true, placeholder: 'Каким его видят кураторы: темперамент, привычки, с кем ладит' },
        { name: 'traits', label: 'Особенности', type: 'text', maxLength: 150, hint: 'Через запятую: привит, стерилизован, ладит с детьми' },
        { name: 'photo', label: 'Фотография', type: 'photo', required: true },
      ],
      defaults: { status: 'available', ageYears: '', ageRest: '' },
      toForm: (p) => ({ ...p, ageYears: Math.floor(p.ageMonths / 12), ageRest: p.ageMonths % 12, traits: (p.traits || []).join(', ') }),
      fromForm: (v) => ({
        name: v.name, species: v.species, sex: v.sex, status: v.status,
        ageMonths: (Number(v.ageYears) || 0) * 12 + (Number(v.ageRest) || 0),
        character: v.character,
        traits: v.traits.split(',').map((t) => t.trim()).filter(Boolean).slice(0, 8),
        photo: v.photo,
      }),
      validate: (v) => ((Number(v.ageYears) || 0) * 12 + (Number(v.ageRest) || 0) < 1
        ? { ageRest: 'Укажите возраст — хотя бы 1 месяц' } : {}),
      name: (item) => item.name,
    },

    campaigns: {
      label: 'Сбор',
      titleAdd: 'Новый сбор',
      titleEdit: 'Редактирование сбора',
      insert: 'end',
      fields: [
        { name: 'title', label: 'Название', type: 'text', required: true, minLength: 3, maxLength: 80 },
        { name: 'description', label: 'Описание', type: 'textarea', required: true, minLength: 10, maxLength: 400, counter: true },
        { name: 'goal', label: 'Целевая сумма, сом', type: 'number', required: true, min: 1000, max: 100000000, integer: true, half: true },
        { name: 'raised', label: 'Собрано, сом', type: 'number', required: true, min: 0, max: 100000000, integer: true, half: true },
        { name: 'calc', type: 'calc' },
        { name: 'published', label: 'Показывать на сайте', type: 'switch' },
      ],
      defaults: { goal: '', raised: 0, published: true },
      fromForm: (v) => ({ title: v.title, description: v.description, goal: Number(v.goal), raised: Number(v.raised), published: v.published }),
      name: (item) => item.title,
    },

    news: {
      label: 'Новость',
      fem: true,
      titleAdd: 'Новая новость',
      titleEdit: 'Редактирование новости',
      insert: 'start',
      fields: [
        { name: 'title', label: 'Заголовок', type: 'text', required: true, minLength: 3, maxLength: 100 },
        { name: 'category', label: 'Категория', type: 'select', required: true, half: true, options: [['', 'Выберите категорию'], ...Object.entries(S.NEWS_CATEGORY)] },
        { name: 'eventDate', label: 'Дата события', type: 'date', half: true, hint: 'Обязательна для событий и сборов' },
        { name: 'eventTime', label: 'Время', type: 'text', half: true, maxLength: 20, placeholder: '12:00–16:00', pattern: timeRe, patternMsg: 'Формат: 12:00 или 12:00–16:00' },
        { name: 'place', label: 'Место', type: 'text', half: true, maxLength: 80 },
        { name: 'text', label: 'Текст', type: 'textarea', required: true, minLength: 10, maxLength: 600, counter: true },
        { name: 'published', label: 'Опубликовать на сайте', type: 'switch' },
      ],
      defaults: { published: true },
      fromForm: (v) => ({ title: v.title, category: v.category, eventDate: v.eventDate, eventTime: v.eventTime, place: v.place, text: v.text, published: v.published }),
      validate: (v) => (v.category && v.category !== 'news' && !v.eventDate ? { eventDate: 'Укажите дату события' } : {}),
      name: (item) => item.title,
    },

    stories: {
      label: 'История',
      fem: true,
      titleAdd: 'Новая история',
      titleEdit: 'Редактирование истории',
      insert: 'start',
      fields: [
        { name: 'petName', label: 'Кличка питомца', type: 'text', required: true, minLength: 2, maxLength: 40, half: true },
        { name: 'adoptedAt', label: 'Дата пристройства', type: 'date', required: true, half: true },
        { name: 'title', label: 'Заголовок', type: 'text', required: true, minLength: 3, maxLength: 90 },
        { name: 'text', label: 'Как сложилась судьба', type: 'textarea', required: true, minLength: 20, maxLength: 1000, counter: true },
        { name: 'photo', label: 'Фотография', type: 'photo', required: true },
        { name: 'published', label: 'Опубликовать на сайте', type: 'switch' },
      ],
      defaults: { published: true },
      fromForm: (v) => ({ petName: v.petName, adoptedAt: v.adoptedAt, title: v.title, text: v.text, photo: v.photo, published: v.published }),
      validate: (v) => {
        const d = S.parseDate(v.adoptedAt);
        return d && d > today() ? { adoptedAt: 'Дата не может быть в будущем' } : {};
      },
      name: (item) => item.title,
    },
  };

  /* =========================================================
     Универсальная форма
     ========================================================= */
  const formDialog = $('#formDialog');
  const form = $('#entityForm');
  const formFields = $('#formFields');
  const formSummary = $('#formSummary');
  const formState = { coll: null, id: null, photo: '', photoBroken: false, dirty: false, touched: new Set() };

  function fieldHtml(f, value) {
    const id = `f_${f.name}`;
    const req = f.required ? ' <span class="req" aria-hidden="true">*</span>' : '';
    const half = f.half ? 'field--half' : '';

    if (f.type === 'calc') return `<div class="field"><div class="calc-preview" id="calcPreview" aria-live="polite"></div></div>`;
    if (f.type === 'switch') {
      return `<div class="field ${half}"><label class="switch"><input type="checkbox" id="${id}" name="${f.name}" ${value ? 'checked' : ''}><span>${esc(f.label)}</span></label></div>`;
    }
    if (f.type === 'photo') {
      const isData = String(value || '').startsWith('data:');
      return `<div class="field" data-field="${f.name}">
        <span class="field__label" id="${id}-label">${esc(f.label)}${req}</span>
        <div class="photo-field">
          <div class="photo-preview" id="photoPreview"></div>
          <div class="photo-controls">
            <div class="photo-controls__row">
              <label class="btn btn--ghost btn--sm file-btn">${icon('i-upload')}Загрузить с устройства
                <input type="file" id="${id}_file" accept="image/jpeg,image/png,image/webp,image/gif" aria-describedby="${id}-hint ${id}-error">
              </label>
              <button class="btn btn--quiet btn--sm" type="button" id="photoClear">${icon('i-trash')}Убрать фото</button>
            </div>
            <label class="field__label" for="${id}">или ссылка на изображение</label>
            <input class="field__input" type="url" id="${id}" name="${f.name}" inputmode="url" placeholder="${isData ? 'Загружен файл с устройства' : 'https://…'}" value="${isData ? '' : esc(value)}" aria-describedby="${id}-hint ${id}-error">
            <p class="field__hint" id="${id}-hint">JPG, PNG, WebP до 8 МБ. Файл уменьшается до 900 px и хранится в браузере.</p>
          </div>
        </div>
        <p class="field__error" id="${id}-error"></p>
      </div>`;
    }

    const described = [f.hint && `${id}-hint`, f.counter && `${id}-count`, `${id}-error`].filter(Boolean).join(' ');
    const common = `class="field__input" id="${id}" name="${f.name}" aria-describedby="${described}" ${f.required ? 'aria-required="true"' : ''}`;
    let control;
    if (f.type === 'textarea') {
      control = `<textarea ${common} rows="4" maxlength="${f.maxLength || ''}" placeholder="${esc(f.placeholder || '')}">${esc(value)}</textarea>`;
    } else if (f.type === 'select') {
      control = `<select ${common}>${f.options.map(([k, v]) => `<option value="${esc(k)}" ${String(k) === String(value ?? '') ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select>`;
    } else {
      const extra = f.type === 'number'
        ? `inputmode="numeric" step="1" ${f.min != null ? `min="${f.min}"` : ''} ${f.max != null ? `max="${f.max}"` : ''}`
        : `${f.maxLength ? `maxlength="${f.maxLength}"` : ''}`;
      control = `<input ${common} type="${f.type}" value="${esc(value ?? '')}" ${extra} placeholder="${esc(f.placeholder || '')}">`;
    }
    return `<div class="field ${half}" data-field="${f.name}">
      <label class="field__label" for="${id}">${esc(f.label)}${req}</label>
      ${control}
      ${f.hint || f.counter ? `<div class="field__row">
        ${f.hint ? `<p class="field__hint" id="${id}-hint">${esc(f.hint)}</p>` : '<span></span>'}
        ${f.counter ? `<p class="field__hint" id="${id}-count">${String(value || '').length} / ${f.maxLength}</p>` : ''}
      </div>` : ''}
      <p class="field__error" id="${id}-error"></p>
    </div>`;
  }

  function openForm(coll, id = null, opener = null) {
    const schema = SCHEMAS[coll];
    const item = id ? data[coll].find((x) => x.id === id) : null;
    const values = item ? (schema.toForm ? schema.toForm(item) : { ...item }) : { ...schema.defaults };

    formState.coll = coll;
    formState.id = item ? item.id : null;
    formState.photo = values.photo || '';
    formState.photoBroken = false;
    formState.dirty = false;
    formState.touched = new Set();

    $('#formDialogTitle').textContent = item ? schema.titleEdit : schema.titleAdd;
    $('#formSubmit').textContent = item ? 'Сохранить изменения' : 'Создать';
    formSummary.hidden = true;
    formFields.innerHTML = schema.fields.map((f) => fieldHtml(f, values[f.name])).join('');

    if (schema.fields.some((f) => f.type === 'photo')) setupPhotoField();
    if (schema.fields.some((f) => f.type === 'calc')) updateCalc();

    showModal(formDialog, opener);
    const first = $('.field__input', formFields);
    first?.focus();
  }

  function fieldEl(name) { return form.elements[name]; }

  function readValues() {
    const schema = SCHEMAS[formState.coll];
    const v = {};
    schema.fields.forEach((f) => {
      if (f.type === 'calc') return;
      if (f.type === 'switch') v[f.name] = fieldEl(f.name).checked;
      else if (f.type === 'photo') v[f.name] = formState.photo;
      else v[f.name] = String(fieldEl(f.name).value || '').trim();
    });
    return v;
  }

  function validateField(f, values) {
    const v = values[f.name];
    if (f.type === 'switch' || f.type === 'calc') return '';
    if (f.type === 'photo') {
      if (!v) return f.required ? 'Добавьте фотографию: загрузите файл или вставьте ссылку' : '';
      if (!v.startsWith('data:image/') && !urlRe.test(v)) return 'Ссылка должна начинаться с http:// или https://';
      if (formState.photoBroken) return 'Не удалось загрузить изображение по этой ссылке';
      return '';
    }
    if (f.required && !v) return f.type === 'select' ? 'Выберите значение из списка' : 'Заполните это поле';
    if (!v) return '';
    if (f.minLength && v.length < f.minLength) return `Минимум ${f.minLength} ${S.plural(f.minLength, ['символ', 'символа', 'символов'])}`;
    if (f.maxLength && v.length > f.maxLength) return `Максимум ${f.maxLength} символов`;
    if (f.type === 'number') {
      const n = Number(v);
      if (!Number.isFinite(n)) return 'Введите число';
      if (f.integer && !Number.isInteger(n)) return 'Введите целое число';
      if (f.min != null && n < f.min) return `Не меньше ${S.formatNumber(f.min)}`;
      if (f.max != null && n > f.max) return `Не больше ${S.formatNumber(f.max)}`;
    }
    if (f.type === 'date' && !S.parseDate(v)) return 'Некорректная дата';
    if (f.pattern && !f.pattern.test(v)) return f.patternMsg;
    return '';
  }

  function showFieldError(name, message) {
    const wrap = $(`[data-field="${name}"]`, formFields);
    if (!wrap) return;
    wrap.classList.toggle('has-error', !!message);
    $('.field__error', wrap).textContent = message || '';
    const input = fieldEl(name);
    if (input && input.setAttribute) input.setAttribute('aria-invalid', message ? 'true' : 'false');
  }

  /** Проверяет форму; onlyTouched — валидировать только тронутые поля */
  function validateForm({ onlyTouched = false } = {}) {
    const schema = SCHEMAS[formState.coll];
    const values = readValues();
    const errors = {};
    schema.fields.forEach((f) => {
      const msg = validateField(f, values);
      if (msg) errors[f.name] = msg;
    });
    if (schema.validate) {
      Object.entries(schema.validate(values)).forEach(([k, m]) => { if (!errors[k]) errors[k] = m; });
    }
    schema.fields.forEach((f) => {
      if (!onlyTouched || formState.touched.has(f.name)) showFieldError(f.name, errors[f.name]);
    });
    return { values, errors };
  }

  form.addEventListener('input', (e) => {
    formState.dirty = true;
    const name = e.target.name;
    if (!name) return;
    // Счётчик символов
    const count = document.getElementById(`f_${name}-count`);
    if (count) count.textContent = `${e.target.value.length} / ${e.target.maxLength}`;
    if (formState.coll === 'campaigns') updateCalc();
    if ($(`[data-field="${name}"]`, formFields)?.classList.contains('has-error')) validateForm({ onlyTouched: true });
  });
  form.addEventListener('change', (e) => {
    formState.dirty = true;
    if (e.target.name) {
      formState.touched.add(e.target.name);
      // зависимые поля (категория → дата, возраст)
      if (e.target.name === 'category') formState.touched.add('eventDate');
      if (e.target.name === 'ageYears') formState.touched.add('ageRest');
      validateForm({ onlyTouched: true });
    }
  });
  form.addEventListener('focusout', (e) => {
    const name = e.target.name;
    if (name && e.target.value) {
      formState.touched.add(name);
      validateForm({ onlyTouched: true });
    }
  });

  function updateCalc() {
    const box = $('#calcPreview');
    if (!box) return;
    const goal = Number(fieldEl('goal').value) || 0;
    const raised = Number(fieldEl('raised').value) || 0;
    const pct = S.progress(raised, goal);
    box.innerHTML = `
      <div class="calc-preview__row"><span>Прогресс (рассчитывается автоматически)</span><span>${goal ? `${pct}%` : '—'}</span></div>
      <div class="progress progress--lg ${pct >= 100 ? 'progress--done' : ''}"><div class="progress__bar" style="width:${pct}%"></div></div>
      <div class="calc-preview__row"><span class="cell-sub">${goal ? (raised >= goal ? 'Цель достигнута' : `Осталось собрать ${S.formatMoney(goal - raised)}`) : 'Укажите целевую сумму'}</span></div>`;
  }

  /* ---------- Фото: загрузка и предпросмотр ---------- */
  function readImage(file) {
    return new Promise((resolve, reject) => {
      if (!/^image\/(jpeg|png|webp|gif)$/.test(file.type)) { reject(new Error('Выберите изображение JPG, PNG, WebP или GIF')); return; }
      if (file.size > 8 * 1024 * 1024) { reject(new Error('Файл больше 8 МБ — выберите изображение поменьше')); return; }
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const max = 900;
        const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.naturalWidth * k);
        canvas.height = Math.round(img.naturalHeight * k);
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        URL.revokeObjectURL(url);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Не удалось прочитать изображение')); };
      img.src = url;
    });
  }

  function renderPhotoPreview() {
    const box = $('#photoPreview');
    const src = formState.photo;
    if (!src) {
      box.classList.remove('is-loading');
      box.innerHTML = `<span>${icon('i-image')}Нет фото</span>`;
      return;
    }
    box.classList.add('is-loading');
    const img = new Image();
    img.alt = 'Предпросмотр фотографии';
    img.onload = () => {
      box.classList.remove('is-loading');
      formState.photoBroken = false;
      box.innerHTML = '';
      box.appendChild(img);
      if (formState.touched.has('photo')) validateForm({ onlyTouched: true });
    };
    img.onerror = () => {
      box.classList.remove('is-loading');
      formState.photoBroken = true;
      box.innerHTML = `<span>${icon('i-alert')}Не удалось загрузить</span>`;
      formState.touched.add('photo');
      validateForm({ onlyTouched: true });
    };
    img.src = src;
  }

  function setupPhotoField() {
    const urlInput = $('#f_photo');
    const fileInput = $('#f_photo_file');
    let t;
    renderPhotoPreview();

    urlInput.addEventListener('input', () => {
      clearTimeout(t);
      t = setTimeout(() => {
        const v = urlInput.value.trim();
        if (v || !formState.photo.startsWith('data:')) formState.photo = v;
        formState.photoBroken = false;
        if (!v || urlRe.test(v)) renderPhotoPreview();
      }, 350);
    });

    fileInput.addEventListener('change', async () => {
      const file = fileInput.files[0];
      if (!file) return;
      formState.touched.add('photo');
      $('#photoPreview').classList.add('is-loading');
      try {
        formState.photo = await readImage(file);
        formState.photoBroken = false;
        formState.dirty = true;
        urlInput.value = '';
        urlInput.placeholder = 'Загружен файл с устройства';
        renderPhotoPreview();
        toast('Фото загружено — не забудьте сохранить');
      } catch (err) {
        $('#photoPreview').classList.remove('is-loading');
        showFieldError('photo', err.message);
      }
      fileInput.value = '';
    });

    $('#photoClear').addEventListener('click', () => {
      formState.photo = '';
      formState.photoBroken = false;
      formState.dirty = true;
      urlInput.value = '';
      urlInput.placeholder = 'https://…';
      renderPhotoPreview();
      urlInput.focus();
    });
  }

  /* ---------- Сохранение ---------- */
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const schema = SCHEMAS[formState.coll];
    schema.fields.forEach((f) => formState.touched.add(f.name));
    const { values, errors } = validateForm();
    const bad = Object.keys(errors);
    if (bad.length) {
      formSummary.hidden = false;
      formSummary.textContent = `Не удалось сохранить: проверьте ${bad.length} ${S.plural(bad.length, ['поле', 'поля', 'полей'])}.`;
      const first = fieldEl(bad[0]);
      (first && first.focus ? first : $(`[data-field="${bad[0]}"] input`, formFields))?.focus();
      return;
    }
    formSummary.hidden = true;

    const coll = formState.coll;
    const patch = schema.fromForm(values);
    const snapshot = JSON.stringify(data[coll]);
    let item;
    if (formState.id) {
      item = data[coll].find((x) => x.id === formState.id);
      Object.assign(item, patch, { updatedAt: new Date().toISOString() });
    } else {
      item = { id: S.uid(coll.slice(0, 4)), createdAt: new Date().toISOString(), ...patch };
      if (schema.insert === 'end') data[coll].push(item);
      else data[coll].unshift(item);
    }

    // Снимок названия питомца в заявках при переименовании
    if (coll === 'pets' && formState.id) {
      data.applications.forEach((a) => { if (a.petId === item.id) a.petName = item.name; });
    }

    if (!persist()) { data[coll] = JSON.parse(snapshot); return; }
    const wasEdit = !!formState.id;
    formState.dirty = false;
    flashId = item.id;
    formDialog.close();
    render(current === coll ? coll : current);
    const a = schema.fem ? 'а' : '';
    let msg = `${schema.label} «${schema.name(item)}» ${wasEdit ? 'сохранён'.replace(/ён$/, schema.fem ? 'ена' : 'ён') : `создан${a}`}`;
    if ('published' in item && coll !== 'campaigns') msg += item.published ? ` и опубликован${a}` : ' как черновик';
    toast(msg);
  });

  /* =========================================================
     Действия: редактирование, удаление, публикация, статус
     ========================================================= */
  const DELETE_TEXT = {
    pets: (x) => [`Удалить питомца «${x.name}»?`, 'Карточка исчезнет из каталога и с сайта. Заявки на этого питомца сохранятся.'],
    applications: (x) => [`Удалить заявку от ${x.name}?`, `Заявка на питомца «${x.petName}» будет удалена вместе с контактами заявителя.`],
    campaigns: (x) => [`Удалить сбор «${x.title}»?`, 'Сбор исчезнет с сайта, а его сумма — из статистики пожертвований.'],
    news: (x) => [`Удалить новость «${x.title}»?`, 'Новость исчезнет с сайта. Если нужно лишь скрыть её — снимите с публикации.'],
    stories: (x) => [`Удалить историю «${x.title}»?`, 'История исчезнет с сайта. Если нужно лишь скрыть её — снимите с публикации.'],
    volunteers: (x) => [`Удалить анкету ${x.name}?`, 'Анкета волонтёра и контактные данные будут удалены.'],
  };

  async function deleteItem(coll, id) {
    const item = data[coll].find((x) => x.id === id);
    if (!item) return;
    const [title, text] = DELETE_TEXT[coll](item);
    const ok = await confirmAction({ title, text: `${text} Отменить удаление можно сразу после него.` });
    if (!ok) return;
    const snapshot = JSON.stringify(data[coll]);
    data[coll] = data[coll].filter((x) => x.id !== id);
    if (!persist()) { data[coll] = JSON.parse(snapshot); return; }
    if ($('#detailDialog').open) $('#detailDialog').close();
    render();
    restoreFocus({});
    toast(title.replace(/^Удалить/, 'Удалено:').replace('?', ''), {
      actionLabel: 'Отменить',
      onAction: () => {
        data[coll] = JSON.parse(snapshot);
        if (persist()) {
          flashId = id;
          render();
          toast('Удаление отменено');
        }
      },
    });
  }

  function togglePublish(coll, id) {
    const item = data[coll].find((x) => x.id === id);
    if (!item) return;
    item.published = !item.published;
    if (!persist()) { item.published = !item.published; return; }
    flashId = id;
    render();
    toast(item.published ? `Опубликовано на сайте: «${item.title}»` : `Скрыто с сайта: «${item.title}»`);
    $(`[data-act="toggle"][data-id="${CSS.escape(id)}"]`)?.focus();
  }

  function makeMain(id) {
    const idx = data.campaigns.findIndex((c) => c.id === id);
    if (idx < 0) return;
    const [c] = data.campaigns.splice(idx, 1);
    data.campaigns.unshift(c);
    if (!persist()) return;
    flashId = id;
    render();
    toast(`«${c.title}» теперь главный сбор на сайте`);
    $(`[data-act="edit"][data-id="${CSS.escape(id)}"]`)?.focus();
  }

  const STATUS_MAPS = { pets: S.PET_STATUS, applications: S.APP_STATUS, volunteers: S.VOL_STATUS };

  document.addEventListener('change', (e) => {
    const sel = e.target.closest('.status-select');
    if (!sel) return;
    const { coll, id } = sel.dataset;
    const item = data[coll].find((x) => x.id === id);
    if (!item) return;
    const prev = item.status;
    item.status = sel.value;
    if (!persist()) { item.status = prev; sel.value = prev; return; }
    sel.className = sel.className.replace(/\bis-[a-z]+\b/, `is-${sel.value}`);
    const who = item.name;
    toast(`${coll === 'pets' ? 'Питомец' : coll === 'applications' ? 'Заявка' : 'Волонтёр'} «${who}»: статус «${STATUS_MAPS[coll][sel.value]}»`);
    renderBadges();
    if (coll === 'applications') {
      // обновляем счётчики вкладок, не сбрасывая фокус
      $$('[data-tab]', $('#appsTabs')).forEach((t) => {
        const k = t.dataset.tab;
        $('b', t).textContent = k ? data.applications.filter((a) => a.status === k).length : data.applications.length;
      });
    }
    if ($('#detailDialog').open && sel.closest('#detailDialog')) {
      openDetail(coll, id, null, { refresh: true });
      render();
    }
  });

  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-act]');
    if (btn) {
      const { act, coll, id } = btn.dataset;
      if (act === 'edit') openForm(coll, id, btn);
      else if (act === 'delete') deleteItem(coll, id);
      else if (act === 'toggle') togglePublish(coll, id);
      else if (act === 'view') openDetail(coll, id, btn);
      else if (act === 'main') makeMain(id);
      else if (act === 'reserve') reservePet(id);
      return;
    }
    const add = e.target.closest('[data-add]');
    if (add) { openForm(add.dataset.add, null, add); return; }
    const quick = e.target.closest('[data-quick]');
    if (quick) {
      const coll = quick.dataset.quick;
      location.hash = `#${coll}`;
      openForm(coll, null, $(`[data-panel="${coll}"] .toolbar__add`));
    }
  });

  /* =========================================================
     Просмотр заявки / анкеты
     ========================================================= */
  const detailDialog = $('#detailDialog');

  function openDetail(coll, id, opener, { refresh = false } = {}) {
    const item = data[coll].find((x) => x.id === id);
    if (!item) return;
    const tel = esc(item.phone.replace(/[^\d+]/g, ''));
    let body;
    let extra = '';
    if (coll === 'applications') {
      const pet = data.pets.find((p) => p.id === item.petId);
      $('#detailTitle').textContent = 'Заявка «Хочу забрать домой»';
      body = `
        <div class="detail-pet">
          ${pet ? `<img ${imgAttrs(pet.photo, pet.name)} alt="" width="64" height="64">` : ''}
          <div><div class="cell-title">${esc(item.petName)}</div>
          <div class="cell-sub">${pet ? `${esc(S.SPECIES[pet.species])} · ${esc(S.formatAge(pet.ageMonths))} · ${esc(S.PET_STATUS[pet.status])}` : 'Карточка питомца удалена'}</div></div>
        </div>
        <dl class="detail-list">
          <dt>Заявитель</dt><dd>${esc(item.name)}</dd>
          <dt>Телефон</dt><dd><a class="phone-link" href="tel:${tel}">${esc(item.phone)}</a></dd>
          <dt>Получена</dt><dd>${esc(S.formatDateTime(item.createdAt))}</dd>
          <dt>Источник</dt><dd>${item.source === 'site' ? 'Форма на сайте (демо)' : 'Демо-данные'}</dd>
          <dt>Комментарий</dt><dd>${item.comment ? `<div class="detail-comment">${esc(item.comment)}</div>` : '—'}</dd>
        </dl>`;
      if (item.status === 'approved' && pet && pet.status === 'available') {
        extra = `<button class="btn btn--ghost" type="button" data-act="reserve" data-id="${esc(pet.id)}">${icon('i-home')}Забронировать ${esc(pet.name)}</button>`;
      }
    } else {
      $('#detailTitle').textContent = 'Анкета волонтёра';
      body = `
        <dl class="detail-list">
          <dt>Имя</dt><dd>${esc(item.name)}</dd>
          <dt>Телефон</dt><dd><a class="phone-link" href="tel:${tel}">${esc(item.phone)}</a></dd>
          <dt>Направление</dt><dd>${esc(item.direction)}</dd>
          <dt>Получена</dt><dd>${esc(S.formatDateTime(item.createdAt))}</dd>
          <dt>О себе</dt><dd>${item.comment ? `<div class="detail-comment">${esc(item.comment)}</div>` : '—'}</dd>
        </dl>`;
    }
    $('#detailBody').innerHTML = body;
    $('#detailFoot').innerHTML = `
      <label class="sr-only" for="detailStatus">Статус</label>
      ${statusSelect(coll, item.id, item.status, STATUS_MAPS[coll], 'Статус').replace('<select ', '<select id="detailStatus" ')}
      ${extra}
      <span class="spacer"></span>
      <button class="btn btn--quiet" type="button" data-act="delete" data-coll="${coll}" data-id="${esc(item.id)}">${icon('i-trash')}Удалить</button>
      <button class="btn btn--primary" type="button" data-close>Готово</button>`;
    if (refresh) { $('#detailStatus').focus(); return; }
    showModal(detailDialog, opener);
    $('#detailStatus').focus();
  }

  function reservePet(petId) {
    const pet = data.pets.find((p) => p.id === petId);
    if (!pet) return;
    pet.status = 'reserved';
    if (!persist()) { pet.status = 'available'; return; }
    toast(`${pet.name} забронирован(а) — на сайте появится отметка`);
    const appSel = $('#detailStatus');
    if (appSel) openDetail('applications', appSel.dataset.id, null, { refresh: true });
    render();
  }

  /* =========================================================
     Сброс демо-данных
     ========================================================= */
  $('#resetDemo').addEventListener('click', async () => {
    const ok = await confirmAction({
      title: 'Сбросить демо-данные?',
      text: 'Все изменения, заявки и анкеты в этом браузере будут заменены исходными демо-данными. Это действие нельзя отменить.',
      okLabel: 'Сбросить',
    });
    if (!ok) return;
    try {
      data = S.reset();
    } catch (e) {
      toast('Не удалось сбросить данные', { type: 'error' });
      return;
    }
    Object.keys(filters).forEach((k) => Object.keys(filters[k]).forEach((key) => { filters[k][key] = ''; }));
    $$('[data-filter]').forEach((el) => { el.value = ''; });
    render();
    toast('Демо-данные восстановлены');
    $('#resetDemo').focus();
  });

  /* =========================================================
     Синхронизация с сайтом в соседней вкладке
     ========================================================= */
  window.addEventListener('storage', (e) => {
    if (e.key !== S.KEY) return;
    const before = new Set(data.applications.map((a) => a.id));
    const beforeVol = new Set(data.volunteers.map((v) => v.id));
    data = S.load();
    const newApps = data.applications.filter((a) => !before.has(a.id));
    const newVols = data.volunteers.filter((v) => !beforeVol.has(v.id));
    // Не перерисовываем открытую форму, только списки
    render();
    if (newApps.length) toast(`Новая заявка с сайта: ${newApps[0].name} → ${newApps[0].petName}`);
    else if (newVols.length) toast(`Новая анкета волонтёра: ${newVols[0].name}`);
    else toast('Данные обновлены в другой вкладке');
  });

  /* Старт */
  route();
})();

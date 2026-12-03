/* =========================================================
   «Добрые лапы» — логика публичного сайта
   ========================================================= */
(() => {
  'use strict';

  const S = window.DLStore;
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const esc = S.escapeHtml;
  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const reducedMotion = () => motionQuery.matches;

  let data = S.load();
  const PAGE_SIZE = 9;
  const state = { species: 'all', age: 'all', limit: PAGE_SIZE };

  /** Безопасное сохранение с понятной ошибкой */
  function persist() {
    try {
      S.save(data);
      return true;
    } catch (e) {
      toast('Не удалось сохранить: хранилище браузера переполнено или недоступно.', 'error');
      return false;
    }
  }

  /* ---------- Фото с заглушкой ---------- */
  function photoAttrs(src, label) {
    return `src="${esc(src || S.fallbackPhoto(label))}" data-fallback="${esc(label)}"`;
  }
  document.addEventListener('error', (e) => {
    const img = e.target;
    if (img.tagName === 'IMG' && img.dataset.fallback !== undefined && !img.dataset.failed) {
      img.dataset.failed = '1';
      img.src = S.fallbackPhoto(img.dataset.fallback);
    }
  }, true);

  /* ---------- Уведомления ---------- */
  const toastBox = $('#toasts');
  function toast(message, type = 'success') {
    const el = document.createElement('div');
    el.className = `toast toast--${type}`;
    el.innerHTML = `<svg class="icon" aria-hidden="true"><use href="#${type === 'error' ? 'i-alert' : 'i-check'}"/></svg><span>${esc(message)}</span>`;
    toastBox.appendChild(el);
    setTimeout(() => {
      el.classList.add('is-leaving');
      setTimeout(() => el.remove(), reducedMotion() ? 0 : 300);
    }, 4200);
  }

  /* =========================================================
     Шапка, меню, демо-плашка
     ========================================================= */
  const header = $('#header');
  const nav = $('#siteNav');
  const burger = $('#burger');
  const mobileQuery = window.matchMedia('(max-width: 900px)');

  function setMenu(open, { focus = false } = {}) {
    nav.classList.toggle('is-open', open);
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
    if (open) {
      nav.style.setProperty('--nav-top', `${header.getBoundingClientRect().bottom}px`);
      if (focus) $('.nav__link', nav)?.focus();
    }
  }
  burger.addEventListener('click', () => setMenu(burger.getAttribute('aria-expanded') !== 'true', { focus: true }));
  nav.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && nav.classList.contains('is-open')) {
      setMenu(false);
      burger.focus();
    }
  });
  document.addEventListener('click', (e) => {
    if (nav.classList.contains('is-open') && !nav.contains(e.target) && !burger.contains(e.target)) setMenu(false);
  });
  mobileQuery.addEventListener('change', () => setMenu(false));

  // Тень шапки при прокрутке
  const onScroll = () => header.classList.toggle('is-scrolled', window.scrollY > 8);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // Подсветка активного раздела в меню
  const navLinks = $$('.nav__link');
  const sectionObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      navLinks.forEach((link) => {
        const active = link.getAttribute('href') === `#${entry.target.id}`;
        link.classList.toggle('is-active', active);
        if (active) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      });
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  ['top', 'pets', 'help', 'news', 'stories', 'contacts'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) sectionObserver.observe(el);
  });

  // Демо-плашка
  const DEMO_BAR_KEY = 'dobrye-lapy:demo-bar-hidden';
  const demoBar = $('#demoBar');
  if (sessionStorage.getItem(DEMO_BAR_KEY)) demoBar.hidden = true;
  $('#demoBarClose').addEventListener('click', () => {
    demoBar.hidden = true;
    sessionStorage.setItem(DEMO_BAR_KEY, '1');
    $('#main').focus({ preventScroll: true });
  });

  // Наверх
  $('#toTop').addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: reducedMotion() ? 'auto' : 'smooth' });
    $('.logo').focus({ preventScroll: true });
  });
  $('#year').textContent = new Date().getFullYear();

  /* =========================================================
     Питомцы
     ========================================================= */
  const petsGrid = $('#petsGrid');
  const petsEmpty = $('#petsEmpty');
  const petsInfo = $('#petsInfo');
  const ageFilter = $('#ageFilter');
  const resetBtn = $('#resetFilters');
  const showMoreBtn = $('#showMore');
  const chips = $$('.chip[data-species]');

  const publicPets = () =>
    data.pets
      .filter((p) => p.status !== 'adopted')
      .sort((a, b) => (a.status === 'reserved') - (b.status === 'reserved') || new Date(b.createdAt) - new Date(a.createdAt));

  const filteredPets = () =>
    publicPets().filter((p) =>
      (state.species === 'all' || p.species === state.species) &&
      (state.age === 'all' || S.ageGroup(p.ageMonths) === state.age));

  function petCard(p, i) {
    const reserved = p.status === 'reserved';
    const sexWord = p.sex === 'f' ? (p.species === 'cat' ? 'Кошечка' : 'Девочка') : (p.species === 'cat' ? 'Котик' : 'Мальчик');
    const traits = (p.traits || []).slice(0, 4).map((t) => `<li>${esc(t)}</li>`).join('');
    return `
      <li style="--i:${i % PAGE_SIZE}">
        <article class="pet-card" aria-labelledby="pet-${esc(p.id)}">
          <div class="pet-card__media">
            <img ${photoAttrs(p.photo, p.name)} alt="${esc(S.SPECIES[p.species])} по кличке ${esc(p.name)}" loading="lazy" width="600" height="495">
            <div class="pet-card__badges">
              <span class="tag">${esc(sexWord)}</span>
              ${reserved ? '<span class="tag tag--orange">Забронирован</span>' : ''}
            </div>
          </div>
          <div class="pet-card__body">
            <div class="pet-card__head">
              <h3 class="pet-card__name" id="pet-${esc(p.id)}">${esc(p.name)}</h3>
              <span class="pet-card__age">${esc(S.formatAge(p.ageMonths))}</span>
            </div>
            <p class="pet-card__character">${esc(p.character)}</p>
            ${traits ? `<ul class="traits" aria-label="Особенности">${traits}</ul>` : ''}
            <div class="pet-card__action">
              <button class="btn ${reserved ? 'btn--ghost' : 'btn--accent'} btn--block" type="button" data-adopt="${esc(p.id)}"
                aria-label="Хочу забрать домой: ${esc(p.name)}">
                <svg class="icon" aria-hidden="true"><use href="#i-heart"/></svg>Хочу забрать домой
              </button>
              ${reserved ? '<p class="pet-card__note">Уже есть заявка — можно встать в очередь</p>' : ''}
            </div>
          </div>
        </article>
      </li>`;
  }

  function renderPets({ announce = false, keepFocusOn = null } = {}) {
    const all = publicPets();
    const list = filteredPets();
    const shown = list.slice(0, state.limit);

    // Счётчики на чипсах
    $('[data-count="all"]').textContent = all.length;
    $('[data-count="cat"]').textContent = all.filter((p) => p.species === 'cat').length;
    $('[data-count="dog"]').textContent = all.filter((p) => p.species === 'dog').length;

    petsGrid.innerHTML = shown.map(petCard).join('');
    petsEmpty.hidden = list.length > 0;
    petsGrid.hidden = list.length === 0;

    const filtered = state.species !== 'all' || state.age !== 'all';
    resetBtn.hidden = !filtered;

    const rest = list.length - shown.length;
    showMoreBtn.hidden = rest <= 0;
    showMoreBtn.textContent = `Показать ещё ${Math.min(rest, PAGE_SIZE)}`;

    const word = S.plural(list.length, ['питомец', 'питомца', 'питомцев']);
    const text = list.length
      ? `Найдено: ${list.length} ${word}${filtered ? ' по выбранным фильтрам' : ''}`
      : 'По выбранным фильтрам никого нет';
    if (announce || petsInfo.textContent !== text) petsInfo.textContent = text;

    if (keepFocusOn) keepFocusOn.focus();
    renderHeroStats();
  }

  chips.forEach((chip) => {
    chip.addEventListener('click', () => {
      state.species = chip.dataset.species;
      state.limit = PAGE_SIZE;
      chips.forEach((c) => c.setAttribute('aria-pressed', String(c === chip)));
      renderPets({ announce: true });
    });
  });
  ageFilter.addEventListener('change', () => {
    state.age = ageFilter.value;
    state.limit = PAGE_SIZE;
    renderPets({ announce: true });
  });

  function resetFilters(focusTarget) {
    state.species = 'all';
    state.age = 'all';
    state.limit = PAGE_SIZE;
    ageFilter.value = 'all';
    chips.forEach((c) => c.setAttribute('aria-pressed', String(c.dataset.species === 'all')));
    renderPets({ announce: true });
    (focusTarget || chips[0]).focus();
  }
  resetBtn.addEventListener('click', () => resetFilters());
  $('#emptyReset').addEventListener('click', () => resetFilters());

  showMoreBtn.addEventListener('click', () => {
    const firstNew = state.limit;
    state.limit += PAGE_SIZE;
    renderPets();
    // Переводим фокус на первую новую карточку
    const btn = petsGrid.children[firstNew]?.querySelector('button');
    btn?.focus();
  });

  petsGrid.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-adopt]');
    if (btn) openAdopt(btn.dataset.adopt, btn);
  });

  /* =========================================================
     Сборы и помощь
     ========================================================= */
  const publishedCampaigns = () => data.campaigns.filter((c) => c.published);

  function progressHtml(c, { small = false, id = '' } = {}) {
    const pct = S.progress(c.raised, c.goal);
    const left = Math.max(0, c.goal - c.raised);
    return `
      <div class="progress ${small ? 'progress--sm' : ''}">
        <div class="progress__nums">
          <span class="progress__raised">${S.formatMoney(c.raised)}</span>
          <span class="progress__goal">из ${S.formatMoney(c.goal)}</span>
        </div>
        <div class="progress__track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"
             aria-label="Собрано ${pct}% от цели${id ? '' : `: ${esc(c.title)}`}" ${id ? `aria-labelledby="${id}"` : ''}>
          <div class="progress__bar" data-pct="${pct}"></div>
        </div>
        <div class="progress__meta">
          <span class="progress__pct">${pct}% собрано</span>
          <span>${left > 0 ? `осталось ${S.formatMoney(left)}` : 'цель достигнута — спасибо!'}</span>
        </div>
      </div>`;
  }

  function renderCampaigns() {
    const list = publishedCampaigns();
    const main = list[0];
    const box = $('#campaignMain');
    if (!main) {
      box.innerHTML = `
        <div class="campaign__top"><span class="tag tag--demo">Демонстрационный сбор</span></div>
        <h3 class="campaign__title" id="campaignTitle">Сейчас нет активных сборов</h3>
        <p class="campaign__text">Вы всё равно можете помочь кормом, вещами или стать волонтёром.</p>
        <div class="campaign__actions"><button class="btn btn--sage" type="button" data-volunteer="">Стать волонтёром</button></div>`;
    } else {
      box.innerHTML = `
        <div class="campaign__top">
          <span class="tag tag--demo">Демонстрационный сбор</span>
          <span class="tag">Актуальный сбор</span>
        </div>
        <h3 class="campaign__title" id="campaignTitle">${esc(main.title)}</h3>
        <p class="campaign__text">${esc(main.description)}</p>
        ${progressHtml(main)}
        <div class="campaign__actions">
          <button class="btn btn--accent" type="button" data-action="donate" data-campaign="${esc(main.id)}">
            <svg class="icon" aria-hidden="true"><use href="#i-heart"/></svg>Поддержать сбор
          </button>
          <button class="btn btn--ghost" type="button" data-volunteer="">Помочь делом</button>
        </div>`;
    }

    $('#campaignsMore').innerHTML = list.slice(1).map((c) => `
      <article class="card mini-campaign reveal is-visible">
        <div class="mini-campaign__head">
          <h3 class="mini-campaign__title">${esc(c.title)}</h3>
          <span class="tag tag--demo">Демо</span>
        </div>
        <p class="mini-campaign__text">${esc(c.description)}</p>
        ${progressHtml(c, { small: true })}
        <button class="btn btn--text" type="button" data-action="donate" data-campaign="${esc(c.id)}">
          Поддержать <svg class="icon" aria-hidden="true"><use href="#i-arrow"/></svg>
        </button>
      </article>`).join('');

    animateProgressBars();
  }

  // Заполнение шкал при появлении в зоне видимости
  const barObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.style.width = `${entry.target.dataset.pct}%`;
        barObserver.unobserve(entry.target);
      }
    });
  }, { threshold: .4 });
  function animateProgressBars() {
    $$('.progress__bar').forEach((bar) => {
      if (reducedMotion() || bar.dataset.ready) {
        bar.style.width = `${bar.dataset.pct}%`;
      } else {
        barObserver.observe(bar);
      }
      bar.dataset.ready = '1';
    });
  }

  // Список нужного
  const needsToggle = $('#needsToggle');
  needsToggle.addEventListener('click', () => {
    const open = needsToggle.getAttribute('aria-expanded') !== 'true';
    needsToggle.setAttribute('aria-expanded', String(open));
    $('#needsList').hidden = !open;
  });

  // Переход к анкете волонтёра (в т. ч. с предвыбранным направлением)
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-volunteer]');
    if (!btn) return;
    const direction = btn.dataset.volunteer;
    showVolunteerForm();
    if (direction) volDirection.value = direction;
    const target = $('#volunteer');
    target.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' });
    setTimeout(() => $('#volName').focus({ preventScroll: true }), reducedMotion() ? 0 : 450);
  });

  /* =========================================================
     Формы: валидация, маска телефона
     ========================================================= */
  // Кыргызстан: +996 XXX XXX XXX. Принимаем и местный формат 0XXX XXX XXX.
  function phoneDigits(value) {
    let d = value.replace(/\D/g, '');
    if (!d) return '';
    if (d.startsWith('996')) d = d.slice(3);
    else if (d[0] === '0') d = d.slice(1);
    return `996${d.slice(0, 9)}`;
  }

  function formatPhone(value) {
    const d = phoneDigits(value);
    if (!d) return '';
    const n = d.slice(3);
    let out = '+996';
    if (n.length) out += ` ${n.slice(0, 3)}`;
    if (n.length > 3) out += ` ${n.slice(3, 6)}`;
    if (n.length > 6) out += ` ${n.slice(6, 9)}`;
    return out;
  }

  function bindPhoneMask(input) {
    input.addEventListener('input', (e) => {
      if (e.inputType && e.inputType.startsWith('delete')) return; // даём спокойно стирать
      input.value = formatPhone(input.value);
    });
    input.addEventListener('blur', () => { input.value = formatPhone(input.value); });
    input.addEventListener('focus', () => { if (!input.value) input.value = '+996 '; });
    input.addEventListener('blur', () => { if (input.value.trim() === '+996') input.value = ''; });
  }

  const rules = {
    name(v) {
      v = v.trim();
      if (!v) return 'Укажите, как к вам обращаться';
      if (v.length < 2) return 'Имя должно быть не короче 2 букв';
      if (!/^[A-Za-zА-Яа-яЁё][A-Za-zА-Яа-яЁё\s'’-]*$/.test(v)) return 'Используйте только буквы, пробел и дефис';
      return '';
    },
    phone(v) {
      const d = phoneDigits(v);
      if (!d || d === '996') return 'Укажите номер телефона';
      if (d.length !== 12) return 'Введите номер полностью: +996 XXX XXX XXX';
      return '';
    },
    required(v, msg) { return v ? '' : msg; },
    checked(el, msg) { return el.checked ? '' : msg; },
  };

  function setError(input, message) {
    const field = input.closest('.field');
    const err = document.getElementById(`${input.id}-error`);
    input.setAttribute('aria-invalid', message ? 'true' : 'false');
    field.classList.toggle('has-error', !!message);
    field.classList.toggle('is-valid', !message && input.type !== 'checkbox' && !!input.value);
    if (err) err.textContent = message || '';
  }

  /**
   * Подключает валидацию к форме.
   * checks: { inputId: () => 'текст ошибки' | '' }
   */
  function setupValidation(form, checks, summary) {
    const touched = new Set();
    const validateOne = (id) => {
      const msg = checks[id]();
      setError(document.getElementById(id), msg);
      return msg;
    };
    Object.keys(checks).forEach((id) => {
      const el = document.getElementById(id);
      el.addEventListener('blur', () => { touched.add(id); if (el.value || el.type === 'checkbox') validateOne(id); });
      el.addEventListener('input', () => { if (touched.has(id) || el.closest('.field').classList.contains('has-error')) validateOne(id); });
      el.addEventListener('change', () => { if (el.type === 'checkbox' || el.tagName === 'SELECT') validateOne(id); });
    });
    return {
      validateAll() {
        const invalid = Object.keys(checks).filter((id) => validateOne(id));
        if (invalid.length) {
          summary.hidden = false;
          const n = invalid.length;
          summary.textContent = `Проверьте ${n} ${S.plural(n, ['поле', 'поля', 'полей'])} — подсказки под каждым из них.`;
          document.getElementById(invalid[0]).focus();
          return false;
        }
        summary.hidden = true;
        return true;
      },
      reset() {
        form.reset();
        touched.clear();
        summary.hidden = true;
        Object.keys(checks).forEach((id) => {
          const el = document.getElementById(id);
          setError(el, '');
          el.closest('.field').classList.remove('is-valid');
        });
      },
    };
  }

  function bindCounter(textarea, counter) {
    const max = Number(textarea.maxLength) || 500;
    const update = () => {
      counter.textContent = `${textarea.value.length} / ${max}`;
      counter.classList.toggle('is-limit', textarea.value.length >= max * .9);
    };
    textarea.addEventListener('input', update);
    update();
    return update;
  }

  /* ---------- Анкета волонтёра ---------- */
  const volForm = $('#volunteerForm');
  const volDirection = $('#volDirection');
  volDirection.insertAdjacentHTML('beforeend',
    S.VOL_DIRECTIONS.map((d) => `<option value="${esc(d)}">${esc(d)}</option>`).join(''));
  bindPhoneMask($('#volPhone'));
  const volCounter = bindCounter($('#volComment'), $('#volComment-count'));

  const volValidation = setupValidation(volForm, {
    volName: () => rules.name($('#volName').value),
    volPhone: () => rules.phone($('#volPhone').value),
    volDirection: () => rules.required(volDirection.value, 'Выберите, чем хотите помогать'),
    volConsent: () => rules.checked($('#volConsent'), 'Подтвердите, что поняли условия демо-режима'),
  }, $('#volunteerSummary'));

  volForm.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!volValidation.validateAll()) return;
    const item = {
      id: S.uid('vol'),
      name: $('#volName').value.trim(),
      phone: formatPhone($('#volPhone').value),
      direction: volDirection.value,
      comment: $('#volComment').value.trim(),
      status: 'new',
      createdAt: new Date().toISOString(),
    };
    data.volunteers.unshift(item);
    if (!persist()) { data.volunteers.shift(); return; }
    $('#volunteerSuccessText').textContent =
      `Спасибо, ${item.name}! Это демо-режим: анкета «${item.direction}» сохранена только в вашем браузере и видна в админ-панели. Никто вам не позвонит.`;
    volForm.hidden = true;
    const success = $('#volunteerSuccess');
    success.hidden = false;
    success.focus();
    toast('Демо-анкета волонтёра сохранена');
  });

  function showVolunteerForm() {
    if (!volForm.hidden) return;
    volValidation.reset();
    volCounter();
    $('#volunteerSuccess').hidden = true;
    volForm.hidden = false;
  }
  $('#volunteerAgain').addEventListener('click', () => {
    showVolunteerForm();
    $('#volName').focus();
  });

  /* =========================================================
     Модальные окна
     ========================================================= */
  let lastOpener = null;

  function openDialog(dialog, opener) {
    lastOpener = opener || document.activeElement;
    setMenu(false);
    dialog.showModal();
    document.body.classList.add('modal-open');
  }

  $$('dialog.modal').forEach((dialog) => {
    dialog.addEventListener('close', () => {
      document.body.classList.remove('modal-open');
      if (lastOpener && document.contains(lastOpener)) lastOpener.focus();
      lastOpener = null;
    });
    // Закрытие по клику на подложку
    dialog.addEventListener('mousedown', (e) => { dialog._downOnBackdrop = e.target === dialog; });
    dialog.addEventListener('click', (e) => {
      if (e.target === dialog && dialog._downOnBackdrop) dialog.close();
    });
    dialog.addEventListener('click', (e) => {
      if (e.target.closest('[data-close]')) dialog.close();
    });
  });

  /* ---------- Заявка «Хочу забрать домой» ---------- */
  const adoptDialog = $('#adoptDialog');
  const adoptForm = $('#adoptForm');
  const adoptSelect = $('#adoptPetSelect');
  const adoptPetBox = $('#adoptPet');
  bindPhoneMask($('#adoptPhone'));
  const adoptCounter = bindCounter($('#adoptComment'), $('#adoptComment-count'));

  const adoptValidation = setupValidation(adoptForm, {
    adoptPetSelect: () => rules.required(adoptSelect.value, 'Выберите питомца'),
    adoptName: () => rules.name($('#adoptName').value),
    adoptPhone: () => rules.phone($('#adoptPhone').value),
    adoptConsent: () => rules.checked($('#adoptConsent'), 'Подтвердите, что поняли условия демо-режима'),
  }, $('#adoptSummary'));

  function renderAdoptPet() {
    const p = data.pets.find((x) => x.id === adoptSelect.value);
    if (!p) { adoptPetBox.innerHTML = ''; return; }
    adoptPetBox.innerHTML = `
      <img ${photoAttrs(p.photo, p.name)} alt="" width="76" height="76">
      <div>
        <p class="adopt-pet__name">${esc(p.name)}</p>
        <p class="adopt-pet__meta">${esc(S.SPECIES[p.species])} · ${esc(S.formatAge(p.ageMonths))}</p>
        ${p.status === 'reserved' ? '<p class="adopt-pet__warn">Питомец забронирован — заявка попадёт в лист ожидания</p>' : ''}
      </div>`;
  }

  function fillPetOptions(selectedId) {
    const pets = publicPets();
    adoptSelect.innerHTML = '<option value="">Выберите питомца</option>' + pets.map((p) =>
      `<option value="${esc(p.id)}">${esc(p.name)} — ${esc(S.SPECIES[p.species].toLowerCase())}, ${esc(S.formatAge(p.ageMonths))}${p.status === 'reserved' ? ' (забронирован)' : ''}</option>`).join('');
    adoptSelect.value = pets.some((p) => p.id === selectedId) ? selectedId : '';
  }

  function setAdoptView(view) {
    $$('[data-view]', adoptDialog).forEach((v) => { v.hidden = v.dataset.view !== view; });
  }

  function openAdopt(petId, opener) {
    adoptValidation.reset();
    fillPetOptions(petId);
    adoptCounter();
    renderAdoptPet();
    setAdoptView('form');
    openDialog(adoptDialog, opener);
    (adoptSelect.value ? $('#adoptName') : adoptSelect).focus();
  }

  adoptSelect.addEventListener('change', renderAdoptPet);

  adoptForm.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!adoptValidation.validateAll()) return;
    const pet = data.pets.find((p) => p.id === adoptSelect.value);
    const item = {
      id: S.uid('app'),
      petId: pet.id,
      petName: pet.name,
      name: $('#adoptName').value.trim(),
      phone: formatPhone($('#adoptPhone').value),
      comment: $('#adoptComment').value.trim(),
      status: 'new',
      createdAt: new Date().toISOString(),
      source: 'site',
    };
    data.applications.unshift(item);
    if (!persist()) { data.applications.shift(); return; }
    $('#adoptSuccessText').textContent =
      `Это демо-режим: заявка на знакомство (питомец — «${pet.name}») сохранена только в вашем браузере и видна в админ-панели. Никто её не получит и не позвонит вам. В рабочей версии куратор связался бы с вами в течение дня.`;
    setAdoptView('success');
    $('[data-view="success"]', adoptDialog).focus();
    toast(`Демо-заявка сохранена: ${pet.name}`);
  });

  $('#adoptMore').addEventListener('click', () => {
    lastOpener = null;
    adoptDialog.close();
    resetFilters();
    $('#pets').scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth' });
  });

  /* ---------- Демо-пожертвование ---------- */
  const donateDialog = $('#donateDialog');
  const donateForm = $('#donateForm');
  const donateCampaign = $('#donateCampaign');
  const customField = $('#customAmountField');
  const customInput = $('#customAmount');

  function openDonate(campaignId, opener) {
    const list = publishedCampaigns();
    if (!list.length) {
      toast('Сейчас нет активных сборов — загляните позже', 'error');
      return;
    }
    donateCampaign.innerHTML = list.map((c) =>
      `<option value="${esc(c.id)}">${esc(c.title)} — ${S.progress(c.raised, c.goal)}%</option>`).join('');
    donateCampaign.value = list.some((c) => c.id === campaignId) ? campaignId : list[0].id;
    donateForm.reset();
    donateCampaign.value = list.some((c) => c.id === campaignId) ? campaignId : list[0].id;
    customField.hidden = true;
    setError(customInput, '');
    openDialog(donateDialog, opener);
    donateCampaign.focus();
  }

  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action="donate"]');
    if (btn) openDonate(btn.dataset.campaign, btn);
  });

  donateForm.addEventListener('change', (e) => {
    if (e.target.name === 'amount') {
      customField.hidden = e.target.value !== 'custom';
      if (!customField.hidden) customInput.focus();
      else setError(customInput, '');
    }
  });
  customInput.addEventListener('input', () => {
    if (customInput.closest('.field').classList.contains('has-error')) validateCustom();
  });

  function validateCustom() {
    const v = Number(customInput.value);
    let msg = '';
    if (!customInput.value) msg = 'Введите сумму';
    else if (!Number.isFinite(v) || v < 50) msg = 'Минимальная сумма — 50 сом';
    else if (v > 1000000) msg = 'Максимальная сумма — 1 000 000 сом';
    setError(customInput, msg);
    return !msg;
  }

  donateForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const choice = donateForm.elements.amount.value;
    if (choice === 'custom' && !validateCustom()) { customInput.focus(); return; }
    const amount = choice === 'custom' ? Math.round(Number(customInput.value)) : Number(choice);
    const c = data.campaigns.find((x) => x.id === donateCampaign.value);
    if (!c) return;
    c.raised = Math.round((Number(c.raised) || 0) + amount);
    if (!persist()) { c.raised -= amount; return; }
    donateDialog.close();
    renderCampaigns();
    toast(`Демо-взнос ${S.formatMoney(amount)} отмечен. Деньги не списывались.`);
  });

  /* =========================================================
     Новости (+ добавление в календарь .ics)
     ========================================================= */
  function newsCard(n) {
    const date = S.parseDate(n.eventDate);
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const past = date && date < today;
    const dateBlock = date
      ? `<div class="news-date ${past ? 'news-date--muted' : ''}" aria-hidden="true">
           <span class="news-date__day">${date.getDate()}</span>
           <span class="news-date__month">${date.toLocaleDateString('ru-RU', { month: 'short' }).replace('.', '')}</span>
         </div>`
      : `<div class="news-date news-date--muted" aria-hidden="true"><svg class="icon" style="width:28px;height:28px"><use href="#i-paw"/></svg></div>`;
    const meta = [];
    if (date) meta.push(`<span><svg class="icon" aria-hidden="true"><use href="#i-calendar"/></svg>${esc(S.formatDate(n.eventDate, { day: 'numeric', month: 'long', weekday: 'long' }))}${n.eventTime ? `, ${esc(n.eventTime)}` : ''}</span>`);
    if (n.place) meta.push(`<span><svg class="icon" aria-hidden="true"><use href="#i-pin"/></svg>${esc(n.place)}</span>`);
    let action = '';
    if (date && !past) {
      action = `<button class="btn btn--ghost btn--sm" type="button" data-ics="${esc(n.id)}" aria-label="Добавить в календарь: ${esc(n.title)}">
        <svg class="icon" aria-hidden="true"><use href="#i-calendar"/></svg>В календарь</button>`;
    } else if (past) {
      action = '<p class="news-card__past">Событие уже прошло</p>';
    }
    return `
      <li>
        <article class="card news-card">
          <div class="news-card__top">
            <span class="tag ${n.category === 'food' ? 'tag--orange' : ''}">${esc(S.NEWS_CATEGORY[n.category] || 'Новость')}</span>
            ${dateBlock}
          </div>
          <h3 class="news-card__title">${esc(n.title)}</h3>
          <p class="news-card__text">${esc(n.text)}</p>
          ${meta.length ? `<p class="news-card__meta">${meta.join('')}</p>` : ''}
          ${action}
        </article>
      </li>`;
  }

  function renderNews() {
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const list = data.news.filter((n) => n.published).sort((a, b) => {
      const da = S.parseDate(a.eventDate); const db = S.parseDate(b.eventDate);
      const fa = da && da >= today; const fb = db && db >= today;
      if (fa !== fb) return fa ? -1 : 1;           // будущие события — первыми
      if (fa && fb) return da - db;                // ближайшие раньше
      return new Date(b.createdAt) - new Date(a.createdAt);
    });
    $('#newsGrid').innerHTML = list.map(newsCard).join('');
    $('#newsEmpty').hidden = list.length > 0;
  }

  const icsEscape = (s) => String(s || '').replace(/\\/g, '\\\\').replace(/[,;]/g, (m) => `\\${m}`).replace(/\r?\n/g, '\\n');
  const icsDate = (d) => `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;

  function downloadIcs(n) {
    const start = S.parseDate(n.eventDate);
    if (!start) return;
    let dtStart = `DTSTART;VALUE=DATE:${icsDate(start)}`;
    let dtEnd;
    const t = /(\d{1,2}):(\d{2})\s*[–-]\s*(\d{1,2}):(\d{2})/.exec(n.eventTime || '');
    if (t) {
      const pad = (x) => String(x).padStart(2, '0');
      dtStart = `DTSTART:${icsDate(start)}T${pad(t[1])}${t[2]}00`;
      dtEnd = `DTEND:${icsDate(start)}T${pad(t[3])}${t[4]}00`;
    } else {
      const next = new Date(start); next.setDate(next.getDate() + 1);
      dtEnd = `DTEND;VALUE=DATE:${icsDate(next)}`;
    }
    const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
    const ics = [
      'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Dobrye Lapy//Demo//RU', 'CALSCALE:GREGORIAN',
      'BEGIN:VEVENT', `UID:${n.id}@dobrye-lapy.example`, `DTSTAMP:${stamp}`, dtStart, dtEnd,
      `SUMMARY:${icsEscape(`${n.title} — Добрые лапы`)}`, `DESCRIPTION:${icsEscape(n.text)}`,
      `LOCATION:${icsEscape(n.place)}`, 'END:VEVENT', 'END:VCALENDAR',
    ].join('\r\n');
    const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `dobrye-lapy-${n.eventDate}.ics`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast('Файл события скачан — откройте его, чтобы добавить в календарь');
  }

  $('#newsGrid').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-ics]');
    if (!btn) return;
    const n = data.news.find((x) => x.id === btn.dataset.ics);
    if (n) downloadIcs(n);
  });

  /* =========================================================
     Достижения и истории
     ========================================================= */
  function statValues() {
    const st = data.settings;
    return {
      adopted: S.adoptedTotal(data),
      volunteers: (Number(st.volunteersBase) || 0) + data.volunteers.filter((v) => v.status === 'active').length,
      food: Number(st.foodKg) || 0,
      years: Math.max(1, new Date().getFullYear() - (Number(st.foundedYear) || 2017)),
      waiting: publicPets().filter((p) => p.status === 'available').length,
    };
  }

  function renderHeroStats() {
    const v = statValues();
    $('[data-stat="waiting"]').textContent = S.formatNumber(v.waiting);
    $('[data-stat="adopted"]').textContent = S.formatNumber(v.adopted);
    $('[data-stat="volunteers"]').textContent = S.formatNumber(v.volunteers);
  }

  function countUp(el, to) {
    const suffix = el.dataset.suffix || '';
    if (reducedMotion()) { el.textContent = S.formatNumber(to) + suffix; return; }
    const start = performance.now();
    const dur = 1600;
    const tick = (now) => {
      const t = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - t, 3);
      el.textContent = S.formatNumber(to * eased) + suffix;
      if (t < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  let statsAnimated = false;
  function renderStats() {
    const v = statValues();
    $('[data-years-label]').textContent = `${S.plural(v.years, ['год', 'года', 'лет'])} помогаем животным`;
    $$('[data-stat-key]').forEach((el) => {
      const to = v[el.dataset.statKey];
      el.dataset.to = to;
      if (statsAnimated || reducedMotion()) el.textContent = S.formatNumber(to) + (el.dataset.suffix || '');
    });
  }
  const statsObserver = new IntersectionObserver((entries) => {
    if (entries.some((e) => e.isIntersecting)) {
      statsAnimated = true;
      $$('[data-stat-key]').forEach((el) => countUp(el, Number(el.dataset.to)));
      statsObserver.disconnect();
    }
  }, { threshold: .5 });
  statsObserver.observe($('.stats'));

  function renderStories() {
    const list = data.stories.filter((s) => s.published)
      .sort((a, b) => (S.parseDate(b.adoptedAt) || 0) - (S.parseDate(a.adoptedAt) || 0));
    $('#storiesGrid').innerHTML = list.map((s) => {
      const since = s.adoptedAt ? `Дома с ${S.formatDate(s.adoptedAt, { month: 'long', year: 'numeric' }).replace(' г.', '')}` : 'Уже дома';
      const long = (s.text || '').length > 170;
      return `
        <li>
          <article class="story">
            <div class="story__media">
              <img ${photoAttrs(s.photo, s.petName)} alt="${esc(s.petName)} в новом доме" loading="lazy" width="640" height="440">
              <span class="tag"><svg class="icon" aria-hidden="true"><use href="#i-home"/></svg>${esc(since)}</span>
            </div>
            <div class="story__body">
              <p class="story__name">${esc(s.petName)}</p>
              <h3 class="story__title">${esc(s.title)}</h3>
              <p class="story__text ${long ? 'is-clamped' : ''}" id="story-text-${esc(s.id)}">${esc(s.text)}</p>
              ${long ? `<button class="btn btn--text" type="button" data-story-toggle aria-expanded="false" aria-controls="story-text-${esc(s.id)}">Читать полностью <svg class="icon icon--chevron" aria-hidden="true"><use href="#i-chevron"/></svg></button>` : ''}
            </div>
          </article>
        </li>`;
    }).join('');
    $('#storiesEmpty').hidden = list.length > 0;
  }

  $('#storiesGrid').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-story-toggle]');
    if (!btn) return;
    const open = btn.getAttribute('aria-expanded') !== 'true';
    btn.setAttribute('aria-expanded', String(open));
    document.getElementById(btn.getAttribute('aria-controls')).classList.toggle('is-clamped', !open);
    btn.firstChild.textContent = open ? 'Свернуть ' : 'Читать полностью ';
  });

  /* =========================================================
     Контакты
     ========================================================= */
  $('#copyAddress').addEventListener('click', async () => {
    const text = $('#address').textContent.trim();
    try {
      await navigator.clipboard.writeText(text);
      toast('Адрес скопирован');
    } catch (e) {
      // Запасной вариант для старых браузеров / file://
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand && document.execCommand('copy');
      ta.remove();
      toast(ok ? 'Адрес скопирован' : `Не удалось скопировать. Адрес: ${text}`, ok ? 'success' : 'error');
    }
  });

  /* =========================================================
     Появление блоков при прокрутке
     ========================================================= */
  const revealObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        revealObserver.unobserve(entry.target);
      }
    });
  }, { threshold: .12, rootMargin: '0px 0px -40px 0px' });
  function observeReveal() {
    $$('.reveal:not(.is-visible)').forEach((el) => {
      if (reducedMotion()) el.classList.add('is-visible');
      else revealObserver.observe(el);
    });
  }

  /* =========================================================
     Запуск и синхронизация с админ-панелью
     ========================================================= */
  function renderAll() {
    renderPets();
    renderCampaigns();
    renderNews();
    renderStories();
    renderStats();
    observeReveal();
  }
  renderAll();

  // Изменения из админ-панели в другой вкладке появляются сразу
  window.addEventListener('storage', (e) => {
    if (e.key !== S.KEY) return;
    data = S.load();
    renderAll();
    if (adoptDialog.open && !$('[data-view="form"]', adoptDialog).hidden) {
      const current = adoptSelect.value;
      fillPetOptions(current);
      renderAdoptPet();
    }
  });
})();

/*
 * «Добрые лапы» — общее демо-хранилище для сайта и админ-панели.
 * Все данные живут в localStorage этого браузера. Это ДЕМО: настоящая
 * авторизация, защита персональных данных и приём платежей требуют backend.
 */
(function (global) {
  'use strict';

  const KEY = 'dobrye-lapy:data:v2';
  const VERSION = 1;
  const DAY = 864e5;

  const photo = (id, w = 900) =>
    `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${w}&q=75`;

  const isoOffset = (days) => new Date(Date.now() + days * DAY).toISOString();
  const dateOffset = (days) => {
    const d = new Date(Date.now() + days * DAY);
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  };

  const uid = (prefix = 'id') =>
    `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

  /* ---------- Справочники ---------- */
  const PET_STATUS = {
    available: 'Ищет дом',
    reserved: 'Забронирован',
    adopted: 'Пристроен',
  };
  const APP_STATUS = {
    new: 'Новая',
    progress: 'В работе',
    approved: 'Одобрена',
    rejected: 'Отклонена',
  };
  const VOL_STATUS = {
    new: 'Новая',
    contacted: 'Связались',
    active: 'Активный волонтёр',
    declined: 'Отказ',
  };
  const SPECIES = { cat: 'Кошка', dog: 'Собака' };
  const SPECIES_PLURAL = { cat: 'Кошки', dog: 'Собаки' };
  const NEWS_CATEGORY = {
    'open-day': 'День открытых дверей',
    food: 'Сбор корма',
    event: 'Событие',
    news: 'Новость приюта',
  };
  const VOL_DIRECTIONS = [
    'Выгул собак',
    'Социализация кошек',
    'Передержка',
    'Автоволонтёр',
    'Фото и соцсети',
    'Помощь на мероприятиях',
  ];
  const AGE_GROUPS = {
    baby: 'до 1 года',
    young: '1–3 года',
    adult: '3–7 лет',
    senior: 'от 7 лет',
  };

  /* ---------- Демо-данные ---------- */
  function seed() {
    return {
      version: VERSION,
      settings: {
        adoptedBase: 1240, // пристроено до запуска системы
        volunteersBase: 86,
        foodKg: 3400,
        foundedYear: 2017,
      },
      pets: [
        {
          id: 'pet_barney', name: 'Барни', species: 'dog', sex: 'm', ageMonths: 30,
          character: 'Спокойный и ласковый. Обожает долгие прогулки, чесание за ухом и тихие вечера у ног хозяина.',
          traits: ['ладит с детьми', 'знает команды', 'привит'],
          photo: photo('photo-1543466835-00a7907e9de1'), status: 'available', createdAt: isoOffset(-40),
        },
        {
          id: 'pet_murka', name: 'Мурка', species: 'cat', sex: 'f', ageMonths: 14,
          character: 'Нежная и любопытная. Первой встречает гостей и мурлычет, как маленький трактор.',
          traits: ['приучена к лотку', 'стерилизована'],
          photo: photo('photo-1514888286974-6c03e2ca1dba'), status: 'available', createdAt: isoOffset(-35),
        },
        {
          id: 'pet_luchik', name: 'Лучик', species: 'dog', sex: 'm', ageMonths: 4,
          character: 'Солнечный щенок, который радуется всему на свете. Быстро учится и очень любит людей.',
          traits: ['щенок', 'первые прививки', 'активный'],
          photo: photo('photo-1587300003388-59208cc962cb'), status: 'available', createdAt: isoOffset(-10),
        },
        {
          id: 'pet_sima', name: 'Сима', species: 'cat', sex: 'f', ageMonths: 86,
          character: 'Мудрая домоседка. Ценит тишину, мягкий плед и человека, который никуда не торопится.',
          traits: ['спокойная', 'для квартиры', 'стерилизована'],
          photo: photo('photo-1574158622682-e40e69881006'), status: 'available', createdAt: isoOffset(-80),
        },
        {
          id: 'pet_graf', name: 'Граф', species: 'dog', sex: 'm', ageMonths: 98,
          character: 'Благородный пёс с золотым сердцем. Идеальный компаньон для неспешных прогулок в парке.',
          traits: ['воспитанный', 'ладит с кошками'],
          photo: photo('photo-1552053831-71594a27632d'), status: 'available', createdAt: isoOffset(-120),
        },
        {
          id: 'pet_plombir', name: 'Пломбир', species: 'cat', sex: 'm', ageMonths: 5,
          character: 'Игривый котёнок-исследователь. Гоняет мячики, а потом засыпает прямо в ладонях.',
          traits: ['котёнок', 'игривый', 'приучен к лотку'],
          photo: photo('photo-1518791841217-8f162f1e1131'), status: 'available', createdAt: isoOffset(-6),
        },
        {
          id: 'pet_zhuzha', name: 'Жужа', species: 'dog', sex: 'f', ageMonths: 24,
          character: 'Компактная, весёлая и очень общительная. Подходит для квартиры и любит детей.',
          traits: ['небольшая', 'ладит с детьми'],
          photo: photo('photo-1583511655857-d19b40a7a54e'), status: 'reserved', createdAt: isoOffset(-28),
        },
        {
          id: 'pet_tisha', name: 'Тиша', species: 'cat', sex: 'm', ageMonths: 38,
          character: 'Деликатный кот-философ. Сначала присматривается, а потом становится самым преданным другом.',
          traits: ['кастрирован', 'спокойный'],
          photo: photo('photo-1495360010541-f48722b34f7d'), status: 'available', createdAt: isoOffset(-55),
        },
        {
          id: 'pet_busya', name: 'Буся', species: 'dog', sex: 'f', ageMonths: 18,
          character: 'Энергичная умница, обожает игры с мячом и бег. Ищет активную семью.',
          traits: ['активная', 'стерилизована', 'привита'],
          photo: photo('photo-1561037404-61cd46aa615b'), status: 'available', createdAt: isoOffset(-22),
        },
        {
          id: 'pet_markiz', name: 'Маркиз', species: 'cat', sex: 'm', ageMonths: 50,
          character: 'Величественный и общительный. Любит сидеть на подоконнике и комментировать птиц.',
          traits: ['кастрирован', 'ладит с собаками'],
          photo: photo('photo-1573865526739-10659fec78a5'), status: 'available', createdAt: isoOffset(-64),
        },
        {
          id: 'pet_nayda', name: 'Найда', species: 'dog', sex: 'f', ageMonths: 40,
          character: 'Преданная и умная собака. Уже нашла свою семью.',
          traits: ['пристроена'],
          photo: photo('photo-1530281700549-e82e7bf110d6'), status: 'adopted', createdAt: isoOffset(-200),
        },
      ],
      applications: [
        {
          id: 'app_1', petId: 'pet_murka', petName: 'Мурка', name: 'Анна Смирнова',
          phone: '+996 700 001 122', comment: 'Живу одна в двухкомнатной квартире, есть опыт с кошками. Могу приехать в выходные.',
          status: 'new', createdAt: isoOffset(-1), source: 'demo',
        },
        {
          id: 'app_2', petId: 'pet_barney', petName: 'Барни', name: 'Игорь Петров',
          phone: '+996 555 003 344', comment: 'Частный дом с участком, двое детей 8 и 11 лет.',
          status: 'progress', createdAt: isoOffset(-3), source: 'demo',
        },
        {
          id: 'app_3', petId: 'pet_zhuzha', petName: 'Жужа', name: 'Мария Кузнецова',
          phone: '+996 770 005 566', comment: '',
          status: 'approved', createdAt: isoOffset(-7), source: 'demo',
        },
      ],
      campaigns: [
        {
          id: 'camp_winter', title: 'Тёплая зима для хвостиков',
          description: 'Собираем на корм, утеплённые будки и сено для вольеров, чтобы 140 подопечных пережили морозы в тепле.',
          goal: 300000, raised: 184500, published: true, createdAt: isoOffset(-30),
        },
        {
          id: 'camp_graf', title: 'Операция для Графа',
          description: 'Графу нужна операция на суставе, чтобы он снова мог гулять без боли.',
          goal: 45000, raised: 31200, published: true, createdAt: isoOffset(-12),
        },
        {
          id: 'camp_cathouse', title: 'Новый кошачий домик',
          description: 'Ремонт и утепление комнаты для котят: полки, лежанки и новые переноски.',
          goal: 120000, raised: 26000, published: true, createdAt: isoOffset(-5),
        },
      ],
      news: [
        {
          id: 'news_openday', category: 'open-day', title: 'День открытых дверей',
          text: 'Приходите познакомиться с подопечными, погулять с собаками и выпить чаю с волонтёрами. Кураторы расскажут о каждом питомце.',
          eventDate: dateOffset(10), eventTime: '12:00–16:00', place: 'Приют «Добрые лапы»',
          published: true, createdAt: isoOffset(-2),
        },
        {
          id: 'news_food', category: 'food', title: 'Большой сбор корма в торговом центре',
          text: 'Будем ждать вас у пункта сбора с 11:00 до 19:00. Особенно нужны влажный корм для котят и крупы для собак.',
          eventDate: dateOffset(17), eventTime: '11:00–19:00', place: 'ТЦ «Солнечный», 1 этаж',
          published: true, createdAt: isoOffset(-4),
        },
        {
          id: 'news_walk', category: 'event', title: 'Субботний выгул с волонтёрами',
          text: 'Каждую субботу берём собак на прогулку по парку. Новичкам выдаём шлейку и проводим короткий инструктаж.',
          eventDate: dateOffset(4), eventTime: '10:00–13:00', place: 'Парк у реки',
          published: true, createdAt: isoOffset(-6),
        },
        {
          id: 'news_vet', category: 'news', title: 'В приюте появился свой ветеринарный кабинет',
          text: 'Благодаря вашей поддержке мы открыли кабинет для осмотров и прививок прямо на территории приюта.',
          eventDate: '', eventTime: '', place: '',
          published: true, createdAt: isoOffset(-15),
        },
      ],
      stories: [
        {
          id: 'story_nayda', petName: 'Найда', title: 'Из вольера — в загородный дом',
          text: 'Найда провела в приюте почти два года и боялась громких звуков. Сейчас она живёт за городом с семьёй Ковалёвых, охраняет сад и каждое утро встречает хозяев у калитки. «Она научила нас никуда не спешить», — пишут нам её люди.',
          photo: photo('photo-1601758228041-f3b2795255f1'), adoptedAt: dateOffset(-95), published: true,
        },
        {
          id: 'story_duo', petName: 'Кекс и Бублик', title: 'Двое — значит вдвое больше счастья',
          text: 'Братьев нашли в коробке у остановки. Мы мечтали пристроить их вместе — и чудо случилось: молодая пара взяла обоих. Теперь у Кекса и Бублика свой диван, походы на дачу и бесконечные игры.',
          photo: photo('photo-1548199973-03cce0bbc87b'), adoptedAt: dateOffset(-60), published: true,
        },
        {
          id: 'story_lastik', petName: 'Ластик', title: 'Самый пугливый кот стал хозяином дивана',
          text: 'Первые месяцы Ластик прятался под полкой и не давался в руки. Его новая хозяйка набралась терпения, и через пару недель кот уже спал у неё на подушке. Сегодня он встречает гостей громким «мяу».',
          photo: photo('photo-1526336024174-e58f5cdd8e13'), adoptedAt: dateOffset(-30), published: true,
        },
      ],
      volunteers: [
        {
          id: 'vol_1', name: 'Екатерина Орлова', phone: '+996 700 007 788', direction: 'Выгул собак',
          comment: 'Свободна по выходным, есть опыт с крупными собаками.', status: 'new', createdAt: isoOffset(-1),
        },
        {
          id: 'vol_2', name: 'Дмитрий Волков', phone: '+996 555 009 900', direction: 'Автоволонтёр',
          comment: 'Есть машина, могу возить животных в клинику.', status: 'contacted', createdAt: isoOffset(-5),
        },
        {
          id: 'vol_3', name: 'Ольга Соколова', phone: '+996 777 001 234', direction: 'Фото и соцсети',
          comment: 'Фотограф, хочу помочь с портфолио питомцев.', status: 'active', createdAt: isoOffset(-20),
        },
      ],
    };
  }

  /* ---------- Хранилище ---------- */
  function normalize(d) {
    const s = seed();
    ['pets', 'applications', 'campaigns', 'news', 'stories', 'volunteers'].forEach((k) => {
      if (!Array.isArray(d[k])) d[k] = [];
    });
    d.settings = Object.assign({}, s.settings, d.settings || {});
    return d;
  }

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const d = JSON.parse(raw);
        if (d && d.version === VERSION) return normalize(d);
      }
    } catch (e) {
      /* повреждённые данные — пересоздаём */
    }
    const d = seed();
    try { save(d); } catch (e) { /* localStorage недоступен — работаем в памяти */ }
    return d;
  }

  /** Сохраняет данные. Бросает исключение при переполнении хранилища. */
  function save(d) {
    localStorage.setItem(KEY, JSON.stringify(d));
  }

  function reset() {
    const d = seed();
    save(d);
    return d;
  }

  /* ---------- Форматирование ---------- */
  function plural(n, forms) {
    const a = Math.abs(n) % 100;
    const b = a % 10;
    if (a > 10 && a < 20) return forms[2];
    if (b > 1 && b < 5) return forms[1];
    if (b === 1) return forms[0];
    return forms[2];
  }

  function formatAge(months) {
    months = Math.max(0, Math.round(Number(months) || 0));
    if (months < 12) {
      const m = Math.max(1, months);
      return `${m} ${plural(m, ['месяц', 'месяца', 'месяцев'])}`;
    }
    const y = Math.floor(months / 12);
    const rest = months % 12;
    let out = `${y} ${plural(y, ['год', 'года', 'лет'])}`;
    if (rest && y < 3) out += ` ${rest} мес.`;
    return out;
  }

  function ageGroup(months) {
    if (months < 12) return 'baby';
    if (months < 36) return 'young';
    if (months < 84) return 'adult';
    return 'senior';
  }

  const moneyFmt = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 });
  const formatMoney = (n) => `${moneyFmt.format(Math.round(Number(n) || 0))} сом`;
  const formatNumber = (n) => moneyFmt.format(Math.round(Number(n) || 0));

  function parseDate(value) {
    if (!value) return null;
    // 'YYYY-MM-DD' трактуем как локальную дату, а не UTC
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      const [y, m, d] = value.split('-').map(Number);
      return new Date(y, m - 1, d);
    }
    const d = new Date(value);
    return isNaN(d) ? null : d;
  }

  function formatDate(value, opts) {
    const d = parseDate(value);
    if (!d) return '';
    return d.toLocaleDateString('ru-RU', opts || { day: 'numeric', month: 'long', year: 'numeric' });
  }

  function formatDateTime(value) {
    const d = parseDate(value);
    if (!d) return '';
    return d.toLocaleString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  }

  function progress(raised, goal) {
    const g = Number(goal) || 0;
    if (g <= 0) return 0;
    return Math.min(100, Math.max(0, Math.round(((Number(raised) || 0) / g) * 100)));
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str).replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    })[c]);
  }

  /** Заглушка, если фотография не загрузилась */
  function fallbackPhoto(label) {
    const text = escapeHtml((label || '').slice(0, 18));
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300">
      <rect width="400" height="300" fill="#E6EFE4"/>
      <g fill="#8FAE92" transform="translate(160 90) scale(3.4)">
        <ellipse cx="6" cy="9.5" rx="2" ry="2.6"/><ellipse cx="10" cy="5.5" rx="2" ry="2.7"/>
        <ellipse cx="14" cy="5.5" rx="2" ry="2.7"/><ellipse cx="18" cy="9.5" rx="2" ry="2.6"/>
        <path d="M12 11c-3 0-6 3.6-6 6.3 0 1.8 1.4 2.7 3 2.7 1.2 0 2-.6 3-.6s1.8.6 3 .6c1.6 0 3-.9 3-2.7C18 14.6 15 11 12 11z"/>
      </g>
      <text x="200" y="250" text-anchor="middle" font-family="sans-serif" font-size="22" fill="#3E5C46">${text}</text>
    </svg>`;
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  }

  /** Сколько животных пристроено всего */
  function adoptedTotal(d) {
    return (Number(d.settings.adoptedBase) || 0) + d.pets.filter((p) => p.status === 'adopted').length;
  }

  global.DLStore = {
    KEY, load, save, reset, seed, uid,
    PET_STATUS, APP_STATUS, VOL_STATUS, SPECIES, SPECIES_PLURAL, NEWS_CATEGORY, VOL_DIRECTIONS, AGE_GROUPS,
    plural, formatAge, ageGroup, formatMoney, formatNumber, formatDate, formatDateTime, parseDate,
    progress, escapeHtml, fallbackPhoto, adoptedTotal,
  };
})(window);

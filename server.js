'use strict';
/* gadget_master_kh — сервер сайту + CMS. Без зовнішніх залежностей. Потрібен Node.js 18+. */
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');

const ROOT = __dirname, DATA = path.join(ROOT, 'data'), UP = path.join(ROOT, 'uploads');
const PORT = +process.env.PORT || 3000;
const TRUST_PROXY = process.env.TRUST_PROXY === '1';
fs.mkdirSync(DATA, { recursive: true }); fs.mkdirSync(UP, { recursive: true });
const F = { content: path.join(DATA, 'content.json'), orders: path.join(DATA, 'orders.json'), admin: path.join(DATA, 'admin.json') };

const readJson = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return d; } };
const writeJson = (f, o) => { const t = f + '.tmp'; fs.writeFileSync(t, JSON.stringify(o, null, 2)); fs.renameSync(t, f); };

/* ---------- Контент за замовчуванням (збігається з текстами сайту) ---------- */
const DEFAULT_CONTENT = {
  contacts: {
    phone: '+380964471744', phoneText: '096 44 717 44',
    telegram: 'https://t.me/+380964471744', viber: 'viber://chat?number=%2B380964471744',
    instagram: 'https://instagram.com/gadget_master_kh',
    address: 'м. Харків, вул. Прикладна, 1', hours: 'Пн–Сб 10:00–19:00'
  },
  hero: {
    badge: 'Безкоштовна діагностика сьогодні',
    title: 'Ремонт телефонів та ПК в Харкові —', accent: 'за 30 хвилин, з гарантією',
    lead: 'Розбитий екран, «мертвий» акумулятор чи ноутбук, що гальмує? Дізнайтесь причину та точну ціну ще до початку ремонту. Не підійде — не платите за діагностику.',
    image: ''
  },
  services: [
    { title: 'Ремонт смартфонів і планшетів',
      desc: 'iPhone, Samsung, Xiaomi та інші. Повертаємо до життя пристрої після падінь, води та збоїв.',
      items: ['Заміна екрана та корпусу', 'Заміна акумулятора', 'Ремонт роз\'єму живлення', 'Прошивка та розблокування', 'Ремонт гарнітур та інших комплектуючих'],
      priceFrom: '300 грн', term: 'від 30 хв до 1 дня', image: '' },
    { title: 'Ремонт ПК та ноутбуків',
      desc: 'Лікуємо «залізо» й систему: від перегріву та шуму до повного відновлення даних.',
      items: ['Чистка від пилу та заміна термопасти', 'Встановлення та відновлення Windows', 'Заміна SSD, пам\'яті, клавіатури', 'Ремонт матриці та роз\'ємів', 'Видалення вірусів, апгрейд'],
      priceFrom: '400 грн', term: 'від 1 години до 2 днів', image: '' }
  ],
  stats: [
    { to: 5000, suffix: '+', label: 'відремонтованих пристроїв' },
    { to: 30, suffix: ' хв', label: 'типовий час ремонту' },
    { to: 12, suffix: ' міс.', label: 'максимальна гарантія' },
    { to: 98, suffix: '%', label: 'задоволених клієнтів' }
  ],
  reviews: [
    { name: 'Олег Р.', service: 'Заміна екрана', stars: 5, text: 'Розбив екран на iPhone ввечері, зранку вже написав у Telegram. Замінили за годину, ціна як і обіцяли. Рекомендую.' },
    { name: 'Марина К.', service: 'Чистка ноутбука', stars: 5, text: 'Ноутбук гудів як літак і вимикався. Почистили, поміняли термопасту — тепер тихий. Показали, що було всередині.' },
    { name: 'Дмитро С.', service: 'Виїзний ремонт', stars: 5, text: 'Майстер приїхав додому, замінив акумулятор на місці. Дуже зручно, коли немає часу їздити по місту.' }
  ],
  faq: [
    { q: 'Скільки коштує діагностика?', a: 'Діагностика безкоштовна. Якщо після неї ви вирішили не ремонтувати пристрій — ви нічого не платите.' },
    { q: 'Скільки триває ремонт?', a: 'Заміна екрана чи акумулятора зазвичай займає від 30 хвилин до години. Складніші випадки — до 1–2 днів. Точний термін скажемо після діагностики.' },
    { q: 'Яка гарантія на ремонт?', a: 'Ми даємо гарантію на виконану роботу та встановлені запчастини. Термін залежить від типу ремонту й вказується в гарантійному талоні.' },
    { q: 'Чи ремонтуєте ви техніку Apple?', a: 'Так, працюємо з iPhone, iPad та MacBook: заміна екрана, акумулятора, корпусу, роз\'єму та інші типові несправності.' },
    { q: 'Чи можете приїхати до мене?', a: 'Так, у нас є виїзний ремонт по Харкову. Зателефонуйте або напишіть — узгодимо зручний час.' },
    { q: 'Що, якщо пристрій не вдасться відремонтувати?', a: 'Ми одразу скажемо про це після діагностики й не братимемо плату за невдалу спробу, яку ви не погоджували.' }
  ],
  calc: {
    parts: {
      phone: [['Екран', 1500, 400], ['Акумулятор', 600, 250], ['Корпус / задня кришка', 500, 300], ['Роз\'єм живлення', 250, 350], ['Камера', 600, 250], ['Динамік / мікрофон', 250, 250]],
      tablet: [['Екран', 1800, 500], ['Акумулятор', 700, 300], ['Роз\'єм живлення', 300, 400], ['Корпус', 600, 350]],
      laptop: [['Матриця', 2500, 600], ['Клавіатура', 700, 350], ['Акумулятор', 1500, 250], ['SSD / HDD', 1200, 300], ['Оперативна пам\'ять', 900, 200], ['Система охолодження', 600, 450], ['Роз\'єм живлення', 300, 500]],
      pc: [['Блок живлення', 1500, 250], ['Відеокарта', 5000, 250], ['SSD / HDD', 1200, 250], ['Оперативна пам\'ять', 900, 200], ['Материнська плата', 3500, 500], ['Кулер / охолодження', 500, 250]],
      headset: [['Акумулятор', 250, 250], ['Динамік', 200, 250], ['Роз\'єм зарядки', 150, 300]]
    },
    fixed: { soft: { min: 300, max: 700 }, clean: { min: 300, max: 600 } }
  }
};
// parts зберігаємо як об'єкти {name, part, work}
for (const d of Object.keys(DEFAULT_CONTENT.calc.parts)) DEFAULT_CONTENT.calc.parts[d] = DEFAULT_CONTENT.calc.parts[d].map(([name, part, work]) => ({ name, part, work }));

const STATUSES = { new: 'Нова', work: 'В роботі', parts: 'Очікує деталь', ready: 'Готово до видачі', done: 'Видано', cancel: 'Скасовано' };

const BAD = new Set(['__proto__', 'constructor', 'prototype']);
function merge(a, b) {
  if (Array.isArray(b)) return b;
  if (b && typeof b === 'object') {
    const o = { ...(a && typeof a === 'object' && !Array.isArray(a) ? a : {}) };
    for (const k of Object.keys(b)) if (!BAD.has(k)) o[k] = merge(o[k], b[k]);
    return o;
  }
  return b === undefined ? a : b;
}
const getContent = () => merge(DEFAULT_CONTENT, readJson(F.content, {}));

/* ---------- Адміністратор ---------- */
const hashPw = (pw, salt = crypto.randomBytes(16).toString('hex')) => ({ salt, hash: crypto.scryptSync(pw, salt, 64).toString('hex') });
let admin = readJson(F.admin, null);
if (!admin) {
  const pw = process.env.ADMIN_PASSWORD || crypto.randomBytes(7).toString('base64url');
  admin = { login: 'Admin', ...hashPw(pw) };
  writeJson(F.admin, admin);
  console.log('\n=====================================================');
  console.log(' Створено адміністратора.  Логін: Admin');
  console.log(' Пароль: ' + pw);
  console.log(' ЗБЕРЕЖІТЬ ЙОГО та змініть у розділі «Безпека».');
  console.log('=====================================================\n');
}
const checkPw = (pw) => {
  const h = crypto.scryptSync(String(pw), admin.salt, 64), b = Buffer.from(admin.hash, 'hex');
  return h.length === b.length && crypto.timingSafeEqual(h, b);
};

const sessions = new Map(); // token -> expires
const SESSION_MS = 8 * 3600 * 1000;
const parseCookies = (req) => Object.fromEntries((req.headers.cookie || '').split(';').map(s => s.trim().split('=')).filter(a => a[0]).map(([k, ...v]) => [k, v.join('=')]));
function isAdmin(req) {
  const t = parseCookies(req).sid, exp = t && sessions.get(t);
  if (!exp) return false;
  if (exp < Date.now()) { sessions.delete(t); return false; }
  return true;
}
setInterval(() => { const n = Date.now(); for (const [t, e] of sessions) if (e < n) sessions.delete(t); }, 600000).unref();

/* ---------- Обмеження частоти ---------- */
const buckets = new Map();
function limited(key, max, windowMs) {
  const now = Date.now(), arr = (buckets.get(key) || []).filter(t => now - t < windowMs);
  if (arr.length >= max) { buckets.set(key, arr); return true; }
  arr.push(now); buckets.set(key, arr); return false;
}
setInterval(() => buckets.clear(), 3600000).unref();
const ipOf = (req) => (TRUST_PROXY && String(req.headers['x-forwarded-for'] || '').split(',')[0].trim()) || req.socket.remoteAddress || '?';

/* ---------- Допоміжне ---------- */
function send(res, status, obj, headers = {}) {
  const b = JSON.stringify(obj);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers });
  res.end(b);
}
const httpErr = (status, message) => Object.assign(new Error(message), { status });
function readBody(req, limit = 200 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0; const ch = [];
    req.on('data', c => { size += c.length; if (size > limit) { reject(httpErr(413, 'Занадто великий запит')); req.destroy(); return; } ch.push(c); });
    req.on('end', () => { try { resolve(ch.length ? JSON.parse(Buffer.concat(ch).toString('utf8')) : {}); } catch { reject(httpErr(400, 'Невірний формат даних')); } });
    req.on('error', reject);
  });
}
const str = (v, max) => String(v == null ? '' : v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, max);
const emailOk = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
const phoneDigits = (v) => String(v).replace(/\D/g, '');

let orders = readJson(F.orders, []);
const saveOrders = () => writeJson(F.orders, orders);
function newNumber() {
  let n; do { n = 'GM-' + (100000 + crypto.randomInt(900000)); } while (orders.some(o => o.number === n));
  return n;
}
function cleanOrder(b, base = {}) {
  const o = { ...base };
  if ('name' in b) o.name = str(b.name, 100);
  if ('contact' in b) o.contact = str(b.contact, 120);
  if ('pref' in b) o.pref = b.pref === 'email' ? 'email' : 'phone';
  if ('email' in b) o.email = str(b.email, 120).toLowerCase();
  if ('service' in b) o.service = ['phone', 'pc', 'other'].includes(b.service) ? b.service : 'other';
  if ('device' in b) o.device = str(b.device, 120);
  if ('problem' in b) o.problem = str(b.problem, 1500);
  if ('price' in b) o.price = str(b.price, 40);
  if ('notes' in b) o.notes = str(b.notes, 2000);
  if ('status' in b && STATUSES[b.status]) o.status = b.status;
  return o;
}

/* ---------- API ---------- */
async function handleApi(req, res, p) {
  const m = req.method;
  if (m !== 'GET' && m !== 'HEAD' && !String(req.headers['content-type'] || '').includes('application/json')) throw httpErr(415, 'Очікується JSON');

  // Публічне
  if (p === '/api/content' && m === 'GET') return send(res, 200, getContent());

  if (p === '/api/orders' && m === 'POST') {
    if (limited('ord:' + ipOf(req), 10, 3600000)) throw httpErr(429, 'Забагато заявок. Спробуйте пізніше або зателефонуйте нам.');
    const b = await readBody(req);
    const o = cleanOrder(b);
    if (!o.name || o.name.length < 2) throw httpErr(400, 'Вкажіть ім\'я');
    if (!o.contact) throw httpErr(400, 'Вкажіть контакт');
    if ((o.pref || 'phone') === 'email' ? !emailOk(o.contact) : phoneDigits(o.contact).length < 9) throw httpErr(400, 'Перевірте контактні дані');
    const order = {
      id: crypto.randomUUID(), number: newNumber(), createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
      name: o.name, contact: o.contact, pref: o.pref || 'phone', email: (o.pref === 'email' ? o.contact.toLowerCase() : ''),
      service: o.service || 'other', device: '', problem: o.problem || '', price: '', notes: '', status: 'new',
      source: b.source === 'callback' ? 'callback' : 'form'
    };
    orders.unshift(order); saveOrders();
    return send(res, 201, { ok: true, number: order.number });
  }

  if (p === '/api/track' && m === 'POST') {
    if (limited('trk:' + ipOf(req), 20, 600000)) throw httpErr(429, 'Забагато спроб. Спробуйте за кілька хвилин.');
    const b = await readBody(req);
    const email = str(b.email, 120).toLowerCase(), num = str(b.number, 30).toUpperCase();
    const o = orders.find(x => x.number === num && ((x.email && x.email === email) || (x.pref === 'email' && x.contact.toLowerCase() === email)));
    if (!o) throw httpErr(404, 'Звернення не знайдено. Перевірте email і номер.');
    return send(res, 200, { number: o.number, status: o.status, statusText: STATUSES[o.status], updatedAt: o.updatedAt, price: o.price || '' });
  }

  if (p === '/api/login' && m === 'POST') {
    const ip = ipOf(req);
    if (limited('log:' + ip, 8, 900000)) throw httpErr(429, 'Забагато спроб входу. Спробуйте за 15 хвилин.');
    const b = await readBody(req, 4096);
    const okLogin = str(b.login, 80).toLowerCase() === admin.login.toLowerCase();
    const okPw = checkPw(b.password || '');
    if (!(okLogin && okPw)) throw httpErr(401, 'Невірний логін або пароль');
    const t = crypto.randomBytes(32).toString('hex');
    sessions.set(t, Date.now() + SESSION_MS);
    const secure = (req.headers['x-forwarded-proto'] === 'https' || req.socket.encrypted) ? '; Secure' : '';
    return send(res, 200, { ok: true }, { 'Set-Cookie': `sid=${t}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${SESSION_MS / 1000}${secure}` });
  }
  if (p === '/api/logout' && m === 'POST') {
    const t = parseCookies(req).sid; if (t) sessions.delete(t);
    return send(res, 200, { ok: true }, { 'Set-Cookie': 'sid=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0' });
  }

  // Тільки для адміністратора
  if (!p.startsWith('/api/admin/')) throw httpErr(404, 'Не знайдено');
  if (!isAdmin(req)) throw httpErr(401, 'Потрібен вхід');

  if (p === '/api/admin/me' && m === 'GET') return send(res, 200, { login: admin.login, statuses: STATUSES });
  if (p === '/api/admin/content' && m === 'GET') return send(res, 200, getContent());
  if (p === '/api/admin/content' && m === 'PUT') {
    const b = await readBody(req, 400 * 1024);
    if (!b || typeof b !== 'object' || Array.isArray(b)) throw httpErr(400, 'Невірні дані');
    writeJson(F.content, b);
    return send(res, 200, { ok: true });
  }

  if (p === '/api/admin/orders' && m === 'GET') return send(res, 200, { orders, statuses: STATUSES });
  if (p === '/api/admin/orders' && m === 'POST') {
    const o = cleanOrder(await readBody(req));
    if (!o.name) throw httpErr(400, 'Вкажіть ім\'я клієнта');
    const now = new Date().toISOString();
    const order = { id: crypto.randomUUID(), number: newNumber(), createdAt: now, updatedAt: now, name: '', contact: '', pref: 'phone', email: '', service: 'other', device: '', problem: '', price: '', notes: '', status: 'new', source: 'admin', ...o };
    orders.unshift(order); saveOrders();
    return send(res, 201, { order });
  }
  const om = p.match(/^\/api\/admin\/orders\/([0-9a-f-]{36})$/);
  if (om) {
    const i = orders.findIndex(x => x.id === om[1]);
    if (i < 0) throw httpErr(404, 'Замовлення не знайдено');
    if (m === 'PUT') {
      orders[i] = { ...cleanOrder(await readBody(req), orders[i]), updatedAt: new Date().toISOString() };
      saveOrders(); return send(res, 200, { order: orders[i] });
    }
    if (m === 'DELETE') { orders.splice(i, 1); saveOrders(); return send(res, 200, { ok: true }); }
  }

  if (p === '/api/admin/password' && m === 'POST') {
    const b = await readBody(req, 4096);
    if (!checkPw(b.current || '')) throw httpErr(403, 'Поточний пароль невірний');
    const np = String(b.next || '');
    if (np.length < 8) throw httpErr(400, 'Новий пароль — мінімум 8 символів');
    admin = { login: admin.login, ...hashPw(np) }; writeJson(F.admin, admin);
    sessions.clear();
    const t = crypto.randomBytes(32).toString('hex'); sessions.set(t, Date.now() + SESSION_MS);
    return send(res, 200, { ok: true }, { 'Set-Cookie': `sid=${t}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${SESSION_MS / 1000}` });
  }

  if (p === '/api/admin/upload' && m === 'POST') {
    const b = await readBody(req, 9 * 1024 * 1024);
    const mm = String(b.data || '').match(/^data:image\/[a-z+.-]+;base64,([A-Za-z0-9+/=]+)$/);
    if (!mm) throw httpErr(400, 'Невірний файл');
    const buf = Buffer.from(mm[1], 'base64');
    if (buf.length > 6 * 1024 * 1024) throw httpErr(413, 'Файл більший за 6 МБ');
    let ext = null;
    if (buf[0] === 0xFF && buf[1] === 0xD8 && buf[2] === 0xFF) ext = 'jpg';
    else if (buf.slice(0, 4).equals(Buffer.from([0x89, 0x50, 0x4E, 0x47]))) ext = 'png';
    else if (buf.slice(0, 4).toString() === 'GIF8') ext = 'gif';
    else if (buf.slice(0, 4).toString() === 'RIFF' && buf.slice(8, 12).toString() === 'WEBP') ext = 'webp';
    if (!ext) throw httpErr(400, 'Дозволені лише JPG, PNG, WEBP, GIF');
    const name = crypto.randomBytes(12).toString('hex') + '.' + ext;
    fs.writeFileSync(path.join(UP, name), buf);
    return send(res, 201, { url: '/uploads/' + name });
  }
  throw httpErr(404, 'Не знайдено');
}

/* ---------- Статичні файли ---------- */
const TYPES = { '.html': 'text/html; charset=utf-8', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.gif': 'image/gif' };
function serveStatic(req, res, p) {
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end(); }
  let file, cache = 'no-cache';
  if (p === '/' || p === '/index.html') file = path.join(ROOT, 'index.html');
  else if (p === '/admin' || p === '/admin/' || p === '/admin.html') { file = path.join(ROOT, 'admin.html'); res.setHeader('X-Frame-Options', 'DENY'); res.setHeader('Cache-Control', 'no-store'); }
  else if (/^\/uploads\/[a-f0-9]{24}\.(jpg|png|webp|gif)$/.test(p)) { file = path.join(UP, path.basename(p)); cache = 'public, max-age=86400'; }
  else if (p === '/robots.txt') { res.writeHead(200, { 'Content-Type': 'text/plain' }); return res.end('User-agent: *\nDisallow: /admin\nDisallow: /api/\n'); }
  if (!file || !fs.existsSync(file)) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Не знайдено'); }
  const h = { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' };
  if (!res.getHeader('Cache-Control')) h['Cache-Control'] = cache;
  res.writeHead(200, h);
  fs.createReadStream(file).pipe(res);
}

http.createServer(async (req, res) => {
  try {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'same-origin');
    const p = new URL(req.url, 'http://localhost').pathname;
    if (p.startsWith('/api/')) return await handleApi(req, res, p);
    serveStatic(req, res, p);
  } catch (e) {
    if (res.headersSent) return res.end();
    send(res, e.status || 500, { error: e.status ? e.message : 'Помилка сервера' });
    if (!e.status) console.error(e);
  }
}).listen(PORT, () => console.log(`Сайт:   http://localhost:${PORT}/\nАдмінка: http://localhost:${PORT}/admin`));

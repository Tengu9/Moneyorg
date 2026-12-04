/* core.js — данные, деньги, даты, прогноз. Работает и в браузере, и в Node (для тестов). */

/* ---------- деньги ---------- */
const Money = {
  toMinor(v) {
    if (typeof v === 'number') return Math.round(v * 100);
    const s = String(v == null ? '' : v).replace(/\s|\u00A0/g, '').replace(',', '.').replace(/[^\d.\-]/g, '');
    if (!s || s === '-' || s === '.') return 0;
    return Math.round(parseFloat(s) * 100) || 0;
  },
  fmt(minor, sign) {
    const v = Math.round(minor) / 100;
    const abs = Math.abs(v);
    const s = abs.toLocaleString('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const mark = sign ? (v > 0 ? '+' : v < 0 ? '−' : '') : (v < 0 ? '−' : '');
    return mark + s + ' ₽';
  },
  fmtShort(minor) {
    const v = Math.round(minor) / 100;
    const a = Math.abs(v);
    const r = a >= 1e6 ? (a / 1e6).toFixed(1).replace('.0', '') + ' млн'
      : a >= 1e3 ? (a / 1e3).toFixed(0) + ' тыс'
      : String(Math.round(a));
    return (v < 0 ? '−' : '') + r + ' ₽';
  },
  groupDigits(intStr) { return intStr.replace(/\B(?=(\d{3})+(?!\d))/g, ' '); }
};

/* ---------- даты (строки YYYY-MM-DD, без сдвигов TZ) ---------- */
const D = {
  pad(n) { return String(n).padStart(2, '0'); },
  today() { const d = new Date(); return d.getFullYear() + '-' + D.pad(d.getMonth() + 1) + '-' + D.pad(d.getDate()); },
  parse(s) { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12, 0, 0); },
  str(d) { return d.getFullYear() + '-' + D.pad(d.getMonth() + 1) + '-' + D.pad(d.getDate()); },
  addDays(s, n) { const d = D.parse(s); d.setDate(d.getDate() + n); return D.str(d); },
  addMonths(s, n) {
    const d = D.parse(s); const day = d.getDate();
    d.setDate(1); d.setMonth(d.getMonth() + n);
    const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    d.setDate(Math.min(day, last));
    return D.str(d);
  },
  addMonthsClampDay(s, n, dayOfMonth) {
    const d = D.parse(s);
    d.setDate(1); d.setMonth(d.getMonth() + n);
    const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    d.setDate(Math.min(dayOfMonth, last));
    return D.str(d);
  },
  diffDays(a, b) { return Math.round((D.parse(b) - D.parse(a)) / 86400000); },
  cmp(a, b) { return a < b ? -1 : a > b ? 1 : 0; },
  ru(s) { const d = D.parse(s); return D.pad(d.getDate()) + '.' + D.pad(d.getMonth() + 1) + '.' + d.getFullYear(); },
  ruShort(s) { const d = D.parse(s); const m = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек']; return d.getDate() + ' ' + m[d.getMonth()]; },
  monthName(s) { const d = D.parse(s); const m = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря']; return m[d.getMonth()] + ' ' + d.getFullYear(); }
};

/* ---------- модель ---------- */
const DEFAULT_CATEGORIES = [
  { id: 'c_food', name: 'Продукты', type: 'expense' },
  { id: 'c_home', name: 'Дом', type: 'expense' },
  { id: 'c_transport', name: 'Транспорт', type: 'expense' },
  { id: 'c_health', name: 'Здоровье', type: 'expense' },
  { id: 'c_fun', name: 'Развлечения', type: 'expense' },
  { id: 'c_credit', name: 'Кредиты', type: 'expense' },
  { id: 'c_other', name: 'Прочее', type: 'expense' },
  { id: 'i_salary', name: 'Зарплата', type: 'income' },
  { id: 'i_other', name: 'Прочий доход', type: 'income' }
];

function emptyData() {
  return {
    version: 2,
    accounts: [],
    categories: DEFAULT_CATEGORIES.map(c => Object.assign({}, c)),
    transactions: [],
    plans: [],
    projects: [],
    budgets: [],
    settings: { currency: '₽', horizon: 6, tg: {}, yd: {}, rules: {} }
  };
}

/* Приведение любых данных (локальных, бэкапа, Диска) к схеме v2.
   Ничего не удаляет: недостающие поля добавляются, старые остаются. */
function migrateData(d) {
  const out = Object.assign(emptyData(), d || {});
  out.settings = Object.assign({ currency: '₽', horizon: 6, tg: {}, yd: {}, rules: {} }, out.settings || {});
  out.accounts = (out.accounts || []).map(a => Object.assign({ type: 'cash', noTotal: false, closed: false, sort: 0 }, a));
  out.categories = (out.categories || []).map(c => Object.assign({ parentId: null }, c));
  out.transactions = (out.transactions || []).map(t => Object.assign({ projectId: null }, t));
  out.plans = (out.plans || []).map(p => Object.assign({ projectId: null }, p));
  out.projects = out.projects || [];
  out.budgets = out.budgets || [];
  /* один бюджет на месяц: при слиянии двух устройств побеждает более свежий */
  const byMonth = {};
  for (const b of out.budgets) {
    if (!b || !b.month) continue;
    const cur = byMonth[b.month];
    if (!cur || (b.updatedAt || 0) > (cur.updatedAt || 0)) byMonth[b.month] = b;
  }
  out.budgets = Object.keys(byMonth).map(k => byMonth[k]);
  out.version = 2;
  return out;
}

function uid() { return 'id' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }

/* ---------- вычисления ---------- */
function accountBalance(data, accId, uptoDate) {
  const acc = data.accounts.find(a => a.id === accId);
  if (!acc) return 0;
  let sum = acc.opening || 0;
  for (const t of data.transactions) {
    if (t.deleted || t.accountId !== accId) continue;
    if (uptoDate && D.cmp(t.date, uptoDate) > 0) continue;
    sum += t.amount;
  }
  return sum;
}

function totalBalance(data, uptoDate) {
  return data.accounts
    .filter(a => !a.closed && !a.noTotal)
    .reduce((s, a) => s + accountBalance(data, a.id, uptoDate), 0);
}

/* ---------- разбивка операции по категориям ---------- */
/* t.splits = [{categoryId, amount}], суммы в копейках, сумма частей = t.amount.
   Если разбивки нет — категория берётся из t.categoryId. */
function txSplits(t) {
  return (t && Array.isArray(t.splits) && t.splits.length > 1) ? t.splits : null;
}
function txCategoryId(t) {
  const s = txSplits(t);
  return s ? s[0].categoryId : (t ? t.categoryId : null);
}

/* ---------- категории: дерево до 3 уровней ---------- */
const CAT_MAX_LEVEL = 3;

function rawCat(data, id) { return (data.categories || []).find(c => c.id === id) || null; }
function catById(data, id) { const c = rawCat(data, id); return c && !c.deleted ? c : null; }
function catParentId(data, id) { const c = rawCat(data, id); return c ? (c.parentId || null) : null; }

function catLevel(data, id) {
  let n = 1, cur = rawCat(data, id), guard = 0;
  while (cur && cur.parentId && guard++ < 20) {
    cur = rawCat(data, cur.parentId);
    if (!cur) break;
    n++;
  }
  return n;
}

function catPath(data, id, sep) {
  const parts = [];
  let cur = rawCat(data, id), guard = 0;
  while (cur && guard++ < 20) {
    parts.unshift(cur.name);
    cur = cur.parentId ? rawCat(data, cur.parentId) : null;
  }
  return parts.join(sep || ' › ');
}

/* все потомки, включая удалённые: по ним считаем историю */
function catDescendantIds(data, id) {
  const out = [id];
  const cats = data.categories || [];
  const walk = pid => {
    for (const c of cats) {
      if (c.parentId === pid) { out.push(c.id); walk(c.id); }
    }
  };
  walk(id);
  return out;
}

function catChildren(data, id) {
  return (data.categories || []).filter(c => !c.deleted && c.parentId === id);
}

/* ---------- проекты ---------- */
function projectById(data, id) { return (data.projects || []).find(p => p.id === id) || null; }
function projectName(data, id) { const p = projectById(data, id); return p ? p.name : ''; }

/* ---------- диапазоны и отчёты ---------- */
function monthEnd(month) {
  const [y, m] = month.split('-').map(Number);
  const last = new Date(y, m, 0).getDate();
  return month + '-' + String(last).padStart(2, '0');
}
function inRange(date, from, to) {
  return (!from || date >= from) && (!to || date <= to);
}

/* Итоги по категориям за период: Map id -> {expense, income, count}.
   Расходы/доходы — положительные суммы; сплиты учитываются построчно. */
function categoryTotals(data, from, to) {
  const res = new Map();
  const add = (id, amount) => {
    const key = id || '';
    const o = res.get(key) || { expense: 0, income: 0, count: 0 };
    if (amount < 0) o.expense += -amount; else o.income += amount;
    o.count++;
    res.set(key, o);
  };
  for (const t of data.transactions || []) {
    if (t.deleted || t.transferAccountId || !inRange(t.date, from, to)) continue;
    const sp = txSplits(t);
    if (sp) for (const s of sp) add(s.categoryId, s.amount);
    else add(t.categoryId, t.amount);
  }
  return res;
}

function subtreeTotal(totals, data, id, type) {
  let sum = 0;
  for (const cid of catDescendantIds(data, id)) {
    const o = totals.get(cid);
    if (o) sum += type === 'income' ? o.income : o.expense;
  }
  return sum;
}

/* Итоги по счетам: переводы между своими счетами не считаются доходом/расходом */
function accountTotals(data, from, to) {
  const map = new Map();
  for (const a of data.accounts || []) map.set(a.id, { in: 0, out: 0, count: 0 });
  for (const t of data.transactions || []) {
    if (t.deleted || t.transferAccountId || !inRange(t.date, from, to)) continue;
    const o = map.get(t.accountId);
    if (!o) continue;
    if (t.amount < 0) o.out += -t.amount; else o.in += t.amount;
    o.count++;
  }
  return map;
}

/* Итоги по проектам: {map, none} */
function projectTotals(data, from, to) {
  const map = new Map();
  for (const p of data.projects || []) map.set(p.id, { expense: 0, income: 0, count: 0 });
  const none = { expense: 0, income: 0, count: 0 };
  for (const t of data.transactions || []) {
    if (t.deleted || t.transferAccountId || !inRange(t.date, from, to)) continue;
    const o = (t.projectId && map.get(t.projectId)) || none;
    if (t.amount < 0) o.expense += -t.amount; else o.income += t.amount;
    o.count++;
  }
  return { map, none };
}

/* Бюджеты: запись на месяц + расход по строке */
function getBudget(data, month) {
  return (data.budgets || []).find(b => !b.deleted && b.month === month) || null;
}
function budgetSpent(data, month, line) {
  const from = month + '-01', to = monthEnd(month);
  if (line.kind === 'project') {
    let sum = 0;
    for (const t of data.transactions || []) {
      if (t.deleted || t.transferAccountId || t.projectId !== line.refId) continue;
      if (!inRange(t.date, from, to) || t.amount >= 0) continue;
      sum += -t.amount;
    }
    return sum;
  }
  const ids = new Set(catDescendantIds(data, line.refId));
  let sum = 0;
  for (const t of data.transactions || []) {
    if (t.deleted || t.transferAccountId || !inRange(t.date, from, to)) continue;
    const sp = txSplits(t);
    if (sp) {
      for (const s of sp) if (s.amount < 0 && ids.has(s.categoryId)) sum += -s.amount;
    } else if (t.amount < 0 && ids.has(t.categoryId)) {
      sum += -t.amount;
    }
  }
  return sum;
}

/**
 * Разворачивает план в даты в диапазоне [from, to].
 * plan.repeat = {freq: 'day'|'week'|'month', interval: n} или null (разовый).
 */
function planOccurrences(plan, from, to) {
  const out = [];
  if (plan.deleted) return out;
  const start = plan.startDate || from;
  const end = plan.endDate || to;
  const rep = plan.repeat && plan.repeat.freq ? plan.repeat : null;
  const limit = D.cmp(end, to) < 0 ? end : to;
  if (!rep) {
    if (D.cmp(start, to) <= 0 && D.cmp(start, from) >= 0) out.push(start);
    else if (D.cmp(start, from) < 0 && D.cmp(start, to) >= 0 && D.cmp(start, limit) <= 0) {
      // разовый в прошлом — в прогноз не попадает
    }
    return out;
  }
  const step = Math.max(1, rep.interval || 1);
  const dayOfMonth = D.parse(start).getDate();
  let cur = start;
  let guard = 0;
  while (D.cmp(cur, limit) <= 0 && guard++ < 5000) {
    if (D.cmp(cur, from) >= 0) out.push(cur);
    if (rep.freq === 'day') cur = D.addDays(cur, step);
    else if (rep.freq === 'week') cur = D.addDays(cur, 7 * step);
    else cur = D.addMonthsClampDay(cur, step, dayOfMonth);
  }
  return out;
}

/**
 * Прогноз: точки по дням от today до today + months.
 * Возвращает {points, startBalance, min, minDate, zeroDate, endBalance}
 */
function forecast(data, months, todayOverride) {
  const today = todayOverride || D.today();
  const end = D.addMonths(today, months);
  const startBalance = totalBalance(data);

  // события: дата -> сумма
  const events = new Map();
  for (const p of data.plans) {
    if (p.deleted) continue;
    for (const d of planOccurrences(p, today, end)) {
      events.set(d, (events.get(d) || 0) + (p.amount || 0));
    }
  }

  const points = [];
  let bal = startBalance;
  let min = bal, minDate = today;
  let zeroDate = null;
  const days = Math.min(D.diffDays(today, end), 1000);
  for (let i = 0; i <= days; i++) {
    const d = D.addDays(today, i);
    if (i > 0) bal += events.get(d) || 0;
    points.push({ date: d, balance: bal });
    if (bal < min) { min = bal; minDate = d; }
    if (zeroDate === null && i > 0 && bal >= 0 && points[i - 1].balance < 0) zeroDate = d;
  }
  return { points, startBalance, min, minDate, zeroDate, endBalance: bal, endDate: end };
}

/* экспорт для Node-тестов */
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    Money, D, DEFAULT_CATEGORIES, emptyData, migrateData, uid, accountBalance, totalBalance,
    txSplits, txCategoryId, planOccurrences, forecast,
    CAT_MAX_LEVEL, rawCat, catById, catLevel, catPath, catDescendantIds, catChildren,
    projectById, projectName, monthEnd, inRange, categoryTotals, subtreeTotal,
    accountTotals, projectTotals, getBudget, budgetSpent
  };
}

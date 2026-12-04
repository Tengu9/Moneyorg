/* views.js — экраны раздела «Ещё»: отчёты, бюджеты, проекты, долги, категории.
   Загружается после ui.js, использует общие App, Money, D и функции отрисовки. */

const X_ICON = {
  report: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 20V10"/><path d="M10 20V4"/><path d="M16 20v-7"/><path d="M22 20H2"/></svg>',
  budget: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="6" width="18" height="14" rx="2.5"/><path d="M3 10h18"/><path d="M16 15h2"/><path d="M7 6V4h10v2"/></svg>',
  project: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 8a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>',
  debt: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><path d="M16 5.5a3 3 0 0 1 0 5.6"/><path d="M17.5 14.2c2.1.8 3.5 2.7 3.5 5.8"/></svg>',
  tree: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="9" y="3" width="6" height="4" rx="1"/><rect x="2" y="17" width="6" height="4" rx="1"/><rect x="16" y="17" width="6" height="4" rx="1"/><path d="M12 7v4"/><path d="M5 17v-2a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v2"/></svg>',
  settings: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="3"/><path d="M19 12a7 7 0 0 0-.1-1.2l2-1.6-2-3.4-2.4 1a7 7 0 0 0-2-1.2L14 3h-4l-.5 2.6a7 7 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6a7 7 0 0 0 0 2.4l-2 1.6 2 3.4 2.4-1a7 7 0 0 0 2 1.2L10 21h4l.5-2.6a7 7 0 0 0 2-1.2l2.4 1 2-3.4-2-1.6c.06-.4.1-.8.1-1.2z"/></svg>',
  back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M15 5l-7 7 7 7"/></svg>'
};

function screenHead(title, sub) {
  return `<div class="screen-head">
    <button class="btn ghost sm screen-back" data-act="back" aria-label="Назад">${X_ICON.back}</button>
    <div class="grow"><h2>${esc(title)}</h2>${sub ? `<div class="sub">${esc(sub)}</div>` : ''}</div>
  </div>`;
}

/* ---------- хаб «Ещё» ---------- */
function viewMore() {
  const ds = debtSummary();
  const debtSub = (ds.owe || ds.owed)
    ? 'Я должен ' + Money.fmt(ds.owe) + ' · мне должны ' + Money.fmt(ds.owed)
    : 'Кому должен и кто должен мне';
  const items = [
    ['reports', X_ICON.report, 'Отчёты', 'Траты и доходы по категориям, счетам, проектам'],
    ['budgets', X_ICON.budget, 'Бюджеты', 'Лимиты на месяц по категориям и проектам'],
    ['projects', X_ICON.project, 'Проекты', 'Квартира, ремонт авто, содержание'],
    ['debts', X_ICON.debt, 'Долги', debtSub],
    ['categories', X_ICON.tree, 'Категории', 'Дерево категорий до трёх уровней'],
    ['settings', X_ICON.settings, 'Настройки', 'Данные, Яндекс.Диск, Telegram']
  ];
  const rows = items.map(([screen, icon, title, sub]) => `<div class="row nav-row" data-act="screen:${screen}">
      <div class="ico">${icon}</div>
      <div class="grow"><div class="title">${title}</div><div class="sub">${esc(sub)}</div></div>
      <div class="chev">›</div>
    </div>`).join('');
  return `<div class="card"><h2>Ещё</h2>${rows}</div>
    <div class="hint">Версия ${APP_VERSION}. Все данные хранятся на устройстве, пока ты сам не отправишь их на Диск или в Telegram.</div>`;
}

function viewScreen(name) {
  if (name === 'reports') return viewScreenReports();
  if (name === 'budgets') return viewScreenBudgets();
  if (name === 'projects') return viewScreenProjects();
  if (name === 'debts') return viewScreenDebts();
  if (name === 'categories') return viewScreenCategories();
  if (name === 'settings') return viewSettings();
  return viewMore();
}

/* ---------- категории: дерево до 3 уровней ---------- */
function catSubtreeHeight(data, id) {
  const kids = (data.categories || []).filter(c => !c.deleted && c.parentId === id);
  return kids.length ? 1 + Math.max.apply(null, kids.map(k => catSubtreeHeight(data, k.id))) : 0;
}

function viewScreenCategories() {
  const cats = activeCategories();
  const kidsOf = pid => cats.filter(c => (c.parentId || null) === pid);
  const rootsOf = type => cats.filter(c => c.type === type && (!c.parentId || !cats.some(p => p.id === c.parentId)));

  const row = (c, level) => {
    const kids = kidsOf(c.id);
    const sub = level === 1 ? 'верхний уровень' : level === 2 ? 'подкатегория' : 'подкатегория 3 уровня';
    return `<div class="tree-row" data-cat-edit="${c.id}" style="padding-left:${(level - 1) * 18}px">
      <div class="grow"><div class="title">${esc(c.name)}</div>
        <div class="sub">${sub}${kids.length ? ' · вложенных: ' + kids.length : ''}</div></div>
      ${level < CAT_MAX_LEVEL ? `<button class="btn soft sm" data-cat-add-child="${c.id}" type="button" aria-label="Добавить подкатегорию">+</button>` : ''}
    </div>` + kids.map(k => row(k, level + 1)).join('');
  };

  const section = (type, title) => {
    const roots = rootsOf(type);
    return `<div class="card"><h2>${title}</h2>
      ${roots.length ? roots.map(r => row(r, 1)).join('') : '<div class="sub">Пока нет категорий</div>'}
      <button class="btn soft block" data-act="cat-new:${type}" type="button" style="margin-top:12px">+ Категория</button>
    </div>`;
  };

  return `${screenHead('Категории', 'До трёх уровней · нажми на строку, чтобы изменить')}
    ${section('expense', 'Расходы')}
    ${section('income', 'Доходы')}
    <div class="hint">Удалить категорию можно внутри карточки. Если по ней есть операции, планы или правила — приложение не даст удалить, пока не переназначишь.</div>`;
}

function editCategoryNode(id, parentId, newType) {
  const c = id ? App.data.categories.find(x => x.id === id && !x.deleted) : null;
  if (id && !c) return;
  const parent = parentId ? rawCat(App.data, parentId) : null;
  const type = c ? c.type : parent ? parent.type : (newType || 'expense');
  const height = c ? catSubtreeHeight(App.data, c.id) : 0;
  const forbidden = c ? catDescendantIds(App.data, c.id) : [];
  const parents = activeCategories()
    .filter(p => p.type === type && p.id !== id && forbidden.indexOf(p.id) < 0)
    .filter(p => catLevel(App.data, p.id) + 1 + height <= CAT_MAX_LEVEL)
    .sort((a, b) => catPath(App.data, a.id).localeCompare(catPath(App.data, b.id), 'ru'));

  const parentOpts = '<option value="">— верхний уровень —</option>' + parents.map(p =>
    `<option value="${p.id}" ${(c ? c.parentId : parentId) === p.id ? 'selected' : ''}>${esc(catPath(App.data, p.id, ' / '))}</option>`
  ).join('');

  openSheet(`
    <h3>${c ? 'Категория' : 'Новая категория'}</h3>
    ${c ? `<div class="hint" style="margin-top:-8px">Уровень ${catLevel(App.data, c.id)} · ${c.type === 'income' ? 'доход' : 'расход'}</div>` : ''}
    <div class="field"><label>Название</label><input id="cnName" maxlength="60" value="${esc(c ? c.name : '')}" placeholder="Например, Кафе"></div>
    ${!c ? `<div class="field"><label>Тип</label><select id="cnType">
      <option value="expense" ${type === 'expense' ? 'selected' : ''}>Расход</option>
      <option value="income" ${type === 'income' ? 'selected' : ''}>Доход</option>
    </select></div>` : ''}
    <div class="field"><label>Родительская категория</label><select id="cnParent">${parentOpts}</select>
      <div class="hint" id="cnDepthHint"></div></div>
    <div class="actions">
      <button class="btn" id="cnSave" type="button">Сохранить</button>
      ${c ? '<button class="btn danger" id="cnDel" type="button">Удалить</button>' : '<button class="btn soft" id="cnCancel" type="button">Отмена</button>'}
    </div>
  `, sheet => {
    const depthHint = $('#cnDepthHint', sheet);
    const refreshDepth = () => {
      const pid = $('#cnParent', sheet).value;
      const lvl = pid ? catLevel(App.data, pid) + 1 + height : 1 + height;
      depthHint.textContent = 'Получится уровень ' + lvl + ' из ' + CAT_MAX_LEVEL;
    };
    $('#cnParent', sheet).onchange = refreshDepth;
    refreshDepth();

    if (!c) $('#cnCancel', sheet).onclick = closeSheet;
    $('#cnSave', sheet).onclick = () => {
      const name = $('#cnName', sheet).value.trim();
      if (!name) { toast('Введите название'); return; }
      const pid = $('#cnParent', sheet).value || null;
      const finalType = c ? c.type : (pid ? rawCat(App.data, pid).type : $('#cnType', sheet).value);
      const lvl = pid ? catLevel(App.data, pid) + 1 + height : 1 + height;
      if (lvl > CAT_MAX_LEVEL) { toast('Максимум ' + CAT_MAX_LEVEL + ' уровня'); return; }
      const dup = activeCategories().some(x => x.id !== id && x.type === finalType &&
        (x.parentId || null) === pid && x.name.trim().toLowerCase() === name.toLowerCase());
      if (dup) { toast('Такая категория на этом уровне уже есть'); return; }
      if (c) {
        c.name = name;
        c.parentId = pid;
        c.updatedAt = Date.now();
      } else {
        App.data.categories.push({ id: 'cat' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
          name, type: finalType, parentId: pid, updatedAt: Date.now() });
      }
      saveData(); closeSheet(); render(); toast(c ? 'Категория обновлена' : 'Категория создана');
    };
    if (c) $('#cnDel', sheet).onclick = () => {
      if (catChildren(App.data, c.id).length) { toast('Сначала удали или перенеси подкатегории'); return; }
      if (categoryIsUsed(c.id)) { toast('Категория используется в операциях, планах или правилах'); return; }
      if (!confirm('Удалить категорию «' + c.name + '»?')) return;
      c.deleted = true; c.updatedAt = Date.now();
      saveData(); closeSheet(); render(); toast('Категория удалена');
    };
  });
}

/* ---------- проекты ---------- */
function projectOptions(sel) {
  const list = (App.data.projects || []).filter(p => !p.deleted && !p.archived);
  let html = '<option value="">— без проекта —</option>' + list.map(p =>
    `<option value="${p.id}" ${p.id === sel ? 'selected' : ''}>${esc(p.name)}</option>`).join('');
  if (sel && !list.some(p => p.id === sel)) {
    const old = projectById(App.data, sel);
    if (old) html = `<option value="${sel}" selected>${esc(old.name)} (архив)</option>` + html;
  }
  return html;
}

function viewScreenProjects() {
  const all = (App.data.projects || []).filter(p => !p.deleted);
  const active = all.filter(p => !p.archived).sort((a, b) => (a.sort || 0) - (b.sort || 0));
  const archived = all.filter(p => p.archived);
  const totals = projectTotals(App.data, null, null);

  const row = p => {
    const o = totals.map.get(p.id) || { expense: 0, income: 0, count: 0 };
    return `<div class="rp-row" data-proj-edit="${p.id}">
      <div class="ico">${X_ICON.project}</div>
      <div class="grow"><div class="title">${esc(p.name)}${p.archived ? ' <span class="pill">архив</span>' : ''}</div>
        <div class="sub">${o.count} операций${o.income ? ' · доход ' + Money.fmt(o.income) : ''}</div></div>
      <div class="amount ${o.expense ? 'neg' : 'muted'}">${Money.fmt(-o.expense)}</div>
    </div>`;
  };

  return `${screenHead('Проекты', 'Объединяют траты: квартира, ремонт авто, содержание')}
    <div class="card"><h2>Активные</h2>
      ${active.length ? active.map(row).join('') : '<div class="sub">Пока нет проектов</div>'}
    </div>
    <div class="fab-row"><button class="btn block" data-act="project-new">+ Проект</button></div>
    ${archived.length ? `<div class="card"><h2>Архив</h2>${archived.map(row).join('')}</div>` : ''}
    <div class="hint">Проект выбирается в операции. Его расход считается по полной сумме операции, даже если она разделена по категориям.</div>`;
}

function editProject(id) {
  const p = id ? (App.data.projects || []).find(x => x.id === id && !x.deleted) : null;
  openSheet(`
    <h3>${p ? 'Проект' : 'Новый проект'}</h3>
    <div class="field"><label>Название</label><input id="pjName" maxlength="60" value="${esc(p ? p.name : '')}" placeholder="Квартира, ремонт авто…"></div>
    <div class="field"><label>Заметка</label><input id="pjNote" maxlength="200" value="${esc(p ? (p.note || '') : '')}"></div>
    ${p ? `<label class="check"><input type="checkbox" id="pjArch" ${p.archived ? 'checked' : ''}><span>В архиве (не предлагать в операциях)</span></label>` : ''}
    <div class="actions">
      <button class="btn" id="pjSave" type="button">Сохранить</button>
      ${p ? '<button class="btn danger" id="pjDel" type="button">Удалить</button>' : '<button class="btn soft" id="pjCancel" type="button">Отмена</button>'}
    </div>
  `, sheet => {
    if (!p) $('#pjCancel', sheet).onclick = closeSheet;
    $('#pjSave', sheet).onclick = () => {
      const name = $('#pjName', sheet).value.trim();
      if (!name) { toast('Введите название'); return; }
      const note = $('#pjNote', sheet).value.trim();
      const arch = p ? $('#pjArch', sheet).checked : false;
      if (p) Object.assign(p, { name, note, archived: !!arch, updatedAt: Date.now() });
      else (App.data.projects = App.data.projects || []).push({
        id: 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
        name, note, archived: false, sort: (App.data.projects || []).length, updatedAt: Date.now()
      });
      saveData(); closeSheet(); render(); toast(p ? 'Проект обновлён' : 'Проект создан');
    };
    if (p) $('#pjDel', sheet).onclick = () => {
      if (!confirm('Удалить проект «' + p.name + '»? Операции останутся в базе.')) return;
      p.deleted = true; p.updatedAt = Date.now();
      saveData(); closeSheet(); render(); toast('Проект удалён');
    };
  });
}

/* ---------- бюджеты ---------- */
function budgetLineName(l) {
  if (!l) return '';
  if (l.kind === 'project') {
    const p = projectById(App.data, l.refId);
    return p ? 'Проект: ' + p.name : 'Проект (удалён)';
  }
  const c = rawCat(App.data, l.refId);
  if (!c) return 'Категория (удалена)';
  return 'Категория: ' + catPath(App.data, l.refId) + (catChildren(App.data, l.refId).length ? ' (с подкатегориями)' : '');
}

function viewScreenBudgets() {
  if (!App.budgetMonth) App.budgetMonth = D.today().slice(0, 7);
  const month = App.budgetMonth;
  const b = getBudget(App.data, month);
  const prevMonth = shiftMonth(month, -1);
  const prev = getBudget(App.data, prevMonth);

  const monthNav = `<div class="card" style="padding:10px 12px">
    <div class="row">
      <button class="btn soft sm" data-act="budget-prev" aria-label="Предыдущий месяц">‹</button>
      <div class="grow right" style="font-weight:600">${D.monthName(month + '-01')}</div>
      <button class="btn soft sm" data-act="budget-next" aria-label="Следующий месяц">›</button>
    </div></div>`;

  if (!b) {
    return `${screenHead('Бюджеты', 'Лимиты на месяц по категориям и проектам')}${monthNav}
      <div class="card"><div class="empty">На этот месяц бюджет не задан</div>
        <button class="btn block" data-act="budget-new">Создать бюджет</button>
        ${prev ? `<button class="btn ghost block" data-act="budget-copy" style="margin-top:8px">Скопировать из ${esc(D.monthName(prevMonth + '-01'))}</button>` : ''}
      </div>
      <div class="hint">Строка бюджета — это категория (вместе с подкатегориями) или проект. Факт считается по расходам месяца.</div>`;
  }

  const lines = (b.lines || []).slice().sort((x, y) => budgetLineName(x).localeCompare(budgetLineName(y), 'ru'));
  let plan = 0, fact = 0;
  const rows = lines.map(l => {
    const spent = budgetSpent(App.data, month, l);
    plan += l.limit || 0;
    fact += spent;
    const pct = l.limit > 0 ? Math.round(spent / l.limit * 100) : (spent ? 100 : 0);
    const over = spent > l.limit;
    const left = (l.limit || 0) - spent;
    return `<div class="rp-row" data-budget-line="${l.id}">
      <div class="grow"><div class="title">${esc(budgetLineName(l))}</div>
        <div class="sub">${Money.fmt(spent)} из ${Money.fmt(l.limit || 0)} · ${over ? 'перерасход ' + Money.fmt(spent - (l.limit || 0)) : 'осталось ' + Money.fmt(left)}</div>
        <div class="rp-bar"><i class="${over ? 'neg' : ''}" style="width:${Math.min(100, Math.max(0, pct))}%"></i></div>
      </div>
      <div class="amount ${over ? 'neg' : 'muted'}">${pct}%</div>
    </div>`;
  }).join('');

  const totalLeft = plan - fact;
  return `${screenHead('Бюджеты', 'Лимиты на месяц по категориям и проектам')}${monthNav}
    <div class="stats">
      <div class="stat"><div class="k">План</div><div class="v">${Money.fmt(plan)}</div></div>
      <div class="stat"><div class="k">Факт</div><div class="v">${Money.fmt(fact)}</div></div>
      <div class="stat"><div class="k">Осталось</div><div class="v ${totalLeft < 0 ? 'neg' : 'pos'}">${Money.fmt(totalLeft)}</div></div>
      <div class="stat"><div class="k">Строк</div><div class="v">${lines.length}</div></div>
    </div>
    <div class="card"><h2>Лимиты</h2>${rows || '<div class="sub">Строк пока нет</div>'}
      <button class="btn soft block" data-act="budget-line-new" style="margin-top:12px">+ Строка бюджета</button>
    </div>
    ${lines.length ? '' : (prev ? `<button class="btn ghost block" data-act="budget-copy">Скопировать из ${esc(D.monthName(prevMonth + '-01'))}</button>` : '')}
    <div class="hint">Нажми на строку, чтобы изменить лимит или удалить её. Категория считается вместе со всеми подкатегориями.</div>`;
}

function editBudgetLine(lineId) {
  const month = App.budgetMonth || D.today().slice(0, 7);
  const b = getBudget(App.data, month);
  if (!b) return;
  const line = lineId ? (b.lines || []).find(l => l.id === lineId) : null;
  const cats = activeCategories().filter(c => c.type === 'expense');
  const projs = (App.data.projects || []).filter(p => !p.deleted && !p.archived);
  let kind = line ? line.kind : 'category';
  const selCat = line && line.kind === 'category' ? line.refId : (cats[0] && cats[0].id);
  const selProj = line && line.kind === 'project' ? line.refId : (projs[0] && projs[0].id);

  openSheet(`
    <h3>${line ? 'Строка бюджета' : 'Новая строка бюджета'}</h3>
    <div class="seg" id="blKind">
      <button data-k="category" class="${kind === 'category' ? 'on' : ''}">Категория</button>
      <button data-k="project" class="${kind === 'project' ? 'on' : ''}">Проект</button>
    </div>
    <div class="field" id="blCatWrap" style="margin-top:12px;${kind === 'category' ? '' : 'display:none'}">
      <label>Категория</label><select id="blCat">${catOptionsHtml(cats, selCat)}</select>
      <div class="hint">Лимит считается по категории вместе с подкатегориями.</div>
    </div>
    <div class="field" id="blProjWrap" style="${kind === 'project' ? '' : 'display:none'}">
      <label>Проект</label><select id="blProj">${projs.length ? projs.map(p => `<option value="${p.id}" ${p.id === selProj ? 'selected' : ''}>${esc(p.name)}</option>`).join('') : '<option value="">Нет проектов</option>'}</select>
    </div>
    <div class="field"><label>Лимит на месяц</label><input id="blLimit" inputmode="decimal" value="${line ? (line.limit / 100).toFixed(2) : ''}" placeholder="0.00"></div>
    <div class="actions">
      <button class="btn" id="blSave" type="button">Сохранить</button>
      ${line ? '<button class="btn danger" id="blDel" type="button">Удалить</button>' : '<button class="btn soft" id="blCancel" type="button">Отмена</button>'}
    </div>
  `, sheet => {
    if (!line) $('#blCancel', sheet).onclick = closeSheet;
    const applyKind = k => {
      kind = k;
      $$('#blKind button', sheet).forEach(x => x.classList.toggle('on', x.dataset.k === k));
      $('#blCatWrap', sheet).style.display = k === 'category' ? '' : 'none';
      $('#blProjWrap', sheet).style.display = k === 'project' ? '' : 'none';
    };
    $$('#blKind button', sheet).forEach(x => x.onclick = () => applyKind(x.dataset.k));
    $('#blSave', sheet).onclick = () => {
      const limit = Money.toMinor($('#blLimit', sheet).value);
      if (!limit || limit < 0) { toast('Введите лимит'); return; }
      let refId = '';
      if (kind === 'category') refId = $('#blCat', sheet).value;
      else refId = $('#blProj', sheet).value;
      if (!refId) { toast(kind === 'project' ? 'Сначала создай проект' : 'Выбери категорию'); return; }
      if (line) {
        Object.assign(line, { kind, refId, limit });
      } else {
        (b.lines = b.lines || []).push({ id: 'bl' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), kind, refId, limit });
      }
      b.updatedAt = Date.now();
      saveData(); closeSheet(); render(); toast('Бюджет обновлён');
    };
    if (line) $('#blDel', sheet).onclick = () => {
      if (!confirm('Удалить строку бюджета?')) return;
      b.lines = (b.lines || []).filter(l => l.id !== line.id);
      b.updatedAt = Date.now();
      saveData(); closeSheet(); render(); toast('Строка удалена');
    };
  });
}

function createBudget(month, lines) {
  App.data.budgets = App.data.budgets || [];
  const b = { id: 'bud' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
    month, lines: lines || [], updatedAt: Date.now() };
  App.data.budgets.push(b);
  saveData(); render();
  return b;
}

/* ---------- долги ---------- */
function debtAccounts() {
  return (App.data.accounts || []).filter(a => a.type === 'debt' && !a.closed && !a.deleted);
}
function debtBalances() {
  return debtAccounts().map(a => ({ acc: a, bal: accountBalance(App.data, a.id) }));
}
function debtSummary() {
  let owe = 0, owed = 0;
  for (const x of debtBalances()) {
    if (x.bal < 0) owe += -x.bal;
    else if (x.bal > 0) owed += x.bal;
  }
  return { owe, owed, net: owed - owe };
}

function viewScreenDebts() {
  const list = debtBalances();
  const sum = debtSummary();
  const owe = list.filter(x => x.bal < 0).sort((a, b) => a.bal - b.bal);
  const owed = list.filter(x => x.bal > 0).sort((a, b) => b.bal - a.bal);
  const zero = list.filter(x => x.bal === 0);

  const row = x => `<div class="rp-row" data-debt-open="${x.acc.id}">
      <div class="ico ${x.bal < 0 ? 'exp' : x.bal > 0 ? 'inc' : ''}">${X_ICON.debt}</div>
      <div class="grow"><div class="title">${esc(x.acc.name)}</div>
        <div class="sub">${x.bal < 0 ? 'я должен' : x.bal > 0 ? 'мне должен' : 'расчёты закрыты'}</div></div>
      <div class="amount ${x.bal < 0 ? 'neg' : x.bal > 0 ? 'pos' : 'muted'}">${Money.fmt(Math.abs(x.bal))}</div>
    </div>`;

  return `${screenHead('Долги', 'Кому я должен и кто должен мне')}
    <div class="stats">
      <div class="stat"><div class="k">Я должен</div><div class="v neg">${Money.fmt(sum.owe)}</div></div>
      <div class="stat"><div class="k">Мне должны</div><div class="v pos">${Money.fmt(sum.owed)}</div></div>
    </div>
    <div class="card"><h2>Я должен</h2>${owe.length ? owe.map(row).join('') : '<div class="sub">Никому не должен</div>'}</div>
    <div class="card"><h2>Мне должны</h2>${owed.length ? owed.map(row).join('') : '<div class="sub">Никто не должен</div>'}</div>
    ${zero.length ? `<div class="card"><h2>Без остатка</h2>${zero.map(row).join('')}</div>` : ''}
    <div class="fab-row">
      <button class="btn" data-act="debt-op:borrow" style="flex:1">+ Взял в долг</button>
      <button class="btn ghost" data-act="debt-op:lend" style="flex:1">+ Дал в долг</button>
    </div>
    <div class="hint">Долг — это счёт особого типа. Взял в долг: деньги пришли с него на твой счёт, баланс уходит в минус. Отдал — наоборот. В общий баланс долги не входят.</div>`;
}

function debtAccountSheet(id) {
  const a = (App.data.accounts || []).find(x => x.id === id && x.type === 'debt' && !x.deleted);
  if (!a) return;
  const bal = accountBalance(App.data, a.id);
  const history = (App.data.transactions || [])
    .filter(t => !t.deleted && t.accountId === a.id)
    .sort((x, y) => (y.date + y.id).localeCompare(x.date + x.id)).slice(0, 20);

  const hist = history.map(t => `<div class="rp-row">
      <div class="grow"><div class="title">${esc(t.note || (t.amount < 0 ? 'Взял в долг' : 'Вернул долг'))}</div>
        <div class="sub">${D.ru(t.date)}</div></div>
      <div class="amount ${t.amount < 0 ? 'neg' : 'pos'}">${Money.fmt(t.amount, true)}</div>
    </div>`).join('');

  openSheet(`
    <h3>${esc(a.name)}</h3>
    <div class="stat" style="box-shadow:none;background:#f7f8fa;margin-bottom:12px">
      <div class="k">${bal < 0 ? 'Я должен' : bal > 0 ? 'Мне должны' : 'Сальдо'}</div>
      <div class="v ${bal < 0 ? 'neg' : 'pos'}">${Money.fmt(Math.abs(bal))}</div>
    </div>
    <div class="field"><label>Имя</label><input id="dbName" maxlength="60" value="${esc(a.name)}"></div>
    <div class="two">
      <button class="btn soft sm" data-debt-dir="borrow" type="button">Взял</button>
      <button class="btn soft sm" data-debt-dir="repay" type="button">Отдал</button>
      <button class="btn soft sm" data-debt-dir="lend" type="button">Дал</button>
      <button class="btn soft sm" data-debt-dir="collect" type="button">Вернули</button>
    </div>
    <div class="hr"></div>
    <h3 style="font-size:15px">История</h3>
    ${hist || '<div class="sub">Операций пока нет</div>'}
    <div class="actions">
      <button class="btn" id="dbSave" type="button">Сохранить имя</button>
      <button class="btn danger" id="dbDel" type="button">Удалить</button>
    </div>
  `, sheet => {
    $$('[data-debt-dir]', sheet).forEach(b => b.onclick = () => { closeSheet(); debtOpSheet(b.dataset.debtDir, a.id); });
    $('#dbSave', sheet).onclick = () => {
      const name = $('#dbName', sheet).value.trim();
      if (!name) { toast('Введите имя'); return; }
      a.name = name; a.updatedAt = Date.now();
      saveData(); closeSheet(); render(); toast('Сохранено');
    };
    $('#dbDel', sheet).onclick = () => {
      if (bal !== 0 && !confirm('По этому долгу есть непогашенный остаток ' + Money.fmt(Math.abs(bal)) + '. Всё равно удалить из списка?')) return;
      if (!confirm('Удалить «' + a.name + '» из долгов? История операций останется в базе.')) return;
      a.deleted = true; a.closed = true; a.updatedAt = Date.now();
      saveData(); closeSheet(); render(); toast('Удалено');
    };
  });
}

const DEBT_DIRS = {
  borrow: { title: 'Взял в долг', from: 'debt', to: 'me' },
  repay: { title: 'Отдал долг', from: 'me', to: 'debt' },
  lend: { title: 'Дал в долг', from: 'me', to: 'debt' },
  collect: { title: 'Мне вернули долг', from: 'debt', to: 'me' }
};

function debtOpSheet(dir, personId) {
  const d = DEBT_DIRS[dir] || DEBT_DIRS.borrow;
  const people = debtAccounts();
  const mine = (App.data.accounts || []).filter(a => a.type !== 'debt' && !a.closed && !a.deleted);
  if (!mine.length) { toast('Сначала добавь свой счёт'); return; }
  const personOpts = people.map(p => `<option value="${p.id}" ${p.id === personId ? 'selected' : ''}>${esc(p.name)}</option>`).join('');

  openSheet(`
    <h3>${d.title}</h3>
    <div class="field"><label>Человек / организация</label>
      <select id="doPerson">
        ${personOpts}
        <option value="__new" ${people.length ? '' : 'selected'}>+ новый человек…</option>
      </select>
    </div>
    <div class="field" id="doNewWrap" style="${people.length ? 'display:none' : ''}">
      <label>Имя</label><input id="doNewName" maxlength="60" placeholder="Например, Вася">
    </div>
    <div class="field"><label>Сумма</label><input id="doAmount" inputmode="decimal" placeholder="0.00"></div>
    <div class="field"><label>Дата</label><input id="doDate" type="date" value="${D.today()}"></div>
    <div class="field"><label>Мой счёт</label><select id="doMine">${mine.map(a => `<option value="${a.id}">${esc(a.name)}</option>`).join('')}</select></div>
    <div class="field"><label>Комментарий</label><input id="doNote" maxlength="200" placeholder="Необязательно"></div>
    <div class="actions">
      <button class="btn" id="doSave" type="button">Сохранить</button>
      <button class="btn soft" id="doCancel" type="button">Отмена</button>
    </div>
  `, sheet => {
    $('#doCancel', sheet).onclick = closeSheet;
    const personSel = $('#doPerson', sheet);
    const syncNew = () => { $('#doNewWrap', sheet).style.display = personSel.value === '__new' ? '' : 'none'; };
    personSel.onchange = syncNew;
    syncNew();
    $('#doSave', sheet).onclick = () => {
      const amt = Math.abs(Money.toMinor($('#doAmount', sheet).value));
      if (!amt) { toast('Введите сумму'); return; }
      let acc = people.find(p => p.id === personSel.value);
      if (!acc) {
        const name = $('#doNewName', sheet).value.trim();
        if (!name) { toast('Введите имя'); return; }
        acc = { id: 'dbt' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
          name, type: 'debt', opening: 0, noTotal: true, closed: false,
          sort: (App.data.accounts || []).length, updatedAt: Date.now() };
        App.data.accounts.push(acc);
      }
      const myId = $('#doMine', sheet).value;
      const date = $('#doDate', sheet).value || D.today();
      const note = 'Долг: ' + acc.name + ($('#doNote', sheet).value.trim() ? ' · ' + $('#doNote', sheet).value.trim() : '');
      const fromId = d.from === 'debt' ? acc.id : myId;
      const toId = d.to === 'debt' ? acc.id : myId;
      if (fromId === toId) { toast('Счёт и человек совпадают'); return; }
      const now = Date.now();
      App.data.transactions.push({ id: uid(), accountId: fromId, date, amount: -amt, transferAccountId: toId, note, updatedAt: now });
      App.data.transactions.push({ id: uid(), accountId: toId, date, amount: amt, transferAccountId: fromId, note, updatedAt: now });
      acc.updatedAt = now;
      saveData(); closeSheet(); render(); toast(d.title + ': ' + Money.fmt(amt));
    };
  });
}

/* ---------- отчёты ---------- */
const REPORT_PRESETS = [[7, '7 дн'], [30, '30 дн'], [90, '3 мес'], [365, 'Год'], [1095, '3 года']];

function reportRange() {
  const r = App.report || {};
  if (r.preset === 'custom' && r.from && r.to && r.from <= r.to) return { from: r.from, to: r.to, preset: 'custom' };
  const n = parseInt(r.preset, 10) || 30;
  return { from: D.addDays(D.today(), -(n - 1)), to: D.today(), preset: String(n) };
}

function periodTotals(from, to) {
  let expense = 0, income = 0, count = 0;
  for (const t of App.data.transactions || []) {
    if (t.deleted || t.transferAccountId || !inRange(t.date, from, to)) continue;
    if (t.amount < 0) expense += -t.amount; else income += t.amount;
    count++;
  }
  return { expense, income, count, net: income - expense };
}

function reportBar(value, max) {
  const w = max > 0 ? Math.max(2, Math.round(value / max * 100)) : 0;
  return `<div class="rp-bar"><i style="width:${Math.min(100, w)}%"></i></div>`;
}

function reportCatHtml(from, to, type) {
  const totals = categoryTotals(App.data, from, to);
  const cats = App.data.categories || [];
  const byId = {};
  cats.forEach(c => { byId[c.id] = c; });
  const kids = {};
  cats.forEach(c => { if (c.parentId) (kids[c.parentId] = kids[c.parentId] || []).push(c); });

  const memo = new Map();
  const totalOf = c => {
    if (memo.has(c.id)) return memo.get(c.id);
    const v = subtreeTotal(totals, App.data, c.id, type);
    memo.set(c.id, v);
    return v;
  };

  let grand = 0, orphan = 0;
  totals.forEach((o, id) => {
    const c = byId[id];
    if (!c) { orphan += o[type] || 0; return; }
    if (c.type === type) grand += o[type] || 0;
  });
  const base = grand + orphan;

  const roots = cats.filter(c => c.type === type && (!c.parentId || !byId[c.parentId]));
  const nodes = roots.map(c => ({ c, v: totalOf(c) })).filter(x => x.v > 0).sort((a, b) => b.v - a.v);
  const max = nodes.length ? nodes[0].v : 1;

  const renderNode = (c, level) => {
    const v = totalOf(c);
    const myKids = (kids[c.id] || []).filter(k => k.type === type && totalOf(k) > 0)
      .sort((a, b) => totalOf(b) - totalOf(a));
    if (v <= 0 && !myKids.length) return '';
    const pct = base ? Math.round(v / base * 100) : 0;
    const label = esc(c.name) + (c.deleted ? ' <span class="pill">удалена</span>' : '');
    const line = `<div class="rp-line" style="padding-left:${(level - 1) * 14}px">
      <div class="grow"><div class="title">${label}</div>${reportBar(v, max)}</div>
      <div class="amount">${Money.fmt(v)}<div class="tiny muted right">${pct}%</div></div>
    </div>`;
    if (!myKids.length) return line;
    return `<details class="rp-node"><summary>${line}</summary><div class="rp-children">${myKids.map(k => renderNode(k, level + 1)).join('')}</div></details>`;
  };

  const body = nodes.map(x => renderNode(x.c, 1)).join('');
  if (!body && !orphan) return '<div class="empty">За период нет данных</div>';
  return body + (orphan > 0 ? `<div class="rp-line"><div class="grow"><div class="title">Без категории</div>${reportBar(orphan, max)}</div>
      <div class="amount">${Money.fmt(orphan)}<div class="tiny muted right">${base ? Math.round(orphan / base * 100) : 0}%</div></div></div>` : '');
}

function reportAccHtml(from, to) {
  const map = accountTotals(App.data, from, to);
  const rows = (App.data.accounts || [])
    .map(a => ({ a, o: map.get(a.id) || { in: 0, out: 0, count: 0 } }))
    .filter(x => x.o.count > 0)
    .sort((x, y) => (y.o.out + y.o.in) - (x.o.out + x.o.in));
  if (!rows.length) return '<div class="empty">За период нет данных</div>';
  const max = Math.max.apply(null, rows.map(x => Math.max(x.o.out, x.o.in)).concat([1]));
  return rows.map(({ a, o }) => `<div class="rp-line">
      <div class="grow"><div class="title">${esc(a.name)}</div>
        <div class="sub">${accTypeName(a.type)} · операций ${o.count}</div>
        ${reportBar(Math.max(o.out, o.in), max)}</div>
      <div class="amount"><div class="neg">−${Money.fmt(o.out)}</div><div class="tiny pos">+${Money.fmt(o.in)}</div></div>
    </div>`).join('');
}

function reportProjHtml(from, to) {
  const { map, none } = projectTotals(App.data, from, to);
  const items = [];
  for (const p of App.data.projects || []) {
    const o = map.get(p.id);
    if (o && o.count) items.push({ name: p.name + (p.deleted ? ' (удалён)' : ''), o });
  }
  if (none.count) items.push({ name: 'Без проекта', o: none });
  items.sort((a, b) => b.o.expense - a.o.expense);
  if (!items.length) return '<div class="empty">За период нет данных</div>';
  const max = Math.max.apply(null, items.map(x => Math.max(x.o.expense, x.o.income)).concat([1]));
  return items.map(x => `<div class="rp-line">
      <div class="grow"><div class="title">${esc(x.name)}</div>
        <div class="sub">операций ${x.o.count}${x.o.income ? ' · доход ' + Money.fmt(x.o.income) : ''}</div>
        ${reportBar(Math.max(x.o.expense, x.o.income), max)}</div>
      <div class="amount neg">${Money.fmt(-x.o.expense)}</div>
    </div>`).join('');
}

function viewScreenReports() {
  const { from, to } = reportRange();
  const r = App.report = App.report || {};
  const mode = r.mode || 'cat';
  const type = r.type || 'expense';
  const tot = periodTotals(from, to);

  const presets = REPORT_PRESETS.map(([n, label]) =>
    `<button data-act="rp:${n}" class="${String(r.preset) === String(n) ? 'on' : ''}">${label}</button>`).join('');

  const modeSeg = `<div class="seg" style="margin-bottom:10px">
    <button data-act="rpm:cat" class="${mode === 'cat' ? 'on' : ''}">Категории</button>
    <button data-act="rpm:acc" class="${mode === 'acc' ? 'on' : ''}">Счета</button>
    <button data-act="rpm:proj" class="${mode === 'proj' ? 'on' : ''}">Проекты</button>
  </div>`;

  const typeSeg = mode === 'cat'
    ? `<div class="seg" style="margin-bottom:10px">
        <button data-act="rpt:expense" class="${type === 'expense' ? 'on' : ''}">Расходы</button>
        <button data-act="rpt:income" class="${type === 'income' ? 'on' : ''}">Доходы</button>
      </div>`
    : '';

  let body = '';
  let title = '';
  if (mode === 'cat') { title = type === 'expense' ? 'Куда ушли деньги' : 'Откуда пришли деньги'; body = reportCatHtml(from, to, type); }
  else if (mode === 'acc') { title = 'По счетам'; body = reportAccHtml(from, to); }
  else { title = 'По проектам'; body = reportProjHtml(from, to); }

  return `${screenHead('Отчёты', 'С ' + D.ru(from) + ' по ' + D.ru(to))}
    <div class="card" style="padding:10px 12px">
      <div class="seg">${presets}</div>
      <div class="two" style="margin-top:10px">
        <div class="field" style="margin:0"><label>С</label><input type="date" data-rp-from value="${from}"></div>
        <div class="field" style="margin:0"><label>По</label><input type="date" data-rp-to value="${to}"></div>
      </div>
    </div>
    <div class="stats">
      <div class="stat"><div class="k">Расходы</div><div class="v neg">${Money.fmt(tot.expense)}</div></div>
      <div class="stat"><div class="k">Доходы</div><div class="v pos">${Money.fmt(tot.income)}</div></div>
      <div class="stat"><div class="k">Сальдо</div><div class="v ${tot.net < 0 ? 'neg' : 'pos'}">${Money.fmt(tot.net, true)}</div></div>
      <div class="stat"><div class="k">Операций</div><div class="v">${tot.count}</div></div>
    </div>
    ${modeSeg}${typeSeg}
    <div class="card"><h2>${title}</h2>${body}</div>
    <div class="hint">Переводы между своими счетами в доходы и расходы не входят. В отчёте по категориям родительская категория считается вместе с подкатегориями.</div>`;
}

/* ---------- привязка обработчиков дополнительных экранов ---------- */
function bindViewExtra() {
  const view = $('#view');
  if (!view) return;
  $$('[data-cat-edit]', view).forEach(row => {
    row.onclick = e => {
      if (e.target.closest('[data-cat-add-child]')) return;
      editCategoryNode(row.dataset.catEdit);
    };
  });
  $$('[data-cat-add-child]', view).forEach(b => {
    b.onclick = e => { e.stopPropagation(); editCategoryNode(null, b.dataset.catAddChild); };
  });
  $$('[data-proj-edit]', view).forEach(row => { row.onclick = () => editProject(row.dataset.projEdit); });
  $$('[data-budget-line]', view).forEach(row => { row.onclick = () => editBudgetLine(row.dataset.budgetLine); });
  $$('[data-debt-open]', view).forEach(row => { row.onclick = () => debtAccountSheet(row.dataset.debtOpen); });
  $$('[data-rp-from]', view).forEach(inp => {
    inp.onchange = () => {
      App.report = Object.assign({}, App.report, { preset: 'custom', from: inp.value, to: $('#view [data-rp-to]') ? $('#view [data-rp-to]').value : D.today() });
      render();
    };
  });
  $$('[data-rp-to]', view).forEach(inp => {
    inp.onchange = () => {
      App.report = Object.assign({}, App.report, { preset: 'custom', from: $('#view [data-rp-from]') ? $('#view [data-rp-from]').value : D.addDays(D.today(), -29), to: inp.value });
      render();
    };
  });
}

/* ---------- действия дополнительных экранов ---------- */
function actExtra(name) {
  if (!name) return;
  if (name.indexOf('screen:') === 0) {
    App.tab = 'settings';
    App.screen = name.slice(7);
    location.hash = 'settings';
    render();
    return;
  }
  if (name === 'back') { App.screen = null; render(); return; }

  if (name === 'cat-new:expense' || name === 'cat-new:income') {
    editCategoryNode(null, null, name.split(':')[1]);
    return;
  }
  if (name === 'project-new') { editProject(null); return; }

  if (!App.budgetMonth) App.budgetMonth = D.today().slice(0, 7);
  if (name === 'budget-prev') { App.budgetMonth = shiftMonth(App.budgetMonth, -1); render(); return; }
  if (name === 'budget-next') { App.budgetMonth = shiftMonth(App.budgetMonth, 1); render(); return; }
  if (name === 'budget-new') {
    if (getBudget(App.data, App.budgetMonth)) { toast('Бюджет на этот месяц уже есть'); render(); return; }
    createBudget(App.budgetMonth, []); toast('Бюджет создан'); return;
  }
  if (name === 'budget-line-new') { editBudgetLine(null); return; }
  if (name === 'budget-copy') {
    const prev = getBudget(App.data, shiftMonth(App.budgetMonth, -1));
    if (!prev) { toast('В прошлом месяце бюджета нет'); return; }
    if (getBudget(App.data, App.budgetMonth)) { toast('Бюджет на этот месяц уже есть'); return; }
    const lines = (prev.lines || []).map(l => ({
      id: 'bl' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
      kind: l.kind, refId: l.refId, limit: l.limit
    }));
    createBudget(App.budgetMonth, lines);
    toast('Скопировано строк: ' + lines.length);
    return;
  }

  if (name.indexOf('debt-op:') === 0) { debtOpSheet(name.slice(8)); return; }

  if (name.indexOf('rp:') === 0) {
    App.report = Object.assign({}, App.report, { preset: name.slice(3) });
    render();
    return;
  }
  if (name.indexOf('rpm:') === 0) {
    App.report = Object.assign({}, App.report, { mode: name.slice(4) });
    render();
    return;
  }
  if (name.indexOf('rpt:') === 0) {
    App.report = Object.assign({}, App.report, { type: name.slice(4) });
    render();
    return;
  }
}

/**
 * 通用工具：极简 DOM 构建、日期与格式化、toast 提示
 */

/** h('div', { class: 'x', onclick: fn }, child1, child2, ...) */
export function h(tag, attrs, ...children) {
  const el = document.createElement(tag);
  let initialValue;
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
      else if (k === 'dataset') Object.assign(el.dataset, v);
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
      else if (k === 'value') initialValue = v;
      else if (k === 'checked' || k === 'disabled' || k === 'required' || k === 'selected') el[k] = !!v;
      else el.setAttribute(k, v === true ? '' : v);
    }
  }
  appendChildren(el, children);
  if (initialValue !== undefined) el.value = initialValue;
  return el;
}

function appendChildren(el, children) {
  for (const c of children) {
    if (c == null || c === false) continue;
    if (Array.isArray(c)) appendChildren(el, c);
    else el.append(c.nodeType ? c : document.createTextNode(String(c)));
  }
}

export function clear(el) {
  while (el.firstChild) el.removeChild(el.firstChild);
  return el;
}

/* ---------- toast ---------- */

let toastBox = null;

export function toast(msg, type = 'info') {
  if (!toastBox) {
    toastBox = h('div', { class: 'toasts' });
    document.body.append(toastBox);
  }
  const t = h('div', { class: 'toast ' + type }, msg);
  toastBox.append(t);
  setTimeout(() => {
    t.classList.add('out');
    setTimeout(() => t.remove(), 320);
  }, 2200);
}

/* ---------- 日期与格式化 ---------- */

const pad2 = (n) => String(n).padStart(2, '0');

export function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function addDays(str, n) {
  const [y, m, d] = str.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  date.setDate(date.getDate() + n);
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

/** '2026-12-18' -> '12月18日 周五' */
export function cnDate(str) {
  if (!str) return '';
  const [y, m, d] = str.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  const wd = '日一二三四五六'[date.getDay()];
  const tail = str === todayStr() ? ' · 今天' : '';
  return `${m}月${d}日 周${wd}${tail}`;
}

/** 分钟数 -> '2 小时 30 分' */
export function fmtMinutes(min) {
  let m = Math.round(Number(min) || 0);
  if (m <= 0) return '0 分钟';
  const hh = Math.floor(m / 60);
  const mm = m % 60;
  if (hh && mm) return `${hh} 小时 ${mm} 分`;
  if (hh) return `${hh} 小时`;
  return `${mm} 分钟`;
}

/** 按科目 key 取科目对象 */
export function subjectOf(meta, key) {
  return meta.subjects.find((s) => s.key === key) || { key, name: key, color: '#888888' };
}
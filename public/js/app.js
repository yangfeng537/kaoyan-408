/**
 * 研途 408 · 考研备考助手 —— 前端入口
 * 负责：主题切换、侧边栏外壳、hash 路由、顶栏刷新
 */

import { api, getToken, setToken, clearToken } from './api.js';
import { h, clear, cnDate } from './ui.js';
import { renderDashboard } from './views/dashboard.js';
import { renderPlan } from './views/plan.js';
import { renderCS } from './views/cs.js';
import { renderMistakes } from './views/mistakes.js';
import { renderScores } from './views/scores.js';
import { renderSettings } from './views/settings.js';

const routes = [
  { path: 'dashboard', label: '总览', icon: '◉', title: '备考总览', render: renderDashboard },
  { path: 'plan', label: '学习计划', icon: '✎', title: '学习计划 · 专注打卡', render: renderPlan },
  { path: 'cs', label: '408 知识点', icon: '❖', title: '408 知识点掌握度', render: renderCS },
  { path: 'mistakes', label: '错题本', icon: '✕', title: '错题本', render: renderMistakes },
  { path: 'scores', label: '模考成绩', icon: '↗', title: '模考成绩', render: renderScores },
  { path: 'settings', label: '设置', icon: '⚙', title: '设置', render: renderSettings },
];

const state = { meta: null, cleanup: null };

/* ==================== 主题 ==================== */

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  const btn = document.getElementById('theme-btn');
  if (btn) btn.textContent = theme === 'dark' ? '☀ 切换为浅色' : '☾ 切换为深色';
}

function initTheme() {
  applyTheme(localStorage.getItem('kaoyan-theme') || 'light');
}

function toggleTheme() {
  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  localStorage.setItem('kaoyan-theme', next);
  applyTheme(next);
}

function logout() {
  clearToken();
  location.reload();
}

/* ==================== 顶栏 ==================== */

async function refreshTopbar() {
  try {
    const ov = await api.overview();
    const dateEl = document.getElementById('chip-date');
    const countEl = document.getElementById('chip-count');
    if (dateEl) dateEl.textContent = cnDate(ov.today);
    if (countEl) {
      countEl.textContent = ov.daysLeft >= 0 ? `距初试 ${ov.daysLeft} 天` : `初试已结束 ${-ov.daysLeft} 天`;
      countEl.classList.toggle('urgent', ov.daysLeft >= 0 && ov.daysLeft <= 30);
    }
  } catch (e) {
    /* 顶栏刷新失败不影响主体内容 */
  }
}

/* ==================== 路由 ==================== */

function currentRoute() {
  const key = (location.hash.replace(/^#\/?/, '') || 'dashboard').split('?')[0];
  return routes.find((r) => r.path === key) || routes[0];
}

async function renderRoute() {
  const route = currentRoute();

  document.querySelectorAll('.nav-item').forEach((a) => {
    a.classList.toggle('active', a.dataset.path === route.path);
  });
  const titleEl = document.getElementById('page-title');
  if (titleEl) titleEl.textContent = route.title;

  const view = document.getElementById('view');
  if (state.cleanup) {
    try { state.cleanup(); } catch (e) { /* 忽略清理错误 */ }
    state.cleanup = null;
  }
  clear(view);
  view.append(h('div', { class: 'loading' }, '加载中…'));

  const ctx = { meta: state.meta, refreshTopbar, reload: renderRoute };
  try {
    const cleanup = await route.render(view, ctx);
    state.cleanup = typeof cleanup === 'function' ? cleanup : null;
  } catch (err) {
    console.error(err);
    clear(view);
    view.append(
      h(
        'div',
        { class: 'card empty' },
        '加载失败：' + (err && err.message ? err.message : err),
        h('br'),
        '请确认后端服务已启动（在项目目录执行 npm start 后刷新页面）。'
      )
    );
  }

  refreshTopbar();
  window.scrollTo({ top: 0 });
}

/* ==================== 登录页 ==================== */

function renderLogin() {
  const app = document.getElementById('app');
  app.classList.add('login-mode');
  clear(app);

  const errBox = h('div', { class: 'login-error', id: 'login-error' });
  const accInput = h('input', { class: 'input', id: 'login-account', type: 'text', autocomplete: 'username', placeholder: '请输入账号' });
  const pwdInput = h('input', { class: 'input', id: 'login-password', type: 'password', autocomplete: 'current-password', placeholder: '请输入密码' });
  const btn = h('button', { class: 'btn btn-primary', type: 'button', id: 'login-btn' }, '登录');

  async function submit() {
    errBox.textContent = '';
    btn.disabled = true;
    btn.textContent = '登录中…';
    try {
      const r = await api.login(accInput.value, pwdInput.value);
      setToken(r.token);
      boot();
    } catch (e) {
      errBox.textContent = (e && e.message) || '登录失败，请重试';
      btn.disabled = false;
      btn.textContent = '登录';
    }
  }

  btn.addEventListener('click', submit);
  accInput.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') pwdInput.focus(); });
  pwdInput.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') submit(); });

  const card = h(
    'div',
    { class: 'login-card' },
    h('div', { class: 'login-brand' },
      h('div', { class: 'brand-logo' }, '408'),
      h('div', { class: 'login-name' }, '马杨考408上211'),
      h('div', { class: 'login-sub' }, '考研备考助手')
    ),
    h('div', { class: 'field' }, h('label', {}, '账号'), accInput),
    h('div', { class: 'field' }, h('label', {}, '密码'), pwdInput),
    errBox,
    btn
  );
  app.append(h('div', { class: 'login-wrap' }, card));
  accInput.focus();
}

/* ==================== 外壳与启动 ==================== */

function buildShell() {
  const app = document.getElementById('app');
  app.classList.remove('login-mode');

  const sidebar = h(
    'aside',
    { class: 'sidebar' },
    h(
      'div',
      { class: 'brand' },
      h('div', { class: 'brand-logo' }, '408'),
      h('div', { class: 'brand-text' }, h('div', { class: 'brand-name' }, '马杨考408上211'), h('div', { class: 'brand-sub' }, '考研备考助手'))
    ),
    h(
      'nav',
      { class: 'nav' },
      routes.map((r) =>
        h(
          'a',
          { class: 'nav-item', href: '#/' + r.path, dataset: { path: r.path } },
          h('span', { class: 'nav-icon' }, r.icon),
          h('span', {}, r.label)
        )
      )
    ),
    h(
      'div',
      { class: 'sidebar-foot' },
      h('button', { class: 'theme-btn', id: 'theme-btn', type: 'button', onclick: toggleTheme }, '☾ 切换为深色'),
      h('button', { class: 'btn-ghost logout-btn', type: 'button', onclick: logout }, '退出登录'),
      h('div', { class: 'sidebar-note' }, '数据保存在云数据库')
    )
  );

  const topbar = h(
    'header',
    { class: 'topbar' },
    h('h1', { class: 'page-title', id: 'page-title' }, '备考总览'),
    h(
      'div',
      { class: 'topbar-right' },
      h('span', { class: 'chip', id: 'chip-date' }, ''),
      h('span', { class: 'chip chip-count', id: 'chip-count' }, '')
    )
  );

  const main = h('main', { class: 'main' }, topbar, h('section', { id: 'view' }));

  clear(app);
  app.append(sidebar, main);
  applyTheme(document.documentElement.dataset.theme || 'light');
}

async function boot() {
  initTheme();
  const app = document.getElementById('app');
  if (!getToken()) {
    renderLogin();
    return;
  }
  try {
    state.meta = await api.meta();
  } catch (err) {
    if (err && err.unauthorized) { renderLogin(); return; }
    clear(app);
    app.append(
      h(
        'div',
        { class: 'boot-error' },
        '无法连接后端服务：' + (err && err.message ? err.message : err),
        h('br'),
        '请在项目目录执行 npm start，确认终端出现「http://localhost:3000」后再刷新本页。'
      )
    );
    return;
  }
  buildShell();
  window.addEventListener('hashchange', renderRoute);
  renderRoute();
}

boot();
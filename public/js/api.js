/**
 * 前端 API 封装：统一走 /api 前缀，自动 JSON 序列化、令牌携带与错误处理
 */

const TOKEN_KEY = 'kaoyan-token';

export function getToken() { return localStorage.getItem(TOKEN_KEY) || ''; }
export function setToken(t) { localStorage.setItem(TOKEN_KEY, t || ''); }
export function clearToken() { localStorage.removeItem(TOKEN_KEY); }

async function request(path, options = {}) {
  const config = { method: options.method || 'GET', headers: {} };
  const token = getToken();
  if (token) config.headers['Authorization'] = 'Bearer ' + token;
  if (options.body !== undefined) {
    config.headers['Content-Type'] = 'application/json';
    config.body = JSON.stringify(options.body);
  }
  let res;
  try {
    res = await fetch('/api' + path, config);
  } catch (e) {
    throw new Error('无法连接后端服务，请确认已执行 npm start');
  }
  let data = null;
  try { data = await res.json(); } catch (e) { /* 忽略非 JSON 响应 */ }
  if (res.status === 401) {
    clearToken();
    const err = new Error((data && data.error) || '未登录或登录已过期');
    err.unauthorized = true;
    throw err;
  }
  if (!res.ok) throw new Error((data && data.error) || `请求失败（${res.status}）`);
  return data;
}

export const api = {
  login: (account, password) => request('/login', { method: 'POST', body: { account, password } }),
  meta: () => request('/meta'),
  overview: (date) => request('/overview' + (date ? `?date=${date}` : '')),

  tasks: (date) => request('/tasks?date=' + date),
  addTask: (body) => request('/tasks', { method: 'POST', body }),
  updateTask: (id, body) => request(`/tasks/${id}`, { method: 'PATCH', body }),
  deleteTask: (id) => request(`/tasks/${id}`, { method: 'DELETE' }),

  sessions: (date) => request('/sessions?date=' + date),
  addSession: (body) => request('/sessions', { method: 'POST', body }),
  deleteSession: (id) => request(`/sessions/${id}`, { method: 'DELETE' }),

  knowledge: () => request('/knowledge'),
  updateKnowledge: (id, status) => request(`/knowledge/${encodeURIComponent(id)}`, { method: 'PATCH', body: { status } }),

  mistakes: () => request('/mistakes'),
  addMistake: (body) => request('/mistakes', { method: 'POST', body }),
  updateMistake: (id, body) => request(`/mistakes/${id}`, { method: 'PATCH', body }),
  deleteMistake: (id) => request(`/mistakes/${id}`, { method: 'DELETE' }),

  scores: () => request('/scores'),
  addScore: (body) => request('/scores', { method: 'POST', body }),
  deleteScore: (id) => request(`/scores/${id}`, { method: 'DELETE' }),

  settings: () => request('/settings'),
  saveSettings: (body) => request('/settings', { method: 'PUT', body }),
};
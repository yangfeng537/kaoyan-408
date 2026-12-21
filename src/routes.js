'use strict';

/**
 * 后端 API 路由（全部挂在 /api 下）
 *
 *  GET    /api/meta                    考试科目、408 章节等元数据
 *  GET    /api/overview                总览聚合（倒计时、今日任务、时长统计、掌握度、打卡、模考）
 *  GET    /api/tasks?date=YYYY-MM-DD   某天任务
 *  POST   /api/tasks                   新增任务
 *  PATCH  /api/tasks/:id               修改 / 勾选任务
 *  DELETE /api/tasks/:id               删除任务
 *  GET    /api/sessions?date=          学习记录
 *  POST   /api/sessions                记录学习时长
 *  DELETE /api/sessions/:id            删除学习记录
 *  GET    /api/knowledge               408 知识点清单
 *  PATCH  /api/knowledge/:id           更新章节掌握状态 0~3
 *  GET    /api/mistakes                错题本
 *  POST   /api/mistakes                新增错题
 *  PATCH  /api/mistakes/:id            标记掌握 / 取消
 *  DELETE /api/mistakes/:id            删除错题
 *  GET    /api/scores                  模考成绩
 *  POST   /api/scores                  新增模考成绩
 *  DELETE /api/scores/:id              删除模考成绩
 *  GET    /api/settings                设置
 *  PUT    /api/settings                保存设置
 *  GET    /api/export                  导出全部数据（JSON）
 */

const express = require('express');
const store = require('./db');
const { SUBJECTS, CS_PARTS, findSubject } = require('./seed');
const { loginHandler, authMiddleware } = require('./auth');

const router = express.Router();

/* Express 4 不会自动捕获 async 处理函数里的异常：统一包一层，出错自动交给全局错误处理 */
function wrapAsync(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}
for (const method of ['get', 'post', 'put', 'patch', 'delete', 'use']) {
  const original = router[method].bind(router);
  router[method] = (path, ...handlers) => {
    const wrapped = handlers.map((h) => (typeof h === 'function' ? wrapAsync(h) : h));
    return typeof path === 'function' ? original(wrapAsync(path)) : original(path, ...wrapped);
  };
}

/* ==================== 登录鉴权 ==================== */

// 登录接口不校验令牌；其余 /api 接口都必须带有效令牌
router.post('/login', loginHandler);
router.use(authMiddleware);

/* ==================== 工具函数 ==================== */

const pad2 = (n) => String(n).padStart(2, '0');

function isDate(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(s + 'T00:00:00');
  return !Number.isNaN(d.getTime());
}

function toDate(str) {
  const [y, m, d] = str.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function toStr(d) {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function todayStr() {
  return toStr(new Date());
}

function addDays(str, n) {
  const d = toDate(str);
  d.setDate(d.getDate() + n);
  return toStr(d);
}

/** to - from 的天数差 */
function diffDays(from, to) {
  return Math.round((toDate(to) - toDate(from)) / 86400000);
}

/** 周一为一周的开始 */
function startOfWeek(str) {
  const d = toDate(str);
  const wd = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - wd);
  return toStr(d);
}

const sum = (arr) => arr.reduce((a, b) => a + b, 0);

function clampInt(v, min, max, fallback) {
  const n = Math.round(Number(v));
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function cleanText(v, maxLen) {
  return String(v == null ? '' : v).trim().slice(0, maxLen);
}

function bad(res, msg) {
  return res.status(400).json({ error: msg });
}

/* ==================== 元数据 ==================== */

router.get('/meta', async (req, res) => {
  res.json({
    subjects: SUBJECTS,
    csParts: CS_PARTS.map((p) => ({ key: p.key, name: p.name, score: p.score, chapters: p.chapters })),
  });
});

/* ==================== 总览聚合 ==================== */

router.get('/overview', async (req, res) => {
  const d = await store.load();
  const today = isDate(req.query.date) ? req.query.date : todayStr();
  const s = d.settings;

  const daysLeft = diffDays(today, s.examDate);
  const weekStart = startOfWeek(today);
  const weekEnd = addDays(weekStart, 6);

  // 今日任务
  const todayTasks = d.tasks
    .filter((t) => t.date === today)
    .sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0) || a.id - b.id);

  // 学习时长
  const todayMinutes = sum(d.sessions.filter((x) => x.date === today).map((x) => x.minutes));
  const weekSessions = d.sessions.filter((x) => x.date >= weekStart && x.date <= weekEnd);
  const weekMinutes = sum(weekSessions.map((x) => x.minutes));
  const totalMinutes = sum(d.sessions.map((x) => x.minutes));

  const weekBySubject = {};
  const totalBySubject = {};
  SUBJECTS.forEach((sb) => {
    weekBySubject[sb.key] = 0;
    totalBySubject[sb.key] = 0;
  });
  d.sessions.forEach((x) => {
    if (totalBySubject[x.subject] != null) totalBySubject[x.subject] += x.minutes;
  });
  weekSessions.forEach((x) => {
    if (weekBySubject[x.subject] != null) weekBySubject[x.subject] += x.minutes;
  });

  // 近 7 天时长（含今天）
  const last7 = [];
  for (let i = 6; i >= 0; i -= 1) {
    const day = addDays(today, -i);
    last7.push({ date: day, minutes: sum(d.sessions.filter((x) => x.date === day).map((x) => x.minutes)) });
  }

  // 连续打卡：当天有学习记录或完成过任务即算打卡，今天没学则从昨天开始往前数
  const activeDays = new Set();
  d.sessions.forEach((x) => { if (x.minutes > 0 && x.date) activeDays.add(x.date); });
  d.tasks.forEach((t) => { if (t.done && t.date) activeDays.add(t.date); });
  let streak = 0;
  let cursor = activeDays.has(today) ? today : addDays(today, -1);
  while (activeDays.has(cursor)) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }

  // 408 知识点掌握度（按每门课的分值加权）
  const csParts = CS_PARTS.map((p) => {
    const items = d.knowledge.filter((k) => k.part === p.key);
    const counts = [0, 0, 0, 0];
    items.forEach((k) => counts[Math.min(3, Math.max(0, k.status || 0))] += 1);
    const total = items.length;
    const pct = total ? Math.round((sum(items.map((k) => k.status || 0)) / (total * 3)) * 100) : 0;
    return { key: p.key, name: p.name, score: p.score, total, counts, pct };
  });
  const csPct = Math.round(sum(csParts.map((p) => p.pct * p.score)) / 150);

  // 最近 8 次模考（按日期升序，方便画折线）
  const scores = [...d.scores]
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : (a.createdAt || 0) - (b.createdAt || 0)))
    .slice(-8);

  res.json({
    today,
    daysLeft,
    settings: s,
    todayTasks,
    todayDone: todayTasks.filter((t) => t.done).length,
    todayMinutes,
    weekMinutes,
    totalMinutes,
    weekStart,
    weekBySubject,
    totalBySubject,
    last7,
    streak,
    csParts,
    csPct,
    scores,
  });
});

/* ==================== 每日任务 ==================== */

router.get('/tasks', async (req, res) => {
  const d = await store.load();
  const date = isDate(req.query.date) ? req.query.date : null;
  const list = (date ? d.tasks.filter((t) => t.date === date) : [...d.tasks])
    .sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0) || a.id - b.id);
  res.json(list);
});

router.post('/tasks', async (req, res) => {
  const d = await store.load();
  const { title, subject, date, planMinutes } = req.body || {};
  const cleanTitle = cleanText(title, 120);
  if (!cleanTitle) return bad(res, '请填写任务内容');
  if (!findSubject(subject)) return bad(res, '科目不正确');
  const task = {
    id: store.nextId(),
    title: cleanTitle,
    subject,
    date: isDate(date) ? date : todayStr(),
    planMinutes: clampInt(planMinutes, 0, 1440, 0),
    done: false,
    doneAt: null,
    createdAt: Date.now(),
  };
  d.tasks.push(task);
  await store.save();
  res.status(201).json(task);
});

router.patch('/tasks/:id', async (req, res) => {
  const d = await store.load();
  const task = d.tasks.find((t) => t.id === Number(req.params.id));
  if (!task) return res.status(404).json({ error: '任务不存在' });

  const { title, subject, date, planMinutes, done } = req.body || {};
  if (title !== undefined) {
    const cleanTitle = cleanText(title, 120);
    if (!cleanTitle) return bad(res, '任务内容不能为空');
    task.title = cleanTitle;
  }
  if (subject !== undefined) {
    if (!findSubject(subject)) return bad(res, '科目不正确');
    task.subject = subject;
  }
  if (date !== undefined) {
    if (!isDate(date)) return bad(res, '日期格式不正确');
    task.date = date;
  }
  if (planMinutes !== undefined) task.planMinutes = clampInt(planMinutes, 0, 1440, task.planMinutes);
  if (done !== undefined) {
    task.done = !!done;
    task.doneAt = task.done ? Date.now() : null;
  }
  await store.save();
  res.json(task);
});

router.delete('/tasks/:id', async (req, res) => {
  const d = await store.load();
  const idx = d.tasks.findIndex((t) => t.id === Number(req.params.id));
  if (idx === -1) return res.status(404).json({ error: '任务不存在' });
  const [removed] = d.tasks.splice(idx, 1);
  await store.save();
  res.json({ ok: true, id: removed.id });
});

/* ==================== 学习记录（时长打卡） ==================== */

router.get('/sessions', async (req, res) => {
  const d = await store.load();
  const { date, from, to } = req.query;
  let list = [...d.sessions];
  if (isDate(date)) list = list.filter((x) => x.date === date);
  else {
    if (isDate(from)) list = list.filter((x) => x.date >= from);
    if (isDate(to)) list = list.filter((x) => x.date <= to);
  }
  list.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : (b.createdAt || 0) - (a.createdAt || 0)));
  res.json(list);
});

router.post('/sessions', async (req, res) => {
  const d = await store.load();
  const { subject, minutes, date, note } = req.body || {};
  if (!findSubject(subject)) return bad(res, '科目不正确');
  const mins = Math.round(Number(minutes));
  if (!Number.isFinite(mins) || mins < 1 || mins > 720) return bad(res, '学习时长需在 1~720 分钟之间');
  const session = {
    id: store.nextId(),
    subject,
    minutes: mins,
    date: isDate(date) ? date : todayStr(),
    note: cleanText(note, 80),
    createdAt: Date.now(),
  };
  d.sessions.push(session);
  await store.save();
  res.status(201).json(session);
});

router.delete('/sessions/:id', async (req, res) => {
  const d = await store.load();
  const idx = d.sessions.findIndex((x) => x.id === Number(req.params.id));
  if (idx === -1) return res.status(404).json({ error: '记录不存在' });
  const [removed] = d.sessions.splice(idx, 1);
  await store.save();
  res.json({ ok: true, id: removed.id });
});

/* ==================== 408 知识点掌握度 ==================== */

router.get('/knowledge', async (req, res) => {
  res.json((await store.load()).knowledge);
});

router.patch('/knowledge/:id', async (req, res) => {
  const d = await store.load();
  const item = d.knowledge.find((k) => k.id === req.params.id);
  if (!item) return res.status(404).json({ error: '知识点不存在' });
  const status = Number(req.body && req.body.status);
  if (![0, 1, 2, 3].includes(status)) return bad(res, '状态只能是 0~3');
  item.status = status;
  item.updatedAt = Date.now();
  await store.save();
  res.json(item);
});

/* ==================== 错题本 ==================== */

router.get('/mistakes', async (req, res) => {
  const d = await store.load();
  const { subject } = req.query;
  const list = (subject && findSubject(subject) ? d.mistakes.filter((m) => m.subject === subject) : [...d.mistakes])
    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0) || b.id - a.id);
  res.json(list);
});

router.post('/mistakes', async (req, res) => {
  const d = await store.load();
  const { subject, chapter, title, reason } = req.body || {};
  if (!findSubject(subject)) return bad(res, '科目不正确');
  const cleanTitle = cleanText(title, 500);
  if (!cleanTitle) return bad(res, '请填写题目或考点内容');
  const item = {
    id: store.nextId(),
    subject,
    chapter: cleanText(chapter, 60),
    title: cleanTitle,
    reason: cleanText(reason, 20) || '未标注',
    mastered: false,
    date: todayStr(),
    createdAt: Date.now(),
  };
  d.mistakes.push(item);
  await store.save();
  res.status(201).json(item);
});

router.patch('/mistakes/:id', async (req, res) => {
  const d = await store.load();
  const item = d.mistakes.find((m) => m.id === Number(req.params.id));
  if (!item) return res.status(404).json({ error: '错题不存在' });
  const body = req.body || {};
  if (body.mastered !== undefined) item.mastered = !!body.mastered;
  if (body.chapter !== undefined) item.chapter = cleanText(body.chapter, 60);
  if (body.reason !== undefined) item.reason = cleanText(body.reason, 20) || '未标注';
  if (body.title !== undefined) {
    const cleanTitle = cleanText(body.title, 500);
    if (!cleanTitle) return bad(res, '题目内容不能为空');
    item.title = cleanTitle;
  }
  await store.save();
  res.json(item);
});

router.delete('/mistakes/:id', async (req, res) => {
  const d = await store.load();
  const idx = d.mistakes.findIndex((m) => m.id === Number(req.params.id));
  if (idx === -1) return res.status(404).json({ error: '错题不存在' });
  const [removed] = d.mistakes.splice(idx, 1);
  await store.save();
  res.json({ ok: true, id: removed.id });
});

/* ==================== 模考成绩 ==================== */

const SCORE_LIMITS = { politics: 100, english: 100, math: 150, cs: 150 };

router.get('/scores', async (req, res) => {
  const list = [...(await store.load()).scores].sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? 1 : -1;
    return (b.createdAt || 0) - (a.createdAt || 0);
  });
  res.json(list);
});

router.post('/scores', async (req, res) => {
  const d = await store.load();
  const body = req.body || {};
  const record = {
    id: store.nextId(),
    date: isDate(body.date) ? body.date : todayStr(),
    name: cleanText(body.name, 60) || '模考',
    createdAt: Date.now(),
  };
  let total = 0;
  for (const key of Object.keys(SCORE_LIMITS)) {
    const v = clampInt(body[key], 0, SCORE_LIMITS[key], 0);
    record[key] = v;
    total += v;
  }
  record.total = total;
  d.scores.push(record);
  await store.save();
  res.status(201).json(record);
});

router.delete('/scores/:id', async (req, res) => {
  const d = await store.load();
  const idx = d.scores.findIndex((x) => x.id === Number(req.params.id));
  if (idx === -1) return res.status(404).json({ error: '记录不存在' });
  const [removed] = d.scores.splice(idx, 1);
  await store.save();
  res.json({ ok: true, id: removed.id });
});

/* ==================== 设置 ==================== */

router.get('/settings', async (req, res) => {
  res.json((await store.load()).settings);
});

router.put('/settings', async (req, res) => {
  const d = await store.load();
  const body = req.body || {};
  if (body.userName !== undefined) d.settings.userName = cleanText(body.userName, 30);
  if (body.target !== undefined) d.settings.target = cleanText(body.target, 60);
  if (body.examDate !== undefined) {
    if (!isDate(body.examDate)) return bad(res, '考试日期格式不正确');
    d.settings.examDate = body.examDate;
  }
  if (body.dailyGoalMinutes !== undefined) d.settings.dailyGoalMinutes = clampInt(body.dailyGoalMinutes, 0, 1440, d.settings.dailyGoalMinutes);
  await store.save();
  res.json(d.settings);
});

/* ==================== 导出数据 ==================== */

router.get('/export', async (req, res) => {
  const d = await store.load();
  res.setHeader('Content-Disposition', 'attachment; filename="kaoyan-408-data.json"');
  res.json({ exportedAt: new Date().toISOString(), ...d });
});

/* ==================== /api 404 ==================== */

router.use((req, res) => {
  res.status(404).json({ error: '接口不存在：' + req.method + ' /api' + req.path });
});

module.exports = router;
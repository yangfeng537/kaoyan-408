'use strict';

/**
 * 数据存储层（双驱动）
 *
 *  1）云端模式（线上 Vercel 默认）：Supabase REST 接口，整库状态存到 public.kaoyan_state 表
 *     第 1 行（id=1）的 data(jsonb) 字段里。无需额外 npm 依赖，用 Node 18+ 自带的 fetch。
 *  2）本地模式：数据保存在 data/db.json（设置环境变量 KAOYAN_STORAGE=local 强制使用，
 *     或者把 SUPABASE_URL / SUPABASE_KEY 置空）。
 *
 *  所有读写接口都是 async，路由里需要 await。
 */

const fs = require('fs');
const path = require('path');
const { knowledgeSeed } = require('./seed');

const DATA_DIR = path.join(__dirname, '..', 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

/* ==================== Supabase 云端配置 ==================== */

// 默认指向「AI起名平台」组织下的 Supabase 项目（公开 publishable key，可安全放在前端/仓库中）
const DEFAULT_SUPABASE_URL = 'https://upmsmvtgqcedgcmmfert.supabase.co';
const DEFAULT_SUPABASE_KEY = 'sb_publishable_HJtMdexzPSTaWFfagQD8sA_hL-S61uc';

const CLOUD_URL = (process.env.SUPABASE_URL !== undefined ? process.env.SUPABASE_URL : DEFAULT_SUPABASE_URL).replace(/\/+$/, '');
const CLOUD_KEY = process.env.SUPABASE_KEY !== undefined
  ? process.env.SUPABASE_KEY
  : (process.env.SUPABASE_ANON_KEY !== undefined ? process.env.SUPABASE_ANON_KEY : DEFAULT_SUPABASE_KEY);
const CLOUD_TABLE = process.env.SUPABASE_TABLE || 'kaoyan_state';
const CLOUD_ROW_ID = 1;

const USE_CLOUD = process.env.KAOYAN_STORAGE !== 'local' && Boolean(CLOUD_URL && CLOUD_KEY);

const DEFAULT_SETTINGS = {
  userName: '马杨',
  target: '考 408 上 211',
  examDate: '2027-12-18', // 2028 级考研初试（预计，12 月第三个周六），可在「设置」里修改
  dailyGoalMinutes: 360, // 每日目标学习时长（分钟）
};

let db = null;

function defaultDB() {
  return {
    settings: { ...DEFAULT_SETTINGS },
    seq: 0,
    tasks: [],
    sessions: [],
    knowledge: knowledgeSeed(),
    mistakes: [],
    scores: [],
  };
}

/** 把任意读到的数据规整为完整结构，避免旧数据/坏数据缺字段 */
function normalize(raw) {
  const d = raw && typeof raw === 'object' ? raw : {};
  if (!d.settings || typeof d.settings !== 'object') d.settings = {};
  d.settings = { ...DEFAULT_SETTINGS, ...d.settings };
  for (const key of ['tasks', 'sessions', 'mistakes', 'scores']) {
    if (!Array.isArray(d[key])) d[key] = [];
  }
  if (!Array.isArray(d.knowledge) || !d.knowledge.length) d.knowledge = knowledgeSeed();
  d.seq = Number(d.seq) || 0;
  return d;
}

/* ==================== 本地文件驱动 ==================== */

function localLoad() {
  if (db) return db;
  try {
    if (fs.existsSync(DB_FILE)) {
      db = normalize(JSON.parse(fs.readFileSync(DB_FILE, 'utf8')));
    } else {
      db = defaultDB();
      localSave();
    }
  } catch (err) {
    console.error('[db] 读取 data/db.json 失败，已回退到默认数据：', err.message);
    db = defaultDB();
  }
  return db;
}

function localSave() {
  if (!db) return;
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = DB_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmp, DB_FILE);
}

/* ==================== Supabase 云端驱动 ==================== */

function cloudHeaders(extra) {
  return {
    apikey: CLOUD_KEY,
    Authorization: `Bearer ${CLOUD_KEY}`,
    'Content-Type': 'application/json',
    ...(extra || {}),
  };
}

async function cloudRequest(pathname, init) {
  const url = `${CLOUD_URL}/rest/v1/${pathname}`;
  let res;
  try {
    res = await fetch(url, { ...init, headers: cloudHeaders(init && init.headers), cache: 'no-store' });
  } catch (err) {
    const e = new Error('连接云数据库（Supabase）失败：' + err.message);
    e.status = 503;
    throw e;
  }
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    const e = new Error(`云数据库请求失败（${res.status}）：${text.slice(0, 300)}`);
    e.status = 502;
    throw e;
  }
  return res;
}

async function cloudLoad() {
  if (db) return db;
  const res = await cloudRequest(`${CLOUD_TABLE}?id=eq.${CLOUD_ROW_ID}&select=data`);
  const rows = await res.json();
  if (Array.isArray(rows) && rows.length && rows[0].data) {
    db = normalize(rows[0].data);
  } else {
    // 第一次使用：写入初始数据
    db = defaultDB();
    await cloudSave();
  }
  return db;
}

async function cloudSave() {
  if (!db) return;
  await cloudRequest(CLOUD_TABLE, {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify({ id: CLOUD_ROW_ID, data: db, updated_at: new Date().toISOString() }),
  });
}

/* ==================== 对外接口 ==================== */

/** 读取整库（首次会从云端/本地加载，必要时写入初始数据） */
async function load() {
  return USE_CLOUD ? cloudLoad() : localLoad();
}

/** 把内存中的整库写回云端/本地 */
async function save() {
  return USE_CLOUD ? cloudSave() : localSave();
}

/** 自增主键（任务 / 学习记录 / 错题 / 模考共用）；调用前请先 await load() */
function nextId() {
  if (!db) throw new Error('数据尚未加载，请先 await store.load()');
  db.seq += 1;
  return db.seq;
}

module.exports = { load, save, nextId, DB_FILE, USE_CLOUD, CLOUD_TABLE };
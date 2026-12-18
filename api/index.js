'use strict';

/**
 * Vercel Serverless Function 入口（对应线上 /api/* 请求）
 * - 静态页面由 Vercel 直接托管 public/ 目录
 * - 这里只负责把 Express 的 API 路由导出为无服务器函数
 */

const express = require('express');
const apiRouter = require('../src/routes');

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));
app.use('/api', apiRouter);

// 统一错误处理（含 async 路由里抛出的异常 / Supabase 请求失败）
app.use((err, req, res, next) => {
  console.error('[api error]', err && err.stack ? err.stack : err);
  if (res.headersSent) return next(err);
  res.status((err && err.status) || 500).json({ error: (err && err.message) || '服务器内部错误' });
});

module.exports = app;
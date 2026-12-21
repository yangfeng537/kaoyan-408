'use strict';

/**
 * 研途 408 · 考研备考助手 —— 服务入口
 * 启动：node server.js   然后浏览器打开 http://localhost:3000
 */

const path = require('path');
const express = require('express');
const apiRouter = require('./src/routes');

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '1mb' }));

// 简单的 API 请求日志，方便在终端观察前后端通信
app.use((req, res, next) => {
  if (req.path.startsWith('/api')) {
    const t = new Date().toLocaleTimeString('zh-CN', { hour12: false });
    console.log(`[${t}] ${req.method} ${req.originalUrl}`);
  }
  next();
});

// 后端 API
app.use('/api', apiRouter);

// 前端静态资源（public 目录）
app.use(express.static(path.join(__dirname, 'public')));

// 统一错误处理
app.use((err, req, res, next) => {
  console.error('[error]', err);
  if (res.headersSent) return next(err);
  res.status(500).json({ error: '服务器内部错误' });
});

app.listen(PORT, () => {
  console.log('');
  console.log('  ┌────────────────────────────────────────────┐');
  console.log('  │   考408上211 · 考研备考助手 已启动          │');
  console.log(`  │   本机访问： http://localhost:${PORT}         │`);
  console.log('  │   按 Ctrl + C 停止服务                      │');
  console.log('  └────────────────────────────────────────────┘');
  console.log('');
});
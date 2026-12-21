# 马杨考408上211 · 考研备考助手

面向 **计算机专硕（政治 101 + 英语二 204 + 数学二 302 + 408）** 的全栈备考网页：Express 后端 + 原生 JS 前端。

- **线上版（随时可访问）**：<https://mayang06.rangzijigenghao.online>（备用：<https://kaoyan-408-nine.vercel.app>）——代码在 GitHub `yangfeng537/kaoyan-408`，由 GitHub Actions 自动部署到 Vercel，数据存 Supabase 云数据库。
- **本地版**：`npm start` 后打开 <http://localhost:3000>，数据存 `data/db.json`（设置 `KAOYAN_STORAGE=local` 可强制走本地文件）。

## 一、功能一览

| 页面 | 能做什么 |
| --- | --- |
| 总览 `#/dashboard` | 初试倒计时、今日目标进度环、连续打卡天数、本周各科时长、今日任务勾选、408 掌握度、最近模考总分趋势 |
| 学习计划 `#/plan` | 按天（前一天 / 今天 / 后一天）添加和勾选任务；**专注计时器**（25/45/60 分钟，到点自动记入学习记录）；手动记录每科学习时长 |
| 408 知识点 `#/cs` | 四门课 26 章清单（数据结构 45、组成原理 45、操作系统 35、计算机网络 25），章节状态循环切换「未开始 → 了解 → 熟悉 → 掌握」，按分值加权算掌握度 |
| 错题本 `#/mistakes` | 记录题目/考点、章节、错因（带各科章节提示），按科目筛选、标记已掌握、删除 |
| 模考成绩 `#/scores` | 录入四科分数自动算总分，统计最近/最高/平均分，总分趋势折线图，历次成绩表 |
| 设置 `#/settings` | 姓名、目标院校/专业、初试日期、每日目标学习时长，导出全部数据（JSON） |

右上角可切换浅色 / 深色主题；侧边栏底部可切换主题、退出登录；页面在手机宽度下自动变为顶部导航。

## 二、目录结构

```
kaoyan-408/
├─ server.js              # 服务入口：静态资源 + /api 路由 + 日志
├─ package.json
├─ src/
│  ├─ db.js               # JSON 文件存储（data/db.json，原子写入）
│  ├─ auth.js             # 账号密码登录校验：令牌签发 + 鉴权中间件
│  ├─ seed.js             # 考试科目 + 408 四门课 26 章种子数据
│  └─ routes.js           # 全部 REST 接口
├─ public/                # 前端（原生 ES Module，无打包工具）
│  ├─ index.html
│  ├─ css/style.css
│  └─ js/
│     ├─ app.js           # 外壳、hash 路由、主题、顶栏
│     ├─ api.js           # fetch 封装
│     ├─ ui.js            # DOM 构建 h()、日期/时长格式化、toast
│     ├─ charts.js        # 纯 SVG 圆环 + 折线图
│     └─ views/           # 6 个页面：dashboard / plan / cs / mistakes / scores / settings
└─ data/db.json           # 首次启动自动生成（所有数据都在这）
```

## 三、运行步骤（Windows）

> 打开 <http://localhost:3000> 先进入登录页，用账号 `19837614350`、密码 `411525My4350` 登录后才能使用；侧边栏底部可退出登录。
> **服务必须一直开着**：电脑重启、或启动服务的窗口被关掉后，再打开网址会连不上，按下面步骤重新启动即可。

### 方式 A：双击启动（推荐）

双击项目文件夹里的 **`启动网站.bat`**：会自动找到 Node、启动服务并打开浏览器。**用的时候别关那个黑窗口**，关掉窗口 = 停止网站。

### 方式 B：命令行启动

1. 打开终端进入项目目录：

   ```powershell
   cd C:\Users\31091\Doubao\chats\2026-12-18\new-chat\kaoyan-408
   ```

2. 安装依赖（只需一次，已安装可跳过）：

   ```powershell
   npm install
   ```

3. 启动服务：

   ```powershell
   npm start
   ```

   看到 `本机访问： http://localhost:3000` 即成功。

4. 浏览器打开 <http://localhost:3000>，先到「设置」确认初试日期（默认 `2027-12-18`）和每日目标。

> 停止服务：终端按 `Ctrl + C`。开发时可用 `npm run dev`（改后端代码自动重启）。

### 端口被占用

```powershell
$env:PORT=3001; npm start
```

然后访问 <http://localhost:3001>。

## 四、线上部署（GitHub + Supabase + Vercel）

```
本机改代码 → git push / 上传到 GitHub 仓库 yangfeng537/kaoyan-408
           → GitHub Actions（.github/workflows/deploy.yml）自动执行 vercel deploy --prod
           → 线上 https://mayang06.rangzijigenghao.online
           → 数据读写走 Supabase REST（public.kaoyan_state 表第 1 行的 data 字段）
```

1. **GitHub 仓库**：<https://github.com/yangfeng537/kaoyan-408>（公开）。以后每次 `git push` 到 `main` 分支，或到 Actions 页面手动点「Run workflow」，都会自动重新部署。
2. **Vercel 令牌**：仓库 Settings → Secrets and variables → Actions 里已配置 `VERCEL_TOKEN`，Actions 里的 Vercel CLI 用它登录账号 `mayang1` 部署项目 `kaoyan-408`。
3. **Vercel 配置**：根目录 `api/index.js` 是 Serverless 入口（Express 路由挂在 `/api`），`vercel.json` 里把 `/api/*` 重写到它，并把 `public/` 作为静态站点目录。
4. **Supabase 数据表**：`src/db.js` 默认云模式，读写 `https://upmsmvtgqcedgcmmfert.supabase.co/rest/v1/kaoyan_state`（用的是公开 publishable key，可放仓库）。如果换新 Supabase 项目，先删表重建，再在 SQL Editor 执行：

   ```sql
   create table if not exists public.kaoyan_state (
     id int primary key,
     data jsonb not null default '{}'::jsonb,
     updated_at timestamptz not null default now()
   );
   alter table public.kaoyan_state enable row level security;
   grant select, insert, update, delete on public.kaoyan_state to anon;
   drop policy if exists "kaoyan_state_all_anon" on public.kaoyan_state;
   create policy "kaoyan_state_all_anon" on public.kaoyan_state for all to anon using (true) with check (true);
   ```

   也可以用环境变量 `SUPABASE_URL` / `SUPABASE_KEY`（或 `SUPABASE_ANON_KEY`）/ `SUPABASE_TABLE` 覆盖默认值。
5. **自定义域名**：`mayang06.rangzijigenghao.online` 在 Vercel 项目 `kaoyan-408` 的 Domains 里添加，DNS 需要 `CNAME mayang06 → 360c1971c1a36de2.vercel-dns-017.com.` 和 TXT `_vercel → vc-domain-verify=mayang06.rangzijigenghao.online,8ca63c1f088685029b2a`。

> 本地调试时如果不想动云端数据：PowerShell 里 `$env:KAOYAN_STORAGE='local'; npm start`。

## 五、后端接口（/api）

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| POST | `/api/login` | 登录 `{account, password}`，成功返回 `{ok, token, account, name}`；除本接口外，其余 `/api` 接口都要在请求头带 `Authorization: Bearer <token>` |
| GET | `/api/meta` | 科目、408 章节、错题提示词 |
| GET | `/api/overview` | 总览聚合数据（倒计时、打卡、时长、掌握度、最近模考） |
| GET / POST | `/api/tasks` | 查询某天任务 / 新增任务 `{title, subject, date, planMinutes}` |
| PATCH / DELETE | `/api/tasks/:id` | 勾选完成、修改 / 删除任务 |
| GET / POST | `/api/sessions` | 学习记录查询 / 新增 `{subject, minutes, date, note}` |
| DELETE | `/api/sessions/:id` | 删除学习记录 |
| GET | `/api/knowledge` | 408 知识点清单 |
| PATCH | `/api/knowledge/:id` | 更新章节状态 `{status: 0~3}` |
| GET / POST | `/api/mistakes` | 错题查询 / 新增 `{subject, chapter, title, reason}` |
| PATCH / DELETE | `/api/mistakes/:id` | 标记已掌握 / 删除 |
| GET / POST | `/api/scores` | 模考查询 / 新增 `{date, name, politics, english, math, cs}` |
| DELETE | `/api/scores/:id` | 删除模考记录 |
| GET / PUT | `/api/settings` | 读取 / 保存设置 |
| GET | `/api/export` | 下载全部数据 JSON |

未带有效令牌访问受保护接口返回 401 `{ "error": "未登录或登录已过期，请重新登录" }`；其余接口出错时返回 `{ "error": "原因" }` 和 400 / 404 状态码。

## 六、数据与备份

- 数据文件：`data/db.json`，**删除该文件并重启服务即可恢复初始状态**（26 章知识点会重新生成）。
- 备份 / 换电脑：「设置 → 导出全部数据（JSON）」。
- 想在另一台电脑还原：把导出的文件改名为 `db.json` 放进 `data/` 目录后重启。

## 七、常见问题

- **打不开 / 提示「无法连接后端服务」**：说明服务没在运行（后台进程不会常驻）。双击 `启动网站.bat` 或重新执行 `npm start`，保持那个窗口开着；访问的是 `http://localhost:3000` 而不是直接双击 `index.html`（前端用 ES Module + 相对路径 `/api`，必须通过服务访问）。
- **提示端口被占用**：说明服务已经开着一个了，直接用浏览器打开 <http://localhost:3000> 即可，或先关掉旧的窗口。
- **改了页面没变化**：按 `Ctrl + F5` 强制刷新。
- **线上版提示「连接云数据库（Supabase）失败」**：说明 Supabase 的 `kaoyan_state` 表还没建，或网络访问不了 supabase.co，按第四节第 4 步在 SQL Editor 执行建表语句。
- **线上版怎么更新**：把新代码推到 GitHub 的 `main` 分支即可，GitHub Actions 会自动重新部署（约 1 分钟）。
- **考试日期**：默认按 2028 级考研（2027-12-18 周六）预估，正式通知出来后到「设置」里改。
/**
 * 学习计划页：按天管理任务 + 专注计时器 + 手动记录学习时长
 */

import { api } from '../api.js';
import { h, clear, fmtMinutes, cnDate, todayStr, addDays, subjectOf, toast } from '../ui.js';

const PRESETS = [25, 45, 60];

export async function renderPlan(root, ctx) {
  const meta = ctx.meta;
  let date = todayStr();

  clear(root);

  /* ==================== 顶部日期切换 ==================== */
  const dateLabel = h('div', { class: 'date-label' });
  const head = h(
    'div',
    { class: 'page-toolbar' },
    dateLabel,
    h(
      'div',
      { class: 'toolbar-actions' },
      h('button', { class: 'btn btn-ghost btn-sm', type: 'button', onclick: () => shift(-1) }, '◀ 前一天'),
      h('button', { class: 'btn btn-ghost btn-sm', type: 'button', onclick: () => { date = todayStr(); refreshAll(); } }, '今天'),
      h('button', { class: 'btn btn-ghost btn-sm', type: 'button', onclick: () => shift(1) }, '后一天 ▶')
    )
  );

  function shift(n) {
    date = addDays(date, n);
    refreshAll();
  }

  /* ==================== 左侧：当天任务 ==================== */
  const taskSummary = h('span', { class: 'card-desc' });
  const taskListEl = h('div');

  const taskTitle = h('input', { class: 'input', placeholder: '添加任务，如：408 真题 2020 选择题 1-20', maxlength: 120 });
  const taskSubject = h('select', { class: 'select', value: 'cs' }, meta.subjects.map((sb) => h('option', { value: sb.key }, sb.name)));
  const taskMinutes = h('input', { class: 'input input-num', type: 'number', min: 0, max: 600, step: 5, placeholder: '预计分钟' });

  const taskForm = h(
    'form',
    {
      class: 'add-form',
      onsubmit: async (e) => {
        e.preventDefault();
        const title = taskTitle.value.trim();
        if (!title) {
          toast('先写点什么，比如「408 真题 2020 选择题」', 'error');
          return;
        }
        try {
          await api.addTask({ title, subject: taskSubject.value, date, planMinutes: Number(taskMinutes.value) || 0 });
          taskTitle.value = '';
          taskMinutes.value = '';
          await refreshTasks();
          toast('已添加任务', 'success');
        } catch (err) {
          toast(err.message, 'error');
        }
      },
    },
    taskTitle,
    taskSubject,
    taskMinutes,
    h('button', { class: 'btn btn-primary', type: 'submit' }, '添加')
  );

  const taskCard = h(
    'section',
    { class: 'card' },
    h('div', { class: 'card-head' }, h('div', {}, h('div', { class: 'card-title' }, '当日任务'), taskSummary)),
    taskForm,
    taskListEl
  );

  function taskRow(t) {
    const sb = subjectOf(meta, t.subject);
    return h(
      'li',
      { class: 'task-item' + (t.done ? ' done' : '') },
      h(
        'button',
        {
          class: 'task-check',
          type: 'button',
          title: t.done ? '取消完成' : '标记完成',
          onclick: async () => {
            try {
              await api.updateTask(t.id, { done: !t.done });
              await refreshTasks();
            } catch (err) {
              toast(err.message, 'error');
            }
          },
        },
        t.done ? '✓' : ''
      ),
      h(
        'div',
        { class: 'task-body' },
        h('div', { class: 'task-title' }, t.title),
        h(
          'div',
          { class: 'task-meta' },
          h('span', { class: 'pill', style: { color: sb.color, background: sb.color + '1a' } }, sb.name),
          t.planMinutes ? h('span', {}, '计划 ' + fmtMinutes(t.planMinutes)) : null
        )
      ),
      h(
        'button',
        {
          class: 'task-del',
          type: 'button',
          title: '删除任务',
          onclick: async () => {
            try {
              await api.deleteTask(t.id);
              await refreshTasks();
              toast('已删除任务');
            } catch (err) {
              toast(err.message, 'error');
            }
          },
        },
        '×'
      )
    );
  }

  async function refreshTasks() {
    const tasks = await api.tasks(date);
    clear(taskListEl);
    const doneCount = tasks.filter((t) => t.done).length;
    const planMin = tasks.reduce((a, t) => a + (t.planMinutes || 0), 0);
    taskSummary.textContent = `已完成 ${doneCount}/${tasks.length}` + (planMin ? ` · 计划 ${fmtMinutes(planMin)}` : '');
    if (!tasks.length) {
      taskListEl.append(h('div', { class: 'empty' }, '这一天还没有任务，在上面添加一条吧'));
      return;
    }
    taskListEl.append(h('ul', { class: 'task-list' }, tasks.map(taskRow)));
  }

  /* ==================== 右侧上：专注计时器 ==================== */
  const timerState = { total: PRESETS[0] * 60, remain: PRESETS[0] * 60, running: false, id: null };

  const timerSubject = h('select', { class: 'select', value: 'cs' }, meta.subjects.map((sb) => h('option', { value: sb.key }, sb.name)));
  const presetBtns = PRESETS.map((m) =>
    h('button', { class: 'preset-btn' + (m === PRESETS[0] ? ' active' : ''), type: 'button', onclick: () => setPreset(m) }, `${m} 分钟`)
  );
  const timerTime = h('div', { class: 'timer-time' }, '25:00');
  const timerPhase = h('div', { class: 'timer-phase' }, '选好科目和时长，点击开始');
  const timerBarFill = h('div', { class: 'timer-bar-fill' });
  const startBtn = h('button', { class: 'btn btn-primary', type: 'button', onclick: start }, '▶ 开始专注');
  const pauseBtn = h('button', { class: 'btn btn-ghost', type: 'button', onclick: pause }, '⏸ 暂停');
  const finishBtn = h('button', { class: 'btn btn-ghost', type: 'button', onclick: finish }, '■ 结束并记录');

  const timerCard = h(
    'section',
    { class: 'card timer-card' },
    h(
      'div',
      { class: 'timer-head' },
      h('div', {}, h('div', { class: 'card-title' }, '专注计时器'), h('div', { class: 'card-desc' }, '到点自动记入学习记录')),
      timerSubject
    ),
    h('div', { class: 'preset-row' }, presetBtns),
    timerTime,
    timerPhase,
    h('div', { class: 'timer-bar' }, timerBarFill),
    h('div', { class: 'timer-actions' }, startBtn, pauseBtn, finishBtn)
  );

  function fmtClock(sec) {
    const m = Math.floor(sec / 60);
    const s2 = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s2).padStart(2, '0')}`;
  }

  function updateTimerUI() {
    timerTime.textContent = fmtClock(Math.max(0, timerState.remain));
    const pct = timerState.total ? (1 - timerState.remain / timerState.total) * 100 : 0;
    timerBarFill.style.width = Math.min(100, Math.max(0, pct)) + '%';
    startBtn.disabled = timerState.running;
    pauseBtn.disabled = !timerState.running;
    finishBtn.disabled = timerState.remain === timerState.total && !timerState.running;
  }

  function clearTick() {
    if (timerState.id) {
      clearInterval(timerState.id);
      timerState.id = null;
    }
  }

  function setPreset(m) {
    clearTick();
    timerState.running = false;
    timerState.total = m * 60;
    timerState.remain = m * 60;
    presetBtns.forEach((b, i) => b.classList.toggle('active', PRESETS[i] === m));
    timerPhase.textContent = '选好科目和时长，点击开始';
    updateTimerUI();
  }

  function start() {
    if (timerState.running) return;
    if (timerState.remain <= 0) timerState.remain = timerState.total;
    timerState.running = true;
    timerPhase.textContent = '专注中… 加油！';
    timerState.id = setInterval(tick, 1000);
    updateTimerUI();
  }

  function pause() {
    if (!timerState.running) return;
    clearTick();
    timerState.running = false;
    timerPhase.textContent = '已暂停，点击「开始专注」继续';
    updateTimerUI();
  }

  function tick() {
    timerState.remain -= 1;
    if (timerState.remain <= 0) {
      timerState.remain = 0;
      clearTick();
      timerState.running = false;
      updateTimerUI();
      const minutes = Math.round(timerState.total / 60);
      timerPhase.textContent = '专注完成 🎉';
      recordFocus(minutes, '专注计时完成');
      return;
    }
    updateTimerUI();
  }

  function finish() {
    const elapsed = timerState.total - timerState.remain;
    clearTick();
    timerState.running = false;
    if (elapsed < 60) {
      timerState.remain = timerState.total;
      timerPhase.textContent = '不足 1 分钟，未记录';
      updateTimerUI();
      return;
    }
    const minutes = Math.max(1, Math.round(elapsed / 60));
    recordFocus(minutes, '专注计时');
  }

  async function recordFocus(minutes, note) {
    const sb = subjectOf(meta, timerSubject.value);
    try {
      await api.addSession({ subject: timerSubject.value, minutes, date: todayStr(), note });
      toast(`已记录 ${fmtMinutes(minutes)} ${sb.name}`, 'success');
      clearTick();
      timerState.running = false;
      timerState.remain = timerState.total;
      timerPhase.textContent = '已记入今天的学习记录';
      updateTimerUI();
      if (date === todayStr()) await refreshSessions();
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  /* ==================== 右侧下：学习记录 ==================== */
  const sessionSummary = h('span', { class: 'card-desc' });
  const sessionListEl = h('div');

  const sSubject = h('select', { class: 'select', value: 'cs' }, meta.subjects.map((sb) => h('option', { value: sb.key }, sb.name)));
  const sMinutes = h('input', { class: 'input input-num', type: 'number', min: 1, max: 720, placeholder: '分钟' });
  const sNote = h('input', { class: 'input', placeholder: '备注（可选），如：树与二叉树 选择题', maxlength: 80 });

  const sessionForm = h(
    'form',
    {
      class: 'add-form',
      onsubmit: async (e) => {
        e.preventDefault();
        const minutes = Number(sMinutes.value);
        if (!minutes || minutes < 1) {
          toast('请填写学习分钟数（1~720）', 'error');
          return;
        }
        try {
          await api.addSession({ subject: sSubject.value, minutes, date, note: sNote.value.trim() });
          sMinutes.value = '';
          sNote.value = '';
          await refreshSessions();
          toast('已记录学习时长', 'success');
        } catch (err) {
          toast(err.message, 'error');
        }
      },
    },
    sSubject,
    sMinutes,
    sNote,
    h('button', { class: 'btn btn-primary', type: 'submit' }, '记录')
  );

  const sessionCard = h(
    'section',
    { class: 'card' },
    h('div', { class: 'card-head' }, h('div', {}, h('div', { class: 'card-title' }, '学习记录'), sessionSummary)),
    sessionForm,
    sessionListEl
  );

  async function refreshSessions() {
    const list = await api.sessions(date);
    clear(sessionListEl);
    const total = list.reduce((a, x) => a + x.minutes, 0);
    sessionSummary.textContent = `共 ${list.length} 条 · ${fmtMinutes(total)}`;
    if (!list.length) {
      sessionListEl.append(h('div', { class: 'empty' }, '这一天还没有学习记录'));
      return;
    }
    sessionListEl.append(
      h(
        'ul',
        { class: 'task-list' },
        list.map((x) => {
          const sb = subjectOf(meta, x.subject);
          return h(
            'li',
            { class: 'session-item' },
            h('span', { class: 'pill', style: { color: sb.color, background: sb.color + '1a' } }, sb.name),
            h('strong', { class: 'session-min' }, fmtMinutes(x.minutes)),
            h('span', { class: 'session-note' }, x.note || '—'),
            h(
              'button',
              {
                class: 'task-del',
                type: 'button',
                title: '删除记录',
                onclick: async () => {
                  try {
                    await api.deleteSession(x.id);
                    await refreshSessions();
                  } catch (err) {
                    toast(err.message, 'error');
                  }
                },
              },
              '×'
            )
          );
        })
      )
    );
  }

  /* ==================== 汇总刷新 ==================== */
  async function refreshAll() {
    dateLabel.textContent = cnDate(date);
    try {
      await Promise.all([refreshTasks(), refreshSessions()]);
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  root.append(head, h('div', { class: 'grid cols-2' }, taskCard, h('div', { class: 'grid' }, timerCard, sessionCard)));
  updateTimerUI();
  await refreshAll();

  // 离开页面时停掉计时器
  return () => clearTick();
}
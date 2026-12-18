/**
 * 总览页：倒计时、今日目标环、关键指标、今日任务、本周各科时长、408 掌握度、模考趋势
 */

import { api } from '../api.js';
import { h, clear, fmtMinutes, cnDate, subjectOf, toast } from '../ui.js';
import { ring, lineChart } from '../charts.js';

export async function renderDashboard(root, ctx) {
  const ov = await api.overview();
  const meta = ctx.meta;
  const s = ov.settings;
  clear(root);

  /* ---------- Hero 倒计时 ---------- */
  const goal = Math.max(1, s.dailyGoalMinutes || 1);
  const todayPct = Math.round((ov.todayMinutes / goal) * 100);

  const hero = h(
    'section',
    { class: 'card hero' },
    h(
      'div',
      { class: 'hero-main' },
      h('div', { class: 'hero-eyebrow' }, '🎯 目标 · ' + (s.target || '计算机专硕 · 408')),
      ov.daysLeft >= 0
        ? h('div', { class: 'hero-count' }, '距考研初试还有 ', h('strong', { class: 'hero-num' }, String(ov.daysLeft)), ' 天')
        : h('div', { class: 'hero-count' }, '初试已结束 ', h('strong', { class: 'hero-num' }, String(-ov.daysLeft)), ' 天'),
      h(
        'div',
        { class: 'hero-meta' },
        h('span', {}, '初试日期：' + s.examDate),
        h('span', {}, cnDate(ov.today)),
        h('span', {}, '科目：政治 101 · 英语二 204 · 数学二 302 · 408')
      )
    ),
    h(
      'div',
      { class: 'hero-side' },
      ring(Math.min(todayPct, 100), { size: 132, color: '#ffffff', center: Math.round(todayPct) + '%', sub: '今日目标' }),
      h('div', { class: 'hero-goal' }, `今日已学 ${fmtMinutes(ov.todayMinutes)} / 目标 ${fmtMinutes(s.dailyGoalMinutes)}`)
    )
  );

  /* ---------- 4 个关键指标 ---------- */
  const statCard = (label, value, sub) =>
    h('div', { class: 'card stat' }, h('div', { class: 'stat-label' }, label), h('div', { class: 'stat-value' }, value), h('div', { class: 'stat-sub' }, sub));

  const planTotal = ov.todayTasks.reduce((a, t) => a + (t.planMinutes || 0), 0);
  const stats = h(
    'section',
    { class: 'grid cols-4' },
    statCard('🔥 连续打卡', ov.streak + ' 天', ov.streak > 0 ? '保持住，别断签' : '今天学起来就开始了'),
    statCard('⏱ 本周专注', fmtMinutes(ov.weekMinutes), `累计 ${fmtMinutes(ov.totalMinutes)}`),
    statCard('✅ 今日任务', `${ov.todayDone} / ${ov.todayTasks.length}`, planTotal ? `计划 ${fmtMinutes(planTotal)}` : '还没安排计划'),
    statCard('❖ 408 掌握度', ov.csPct + '%', '按四门课分值加权')
  );

  /* ---------- 今日任务 ---------- */
  const toggleTask = async (t) => {
    try {
      await api.updateTask(t.id, { done: !t.done });
      await renderDashboard(root, ctx);
    } catch (e) {
      toast(e.message, 'error');
    }
  };

  const taskCard = h(
    'section',
    { class: 'card' },
    h(
      'div',
      { class: 'card-head' },
      h('div', {}, h('div', { class: 'card-title' }, '今日任务'), h('div', { class: 'card-desc' }, '点击左侧方框完成打卡')),
      h('a', { class: 'card-link', href: '#/plan' }, '去规划 →')
    ),
    ov.todayTasks.length
      ? h(
          'ul',
          { class: 'task-list' },
          ov.todayTasks.map((t) => {
            const sb = subjectOf(meta, t.subject);
            return h(
              'li',
              { class: 'task-item' + (t.done ? ' done' : '') },
              h('button', { class: 'task-check', type: 'button', title: t.done ? '取消完成' : '标记完成', onclick: () => toggleTask(t) }, t.done ? '✓' : ''),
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
              )
            );
          })
        )
      : h('div', { class: 'empty' }, '今天还没有任务，去「学习计划」添加一条吧')
  );

  /* ---------- 本周各科时长 ---------- */
  const weekMax = Math.max(1, ...Object.values(ov.weekBySubject));
  const weekCard = h(
    'section',
    { class: 'card' },
    h(
      'div',
      { class: 'card-head' },
      h('div', {}, h('div', { class: 'card-title' }, '本周各科时长'), h('div', { class: 'card-desc' }, `自 ${ov.weekStart} 起 · 合计 ${fmtMinutes(ov.weekMinutes)}`)),
      h('a', { class: 'card-link', href: '#/plan' }, '去打卡 →')
    ),
    h(
      'div',
      { class: 'bars' },
      meta.subjects.map((sb) => {
        const v = ov.weekBySubject[sb.key] || 0;
        return h(
          'div',
          { class: 'progress-row' },
          h('span', { class: 'progress-name' }, sb.name),
          h('div', { class: 'bar' }, h('div', { class: 'bar-fill', style: { width: Math.round((v / weekMax) * 100) + '%', background: sb.color } })),
          h('span', { class: 'progress-val' }, fmtMinutes(v))
        );
      })
    )
  );

  /* ---------- 408 知识点掌握 ---------- */
  const csCard = h(
    'section',
    { class: 'card' },
    h(
      'div',
      { class: 'card-head' },
      h('div', {}, h('div', { class: 'card-title' }, '408 知识点掌握'), h('div', { class: 'card-desc' }, '数据结构 45 · 组成原理 45 · 操作系统 35 · 计算机网络 25')),
      h('a', { class: 'card-link', href: '#/cs' }, '去复习 →')
    ),
    h(
      'div',
      { class: 'bars' },
      ov.csParts.map((p) => {
        const mastered = p.counts[3];
        return h(
          'div',
          { class: 'progress-row' },
          h('span', { class: 'progress-name' }, p.name),
          h('div', { class: 'bar' }, h('div', { class: 'bar-fill', style: { width: p.pct + '%', background: '#10b981' } })),
          h('span', { class: 'progress-val' }, `${p.pct}% · 掌握${mastered}/${p.total}`)
        );
      })
    )
  );

  /* ---------- 模考趋势 ---------- */
  const scoreCard = h(
    'section',
    { class: 'card' },
    h(
      'div',
      { class: 'card-head' },
      h('div', {}, h('div', { class: 'card-title' }, '最近模考总分趋势'), h('div', { class: 'card-desc' }, '最多显示最近 8 次')),
      h('a', { class: 'card-link', href: '#/scores' }, '记一次 →')
    ),
    lineChart(ov.scores.map((x) => ({ label: x.date.slice(5), value: x.total })), { height: 190 })
  );

  root.append(
    hero,
    stats,
    h('div', { class: 'grid cols-2' }, taskCard, weekCard),
    h('div', { class: 'grid cols-2' }, csCard, scoreCard)
  );
}
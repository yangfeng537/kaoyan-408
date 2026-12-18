/**
 * 设置页：姓名、目标、考试日期、每日目标时长；科目表与数据导出
 */

import { api } from '../api.js';
import { h, clear, toast } from '../ui.js';

const GOAL_PRESETS = [180, 300, 360, 480, 540];

export async function renderSettings(root, ctx) {
  const meta = ctx.meta;
  const s = await api.settings();

  clear(root);

  const nameIn = h('input', { class: 'input', value: s.userName || '', placeholder: '怎么称呼你，如：马杨', maxlength: 30 });
  const targetIn = h('input', { class: 'input', value: s.target || '', placeholder: '如：XX 大学 · 计算机技术（专硕）', maxlength: 60 });
  const dateIn = h('input', { class: 'input', type: 'date', value: s.examDate });
  const goalIn = h('input', { class: 'input', type: 'number', min: 0, max: 1440, step: 30, value: s.dailyGoalMinutes });

  const formCard = h(
    'section',
    { class: 'card' },
    h('div', { class: 'card-head' }, h('div', {}, h('div', { class: 'card-title' }, '备考设置'), h('div', { class: 'card-desc' }, '修改后总览页的倒计时和今日目标会同步更新'))),
    h(
      'form',
      {
        class: 'score-form',
        onsubmit: async (e) => {
          e.preventDefault();
          if (!dateIn.value) {
            toast('请选择考试日期', 'error');
            return;
          }
          try {
            await api.saveSettings({
              userName: nameIn.value.trim(),
              target: targetIn.value.trim(),
              examDate: dateIn.value,
              dailyGoalMinutes: Number(goalIn.value) || 0,
            });
            toast('设置已保存', 'success');
            if (ctx && typeof ctx.refreshTopbar === 'function') ctx.refreshTopbar();
          } catch (err) {
            toast(err.message, 'error');
          }
        },
      },
      h(
        'div',
        { class: 'settings-grid' },
        h('div', { class: 'field' }, h('label', {}, '你的名字'), nameIn),
        h('div', { class: 'field' }, h('label', {}, '目标院校 / 专业'), targetIn),
        h('div', { class: 'field' }, h('label', {}, '初试日期'), dateIn),
        h(
          'div',
          { class: 'field' },
          h('label', {}, '每日目标学习时长（分钟）'),
          goalIn,
          h(
            'div',
            { class: 'quick-row' },
            GOAL_PRESETS.map((m) => h('button', { class: 'preset-btn', type: 'button', onclick: () => { goalIn.value = m; } }, m + ' 分钟'))
          )
        )
      ),
      h('div', { class: 'form-actions' }, h('button', { class: 'btn btn-primary', type: 'submit' }, '保存设置'))
    )
  );

  const subjRows = meta.subjects.map((sb) =>
    h(
      'tr',
      {},
      h('td', {}, h('span', { class: 'dot', style: { background: sb.color } }), sb.full),
      h('td', {}, sb.code),
      h('td', {}, sb.score + ' 分')
    )
  );

  const infoCard = h(
    'section',
    { class: 'card' },
    h('div', { class: 'card-head' }, h('div', {}, h('div', { class: 'card-title' }, '考试科目（专硕 · 408）'))),
    h('table', { class: 'subj-table' }, h('tbody', {}, subjRows)),
    h('div', { class: 'info-line', style: { marginTop: '12px' } }, '408 = 数据结构 45 + 计算机组成原理 45 + 操作系统 35 + 计算机网络 25；政治、英语二各 100 分，数学二、408 各 150 分，总分 500。')
  );

  const dataCard = h(
    'section',
    { class: 'card' },
    h('div', { class: 'card-head' }, h('div', {}, h('div', { class: 'card-title' }, '数据与备份'), h('div', { class: 'card-desc' }, '所有数据保存在项目目录的 data/db.json，删掉这个文件即可重置'))),
    h('div', { class: 'info-line' }, '换电脑或重装前，点击右侧按钮导出全部数据（JSON）留档。'),
    h('div', { class: 'quick-row' }, h('a', { class: 'btn btn-ghost', href: '/api/export' }, '⬇ 导出全部数据（JSON）'))
  );

  root.append(formCard, infoCard, dataCard);
}
/**
 * 模考成绩页：录入四科分数、总分预览、趋势折线、成绩表
 */

import { api } from '../api.js';
import { h, clear, toast, todayStr, cnDate, fmtMinutes } from '../ui.js';
import { lineChart } from '../charts.js';

const FIELDS = [
  { key: 'politics', label: '政治', max: 100 },
  { key: 'english', label: '英语二', max: 100 },
  { key: 'math', label: '数学二', max: 150 },
  { key: 'cs', label: '408', max: 150 },
];

export async function renderScores(root, ctx) {
  let list = await api.scores(); // 已按日期倒序

  clear(root);

  /* ==================== 录入表单 ==================== */
  const sDate = h('input', { class: 'input', type: 'date', value: todayStr() });
  const sName = h('input', { class: 'input', placeholder: '如：408 真题 2019 / 李林 6 套卷（一）', maxlength: 60 });
  const inputs = {};
  const totalEl = h('strong', {}, '0');

  function updateTotal() {
    const t = FIELDS.reduce((a, f) => a + (Number(inputs[f.key].value) || 0), 0);
    totalEl.textContent = String(t);
  }

  FIELDS.forEach((f) => {
    inputs[f.key] = h('input', { class: 'input', type: 'number', min: 0, max: f.max, placeholder: `0-${f.max}`, oninput: updateTotal });
  });

  const formCard = h(
    'section',
    { class: 'card' },
    h(
      'div',
      { class: 'card-head' },
      h('div', {}, h('div', { class: 'card-title' }, '记录一次模考'), h('div', { class: 'card-desc' }, '政治 100 · 英语二 100 · 数学二 150 · 408 150，总分 500'))
    ),
    h(
      'form',
      {
        class: 'score-form',
        onsubmit: async (e) => {
          e.preventDefault();
          const body = { date: sDate.value || todayStr(), name: sName.value.trim() || '模考' };
          FIELDS.forEach((f) => { body[f.key] = Number(inputs[f.key].value) || 0; });
          try {
            await api.addScore(body);
            list = await api.scores();
            sName.value = '';
            FIELDS.forEach((f) => { inputs[f.key].value = ''; });
            updateTotal();
            refresh();
            toast('已保存模考成绩', 'success');
          } catch (err) {
            toast(err.message, 'error');
          }
        },
      },
      h(
        'div',
        { class: 'score-grid' },
        h('div', { class: 'field' }, h('label', {}, '考试日期'), sDate),
        h('div', { class: 'field' }, h('label', {}, '考试名称'), sName),
        FIELDS.map((f) => h('div', { class: 'field' }, h('label', {}, f.label), inputs[f.key]))
      ),
      h(
        'div',
        { class: 'form-actions' },
        h('div', { class: 'total-preview' }, '预估总分', totalEl, ' / 500'),
        h('button', { class: 'btn btn-primary', type: 'submit' }, '保存成绩')
      )
    )
  );

  /* ==================== 统计 / 趋势 / 表格 ==================== */
  const statsEl = h('section', { class: 'grid cols-4' });
  const chartEl = h('div');
  const tableEl = h('div');
  const countDesc = h('div', { class: 'card-desc' }, '共 0 条');

  const statCard = (label, value, sub) =>
    h('div', { class: 'card stat' }, h('div', { class: 'stat-label' }, label), h('div', { class: 'stat-value' }, value), h('div', { class: 'stat-sub' }, sub));

  function refresh() {
    countDesc.textContent = '共 ' + list.length + ' 条';
    // 统计
    clear(statsEl);
    if (!list.length) {
      statsEl.append(statCard('最近一次总分', '—', '还没有模考记录'), statCard('最高总分', '—', '—'), statCard('平均总分', '—', '—'), statCard('模考次数', '0', '—'));
    } else {
      const latest = list[0];
      const totals = list.map((x) => x.total);
      const best = Math.max(...totals);
      const avg = Math.round(totals.reduce((a, b) => a + b, 0) / totals.length);
      statsEl.append(
        statCard('最近一次总分', String(latest.total), `${latest.date} · ${latest.name}`),
        statCard('最高总分', String(best), `满分 500`),
        statCard('平均总分', String(avg), `共 ${list.length} 次`),
        statCard('过国家线参考', latest.total >= 300 ? '高于 300' : '低于 300', '仅作粗略参考，以当年线为准')
      );
    }

    // 趋势图（按日期升序）
    clear(chartEl);
    const asc = list
      .slice()
      .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : (a.createdAt || 0) - (b.createdAt || 0)))
      .slice(-10);
    chartEl.append(lineChart(asc.map((x) => ({ label: x.date.slice(5), value: x.total })), { height: 220 }));

    // 表格
    clear(tableEl);
    if (!list.length) {
      tableEl.append(h('div', { class: 'empty' }, '还没有模考记录，在上面记一次吧'));
      return;
    }
    tableEl.append(
      h(
        'div',
        { class: 'table-wrap' },
        h(
          'table',
          { class: 'table' },
          h('thead', {}, h('tr', {}, ['日期', '名称', '政治', '英语二', '数学二', '408', '总分', ''].map((t) => h('th', {}, t)))),
          h(
            'tbody',
            {},
            list.map((x) =>
              h(
                'tr',
                {},
                h('td', { class: 'num' }, x.date),
                h('td', {}, x.name),
                h('td', { class: 'num' }, String(x.politics)),
                h('td', { class: 'num' }, String(x.english)),
                h('td', { class: 'num' }, String(x.math)),
                h('td', { class: 'num' }, String(x.cs)),
                h('td', { class: 'num total' }, String(x.total)),
                h(
                  'td',
                  {},
                  h(
                    'button',
                    {
                      class: 'btn btn-ghost btn-sm danger',
                      type: 'button',
                      onclick: async () => {
                        try {
                          await api.deleteScore(x.id);
                          list = list.filter((y) => y.id !== x.id);
                          refresh();
                          toast('已删除');
                        } catch (err) {
                          toast(err.message, 'error');
                        }
                      },
                    },
                    '删除'
                  )
                )
              )
            )
          )
        )
      )
    );
  }

  root.append(
    formCard,
    statsEl,
    h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('div', {}, h('div', { class: 'card-title' }, '总分趋势'), h('div', { class: 'card-desc' }, '按日期排序，最多显示最近 10 次'))), chartEl),
    h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('div', {}, h('div', { class: 'card-title' }, '历次成绩'), countDesc)), tableEl)
  );

  refresh();
}
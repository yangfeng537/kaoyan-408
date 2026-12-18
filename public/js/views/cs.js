/**
 * 408 知识点页：四门课 26 章，按「未开始 → 了解 → 熟悉 → 掌握」循环切换
 */

import { api } from '../api.js';
import { h, clear, toast } from '../ui.js';

const STATUS = [
  { label: '未开始', cls: 'st0' },
  { label: '了解', cls: 'st1' },
  { label: '熟悉', cls: 'st2' },
  { label: '掌握', cls: 'st3' },
];

function summarize(meta, list) {
  const parts = meta.csParts.map((p) => {
    const items = list.filter((k) => k.part === p.key);
    const counts = [0, 0, 0, 0];
    items.forEach((k) => { counts[Math.min(3, Math.max(0, k.status || 0))] += 1; });
    const pct = items.length
      ? Math.round((items.reduce((a, k) => a + (k.status || 0), 0) / (items.length * 3)) * 100)
      : 0;
    return { ...p, items, counts, pct };
  });
  const csPct = Math.round(parts.reduce((a, p) => a + p.pct * p.score, 0) / 150);
  return { parts, csPct };
}

export async function renderCS(root, ctx) {
  const meta = ctx.meta;
  let list = await api.knowledge();
  draw();

  function draw() {
    clear(root);
    const { parts, csPct } = summarize(meta, list);

    const summary = h(
      'section',
      { class: 'grid cols-4' },
      parts.map((p) =>
        h(
          'div',
          { class: 'card stat' },
          h('div', { class: 'stat-label' }, `${p.name} · ${p.score} 分`),
          h('div', { class: 'stat-value' }, p.pct + '%'),
          h('div', { class: 'bar' }, h('div', { class: 'bar-fill', style: { width: p.pct + '%', background: '#10b981' } })),
          h('div', { class: 'stat-sub' }, `已掌握 ${p.counts[3]}/${p.items.length} 章`)
        )
      )
    );

    const guide = h(
      'div',
      { class: 'guide-line' },
      '408 总计掌握度 ',
      h('strong', {}, csPct + '%'),
      ' · 点击章节右侧状态按钮循环切换：未开始 → 了解 → 熟悉 → 掌握（按四门课分值加权计算）'
    );

    const partCards = h(
      'section',
      { class: 'cs-parts' },
      parts.map((p) =>
        h(
          'div',
          { class: 'card cs-part' },
          h(
            'div',
            { class: 'cs-part-head' },
            h('div', {}, h('span', { class: 'cs-part-name' }, p.name), h('span', { class: 'cs-part-score' }, p.score + ' 分')),
            h(
              'div',
              { class: 'cs-part-progress' },
              h('div', { class: 'bar' }, h('div', { class: 'bar-fill', style: { width: p.pct + '%', background: '#10b981' } })),
              h('span', {}, p.pct + '%')
            )
          ),
          h(
            'ul',
            { class: 'chapter-list' },
            p.items.map((k, i) => {
              const st = STATUS[Math.min(3, Math.max(0, k.status || 0))];
              return h(
                'li',
                { class: 'chapter-item' },
                h('span', { class: 'chapter-idx' }, String(i + 1).padStart(2, '0')),
                h('span', { class: 'chapter-name' }, k.chapter),
                h('button', { class: 'status-btn ' + st.cls, type: 'button', title: '点击切换掌握状态', onclick: () => setStatus(k) }, st.label)
              );
            })
          )
        )
      )
    );

    root.append(summary, guide, partCards);
  }

  async function setStatus(k) {
    const next = ((k.status || 0) + 1) % 4;
    try {
      await api.updateKnowledge(k.id, next);
      k.status = next;
      draw();
    } catch (e) {
      toast(e.message, 'error');
    }
  }
}
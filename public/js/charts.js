/**
 * 纯 SVG 图表（不依赖任何图表库）：进度圆环、折线图
 */

import { h } from './ui.js';

const NS = 'http://www.w3.org/2000/svg';

function s(tag, attrs = {}, ...kids) {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v != null) el.setAttribute(k, v);
  }
  for (const c of kids) {
    if (c != null) el.append(c);
  }
  return el;
}

/** 进度圆环：ring(68, { size: 132, color: '#4f46e5', center: '68%', sub: '今日目标' }) */
export function ring(pct, { size = 132, stroke = 11, color = '#4f46e5', center = null, sub = '' } = {}) {
  const p = Math.max(0, Math.min(100, Number(pct) || 0));
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const svg = s(
    'svg',
    { width: size, height: size, viewBox: `0 0 ${size} ${size}` },
    s('circle', { cx: size / 2, cy: size / 2, r, fill: 'none', stroke: 'var(--ring-track)', 'stroke-width': stroke }),
    p > 0
      ? s('circle', {
          cx: size / 2, cy: size / 2, r, fill: 'none', stroke: color, 'stroke-width': stroke,
          'stroke-linecap': 'round',
          'stroke-dasharray': `${((c * p) / 100).toFixed(1)} ${c.toFixed(1)}`,
          transform: `rotate(-90 ${size / 2} ${size / 2})`,
        })
      : null
  );
  return h(
    'div',
    { class: 'ring', style: { width: size + 'px', height: size + 'px' } },
    svg,
    h('div', { class: 'ring-center' }, h('strong', {}, center != null ? center : Math.round(p) + '%'), sub ? h('span', {}, sub) : null)
  );
}

/** 折线图：points = [{ label: '12-18', value: 320 }, ...] */
export function lineChart(points, { height = 210, color = '#4f46e5', unit = '' } = {}) {
  if (!points || !points.length) return h('div', { class: 'empty' }, '暂无数据');
  const W = 640;
  const H = height;
  const padL = 46;
  const padR = 18;
  const padT = 24;
  const padB = 32;

  const vals = points.map((p) => p.value);
  let max = Math.max(...vals);
  let min = Math.min(...vals);
  if (max === min) {
    max += 10;
    min = Math.max(0, min - 10);
  } else {
    const span = max - min;
    max = Math.ceil(max + span * 0.15);
    min = Math.floor(Math.max(0, min - span * 0.3));
  }
  if (max === min) max = min + 1;

  const px = (i) => (points.length === 1 ? (padL + W - padR) / 2 : padL + (i * (W - padL - padR)) / (points.length - 1));
  const py = (v) => padT + ((max - v) * (H - padT - padB)) / (max - min);

  const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart-svg', role: 'img' });

  // 横向网格线 + Y 轴刻度
  const steps = 4;
  for (let i = 0; i <= steps; i += 1) {
    const v = min + ((max - min) * i) / steps;
    const y = py(v);
    svg.append(
      s('line', {
        x1: padL, x2: W - padR, y1: y, y2: y,
        stroke: 'var(--border)', 'stroke-width': 1,
        'stroke-dasharray': i === 0 ? null : '3 4',
      }),
      s('text', { x: padL - 8, y: y + 4, 'text-anchor': 'end', class: 'chart-axis' }, String(Math.round(v)))
    );
  }

  // 折线与面积
  const pts = points.map((p, i) => [px(i), py(p.value)]);
  const line = pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  if (pts.length > 1) {
    svg.append(s('polygon', { points: `${pts[0][0].toFixed(1)},${H - padB} ${line} ${pts[pts.length - 1][0].toFixed(1)},${H - padB}`, fill: color, opacity: 0.09 }));
    svg.append(s('polyline', { points: line, fill: 'none', stroke: color, 'stroke-width': 2.5, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }));
  }

  // 数据点与标签
  pts.forEach(([x, y], i) => {
    svg.append(
      s('circle', { cx: x.toFixed(1), cy: y.toFixed(1), r: 4.5, fill: color, stroke: 'var(--panel)', 'stroke-width': 2 }),
      s('text', { x: x.toFixed(1), y: (y - 11).toFixed(1), 'text-anchor': 'middle', class: 'chart-value' }, points[i].value + unit),
      s('text', { x: x.toFixed(1), y: H - 8, 'text-anchor': 'middle', class: 'chart-axis' }, points[i].label)
    );
  });

  return h('div', { class: 'chart-wrap' }, svg);
}
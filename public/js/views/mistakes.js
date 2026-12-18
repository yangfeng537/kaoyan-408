/**
 * 错题本：记录题目/考点 + 错因，支持按科目筛选、标记已掌握、删除
 */

import { api } from '../api.js';
import { h, clear, cnDate, toast, subjectOf } from '../ui.js';

const REASONS = ['概念不清', '公式/结论记错', '计算失误', '审题偏差', '思路错误', '遗忘', '其他'];

export async function renderMistakes(root, ctx) {
  const meta = ctx.meta;
  let all = await api.mistakes();
  let filter = 'all';

  clear(root);

  /* ==================== 新增错题表单 ==================== */
  const mSubject = h(
    'select',
    { class: 'select', value: 'cs', onchange: () => mChapter.setAttribute('list', 'hint-' + mSubject.value) },
    meta.subjects.map((sb) => h('option', { value: sb.key }, sb.name))
  );
  const mChapter = h('input', { class: 'input', placeholder: '章节 / 考点，如：数据结构 · 树与二叉树', list: 'hint-cs', maxlength: 60 });
  const mReason = h('select', { class: 'select', value: '概念不清' }, REASONS.map((r) => h('option', { value: r }, r)));
  const mTitle = h('textarea', { class: 'textarea', rows: 3, placeholder: '记录题目或考点，例如：求二叉树中序遍历的非递归写法…', maxlength: 500 });

  const datalists = meta.subjects.map((sb) => h('datalist', { id: 'hint-' + sb.key }, sb.hints.map((x) => h('option', { value: x }))));

  const formCard = h(
    'section',
    { class: 'card' },
    h(
      'div',
      { class: 'card-head' },
      h('div', {}, h('div', { class: 'card-title' }, '记一道错题'), h('div', { class: 'card-desc' }, '只记「错在哪」，复习时回来看'))
    ),
    h(
      'form',
      {
        class: 'mistake-form',
        onsubmit: async (e) => {
          e.preventDefault();
          if (!mTitle.value.trim()) {
            toast('请填写题目或考点内容', 'error');
            return;
          }
          try {
            await api.addMistake({
              subject: mSubject.value,
              chapter: mChapter.value.trim(),
              title: mTitle.value.trim(),
              reason: mReason.value,
            });
            mTitle.value = '';
            mChapter.value = '';
            all = await api.mistakes();
            drawFilter();
            drawList();
            toast('已加入错题本', 'success');
          } catch (err) {
            toast(err.message, 'error');
          }
        },
      },
      h(
        'div',
        { class: 'form-grid' },
        h('div', { class: 'field' }, h('label', {}, '科目'), mSubject),
        h('div', { class: 'field' }, h('label', {}, '章节 / 考点'), mChapter),
        h('div', { class: 'field' }, h('label', {}, '错因'), mReason)
      ),
      h('div', { class: 'field' }, h('label', {}, '题目 / 知识点'), mTitle),
      h('div', { class: 'form-actions' }, h('button', { class: 'btn btn-primary', type: 'submit' }, '保存错题'))
    ),
    datalists
  );

  /* ==================== 筛选 + 列表 ==================== */
  const filterBar = h('div', { class: 'filter-bar' });
  const listWrap = h('div');

  function drawFilter() {
    clear(filterBar);
    const countOf = (key) => (key === 'all' ? all.length : all.filter((m) => m.subject === key).length);
    const chip = (key, label) =>
      h(
        'button',
        {
          class: 'filter-chip' + (filter === key ? ' active' : ''),
          type: 'button',
          onclick: () => {
            filter = key;
            drawFilter();
            drawList();
          },
        },
        `${label} ${countOf(key)}`
      );
    filterBar.append(chip('all', '全部'), ...meta.subjects.map((sb) => chip(sb.key, sb.name)));
  }

  function drawList() {
    clear(listWrap);
    const items = (filter === 'all' ? all : all.filter((m) => m.subject === filter))
      .slice()
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0) || b.id - a.id);
    if (!items.length) {
      listWrap.append(h('div', { class: 'empty' }, '暂时没有错题，继续保持！'));
      return;
    }
    listWrap.append(
      h(
        'div',
        { class: 'mistake-list' },
        items.map((m) => {
          const sb = subjectOf(meta, m.subject);
          return h(
            'article',
            { class: 'mistake-item' + (m.mastered ? ' mastered' : '') },
            h(
              'div',
              { class: 'mistake-top' },
              h('span', { class: 'pill', style: { color: sb.color, background: sb.color + '1a' } }, sb.name),
              m.chapter ? h('span', { class: 'tag' }, m.chapter) : null,
              h('span', { class: 'tag' }, m.reason || '未标注'),
              h('span', { class: 'mistake-date' }, cnDate(m.date))
            ),
            h('div', { class: 'mistake-title' }, m.title),
            h(
              'div',
              { class: 'mistake-actions' },
              h(
                'button',
                {
                  class: 'btn btn-ghost btn-sm',
                  type: 'button',
                  onclick: async () => {
                    try {
                      const updated = await api.updateMistake(m.id, { mastered: !m.mastered });
                      Object.assign(m, updated);
                      drawFilter();
                      drawList();
                    } catch (err) {
                      toast(err.message, 'error');
                    }
                  },
                },
                m.mastered ? '↺ 恢复未掌握' : '✓ 标记已掌握'
              ),
              h(
                'button',
                {
                  class: 'btn btn-ghost btn-sm danger',
                  type: 'button',
                  onclick: async () => {
                    try {
                      await api.deleteMistake(m.id);
                      all = all.filter((x) => x.id !== m.id);
                      drawFilter();
                      drawList();
                      toast('已删除');
                    } catch (err) {
                      toast(err.message, 'error');
                    }
                  },
                },
                '删除'
              )
            )
          );
        })
      )
    );
  }

  root.append(
    formCard,
    h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('div', { class: 'card-title' }, '错题列表'), filterBar), listWrap)
  );

  drawFilter();
  drawList();
}
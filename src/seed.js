'use strict';

/**
 * 研途 408 · 考研备考助手
 * 固定种子数据：考试科目、408 四门课程章节（按统考大纲）
 */

const SUBJECTS = [
  {
    key: 'politics',
    name: '政治',
    full: '思想政治理论',
    code: '101',
    score: 100,
    color: '#ef4444',
    hints: ['马克思主义基本原理', '毛泽东思想和中国特色社会主义理论体系', '中国近现代史纲要', '思想道德与法治', '形势与政策', '选择题', '分析题'],
  },
  {
    key: 'english',
    name: '英语二',
    full: '英语（二）',
    code: '204',
    score: 100,
    color: '#3b82f6',
    hints: ['完形填空', '阅读理解', '新题型', '翻译', '小作文', '大作文'],
  },
  {
    key: 'math',
    name: '数学二',
    full: '数学（二）',
    code: '302',
    score: 150,
    color: '#8b5cf6',
    hints: ['函数、极限、连续', '一元函数微分学', '一元函数积分学', '多元函数微分学', '常微分方程', '线性代数'],
  },
  {
    key: 'cs',
    name: '408',
    full: '计算机学科专业基础',
    code: '408',
    score: 150,
    color: '#10b981',
    hints: [], // 由 CS_PARTS 自动填充
  },
];

// 408 统考四门课及分值分布（总分 150）
const CS_PARTS = [
  {
    key: 'ds',
    name: '数据结构',
    score: 45,
    chapters: ['绪论', '线性表', '栈、队列和数组', '串', '树与二叉树', '图', '查找', '排序'],
  },
  {
    key: 'co',
    name: '计算机组成原理',
    score: 45,
    chapters: ['计算机系统概述', '数据的表示和运算', '存储系统', '指令系统', '中央处理器', '总线', '输入/输出系统'],
  },
  {
    key: 'os',
    name: '操作系统',
    score: 35,
    chapters: ['操作系统概述', '进程与线程', '内存管理', '文件管理', '输入/输出管理'],
  },
  {
    key: 'cn',
    name: '计算机网络',
    score: 25,
    chapters: ['计算机网络体系结构', '物理层', '数据链路层', '网络层', '传输层', '应用层'],
  },
];

// 给 408 的错题章节提示补上「模块 · 章节」
CS_PARTS.forEach((part) => {
  part.chapters.forEach((chapter) => {
    SUBJECTS[3].hints.push(`${part.name} · ${chapter}`);
  });
});

/** 首次启动时生成 408 知识点清单（26 章，初始状态 0=未开始） */
function knowledgeSeed() {
  const list = [];
  CS_PARTS.forEach((part) => {
    part.chapters.forEach((chapter, i) => {
      list.push({
        id: `${part.key}-${i + 1}`,
        part: part.key,
        partName: part.name,
        chapter,
        partScore: part.score,
        status: 0,
        updatedAt: null,
      });
    });
  });
  return list;
}

const findSubject = (key) => SUBJECTS.find((s) => s.key === key) || null;

module.exports = { SUBJECTS, CS_PARTS, knowledgeSeed, findSubject };
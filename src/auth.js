'use strict';

/**
 * 登录鉴权（个人站轻量方案）
 *
 * - 账号在 ACCOUNTS 里维护，密码以 SHA-256 哈希存放，源码中不保留明文；
 * - 登录成功后签发一个确定性令牌（kt- 开头），后续 /api 请求带 Authorization: Bearer 令牌；
 * - 这是前端入口的基础校验，不是高强度账号安全方案。
 */

const crypto = require('crypto');

const ACCOUNTS = [
  {
    account: '19837614350',
    // sha256('411525My4350')
    passwordHash: '1d07ff28be7ba2cebbca6dc0c9c62820e4154d04477c54695f90403df7b2e980',
    name: '马杨',
  },
];

// 令牌签名用盐值
const TOKEN_SECRET = 'kaoyan-408-secret-2027';

function sha256(str) {
  return crypto.createHash('sha256').update(String(str), 'utf8').digest('hex');
}

function issueToken(account) {
  return 'kt-' + sha256(`${account}::${TOKEN_SECRET}`);
}

function isValidToken(token) {
  if (typeof token !== 'string' || !token.startsWith('kt-')) return false;
  return ACCOUNTS.some((a) => token === issueToken(a.account));
}

/** 校验账号密码，成功返回 { account, name, token }，失败返回 null */
function verify(account, password) {
  const acc = ACCOUNTS.find((x) => x.account === String(account || '').trim());
  if (!acc) return null;
  const hash = sha256(password || '');
  const a = Buffer.from(hash, 'hex');
  const b = Buffer.from(acc.passwordHash, 'hex');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  return { account: acc.account, name: acc.name, token: issueToken(acc.account) };
}

/** POST /api/login */
function loginHandler(req, res) {
  const { account, password } = req.body || {};
  const ok = verify(account, password);
  if (!ok) return res.status(401).json({ error: '账号或密码不正确' });
  res.json({ ok: true, ...ok });
}

/** 校验除 /api/login 外所有接口的令牌 */
function authMiddleware(req, res, next) {
  const header = req.headers['authorization'] || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!isValidToken(token)) {
    return res.status(401).json({ error: '未登录或登录已过期，请重新登录' });
  }
  next();
}

module.exports = { loginHandler, authMiddleware };

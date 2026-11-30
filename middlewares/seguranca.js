const crypto = require('crypto');
const cookies = () => ({ httpOnly: true, secure: process.env.COOKIE_SECURE !== 'false', sameSite: process.env.COOKIE_SECURE === 'false' ? 'lax' : 'none', partitioned: process.env.COOKIE_SECURE !== 'false' });
exports.cookies = cookies;
function invalido(obj) {
  return obj && typeof obj === 'object' && Object.keys(obj).some(k => k.startsWith('$') || k.includes('.') || ['__proto__','constructor','prototype'].includes(k) || invalido(obj[k]));
}
exports.antiNoSql = (req,res,next) => {
  if ([req.body, req.query, req.params].some(invalido)) return res.status(400).json({erro:'Dados inválidos.'});
  next();
};
exports.csrfProtection = (req,res,next) => {
  const c = req.cookies._csrfSeguro;
  const valido = typeof c === 'string' && /^[a-f0-9]{64}$/.test(c);
  if (!['GET','HEAD','OPTIONS'].includes(req.method)) {
    const h = req.get('CSRF-Token');
    if (!valido || typeof h !== 'string' || !/^[a-f0-9]{64}$/.test(h) || !crypto.timingSafeEqual(Buffer.from(h),Buffer.from(c))) return res.status(403).json({erro:'Token CSRF inválido. Recarregue a página.'});
  }
  req.csrfToken = valido ? c : crypto.randomBytes(32).toString('hex');
  if (!valido && req.path === '/token-seguranca') res.cookie('_csrfSeguro',req.csrfToken,cookies());
  next();
};

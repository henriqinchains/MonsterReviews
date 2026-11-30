const { verificar } = require('./tokens');
const Usuario = require('../models/Usuario');
exports.verificarSessao = async (req, res, next) => {
  let d;
  try { d = verificar(req.cookies.authToken, 'sessao'); }
  catch { return res.status(401).json({ erro: 'Faça login novamente.' }); }
  try {
    const u = await Usuario.findById(d.id).select('nome email cargo avatarUrl tokenVersion');
    if (!u || (u.tokenVersion || 0) !== d.versao) return res.status(401).json({ erro: 'Sessão inválida.' });
    req.usuario = { id: u._id, nome: u.nome, email: u.email, cargo: u.cargo, avatarUrl: u.avatarUrl };
    next();
  } catch (e) { next(e); }
};

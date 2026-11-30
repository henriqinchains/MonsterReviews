const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const crypto = require('crypto');
const tipos = { sessao: '7d', dispositivo: '180d', '2fa': '5m', recuperacao: '15m' };
function emitir(tipo, usuario, extra = {}) {
  return jwt.sign({ ...extra, tipo, id: String(usuario._id), versao: usuario.tokenVersion || 0 }, process.env.JWT_SECRET, { algorithm: 'HS256', issuer: 'monsterreviews', audience: tipo, expiresIn: tipos[tipo] });
}
function verificar(token, tipo) {
  const d = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'], issuer: 'monsterreviews', audience: tipo });
  if (d.tipo !== tipo || !mongoose.isObjectIdOrHexString(d.id) || !Number.isInteger(d.versao)) throw new Error('Token inválido');
  return d;
}
function pin() { return String(crypto.randomInt(100000, 1000000)); }
function hashPin(codigo, desafio) { return crypto.createHmac('sha256', process.env.JWT_SECRET).update(`${desafio}:${codigo}`).digest('hex'); }
module.exports = { emitir, verificar, pin, hashPin, desafio: () => crypto.randomUUID() };

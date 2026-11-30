const Avaliacao = require('../models/Avaliacao');

// Apenas nomes de sabores que possuem ao menos uma avaliação.
// Nenhuma informação de usuários é retornada.
module.exports = async function getSabores(req, res) {
  const valores = await Avaliacao.distinct('sabor');
  const sabores = valores.filter(sabor =>
    typeof sabor === 'string' && sabor.trim() && sabor.length <= 80 &&
    sabor.trim().toLowerCase() !== 'outro'
  ).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  res.set('Cache-Control', 'no-store');
  return res.json({ sabores });
};

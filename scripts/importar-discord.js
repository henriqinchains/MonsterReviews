#!/usr/bin/env node
const dns = require('node:dns');
const fs = require('node:fs');
const path = require('node:path');
dns.setServers(['8.8.8.8', '8.8.4.4']);

require('dotenv').config();
// O arquivo local separado mantém o webhook fora do .env principal e do Git.
require('dotenv').config({ path: path.resolve(process.cwd(), '.env.discord-import'), override: true });

const mongoose = require('mongoose');
const Avaliacao = require('../models/Avaliacao');
const Usuario = require('../models/Usuario');
const { validarWebhookUrl, idWebhook, montarPayloadAvaliacao, postarPayload } = require('../services/discord');

const ARQUIVO_PROGRESSO = path.resolve(process.cwd(), '.discord-import-progress.json');

function salvarProgresso(progresso) {
  const temporario = `${ARQUIVO_PROGRESSO}.tmp`;
  fs.writeFileSync(temporario, JSON.stringify(progresso, null, 2), { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(temporario, ARQUIVO_PROGRESSO);
}

function carregarProgresso() {
  if (!fs.existsSync(ARQUIVO_PROGRESSO)) return null;
  try {
    return JSON.parse(fs.readFileSync(ARQUIVO_PROGRESSO, 'utf8'));
  } catch {
    throw new Error('O arquivo de progresso está inválido. Não o apague sem conferir o histórico do Discord.');
  }
}

async function executar() {
  const aplicar = process.argv.includes('--apply');
  const databaseUrl = process.env.DATABASE_URL;
  const webhookUrl = process.env.DISCORD_WEBHOOK_URL;

  if (!databaseUrl) throw new Error('DATABASE_URL não encontrada. Confira o arquivo .env do backend.');
  if (aplicar && !validarWebhookUrl(webhookUrl)) throw new Error('DISCORD_WEBHOOK_URL ausente ou inválida no arquivo .env.discord-import.');

  await mongoose.connect(databaseUrl, { family: 4 });
  const total = await Avaliacao.countDocuments();
  console.log(`Avaliações encontradas no MongoDB: ${total}`);

  if (!aplicar) {
    console.log('SIMULAÇÃO concluída. Nenhuma mensagem foi enviada e nenhum dado do MongoDB foi alterado.');
    console.log('Se a quantidade estiver correta, execute novamente com --apply para iniciar o envio.');
    return;
  }

  const webhook = idWebhook(webhookUrl);
  let progresso = carregarProgresso();
  if (progresso && progresso.webhookId !== webhook) {
    throw new Error('O arquivo de progresso pertence a outro webhook. Não será reutilizado para evitar duplicações.');
  }
  if (progresso?.incertoReviewId) {
    throw new Error(`Envio de uma review ficou sem confirmação (${progresso.incertoReviewId}). Confira o canal do Discord antes de continuar; não apague o arquivo de progresso.`);
  }
  if (!progresso) {
    progresso = { versao: 1, webhookId: webhook, enviados: {}, iniciadoEm: new Date().toISOString(), atualizadoEm: null, concluidoEm: null };
    salvarProgresso(progresso);
  }

  const usuarios = await Usuario.find().select('nome avatarUrl').lean();
  const usuariosPorId = new Map(usuarios.map(u => [String(u._id), u]));
  let enviadosNestaExecucao = 0;
  let ignorados = 0;
  let posicao = 0;

  const cursor = Avaliacao.find().sort({ createdAt: 1, _id: 1 }).lean().cursor();
  for await (const avaliacao of cursor) {
    posicao++;
    const reviewId = String(avaliacao._id);
    if (progresso.enviados[reviewId]) {
      ignorados++;
      continue;
    }

    const autor = usuariosPorId.get(String(avaliacao.autorId)) || { nome: avaliacao.sujeito || 'Usuário MonsterReviews', avatarUrl: '' };
    const payload = montarPayloadAvaliacao(avaliacao, autor);
    const resultado = await postarPayload(payload, { webhookUrl, maxRetries: 5 });

    if (!resultado.ok) {
      if (resultado.incerto) {
        progresso.incertoReviewId = reviewId;
        progresso.atualizadoEm = new Date().toISOString();
        salvarProgresso(progresso);
      }
      throw new Error(`Envio interrompido na review ${reviewId}: ${resultado.motivo}. ${resultado.incerto ? 'Confira o Discord antes de retomar; o envio pode ter sido recebido.' : 'Corrija a causa e execute novamente para retomar.'}`);
    }

    progresso.enviados[reviewId] = { messageId: resultado.messageId, enviadaEm: new Date().toISOString() };
    progresso.atualizadoEm = new Date().toISOString();
    salvarProgresso(progresso);
    enviadosNestaExecucao++;
    console.log(`[${posicao}/${total}] Enviada: ${avaliacao.sabor} (${reviewId})`);

    // Envio sequencial e conservador para não sobrecarregar o webhook.
    await new Promise(resolve => setTimeout(resolve, 1200));
  }

  progresso.concluidoEm = new Date().toISOString();
  progresso.atualizadoEm = progresso.concluidoEm;
  salvarProgresso(progresso);
  console.log(`Importação concluída. Enviadas nesta execução: ${enviadosNestaExecucao}. Já estavam no progresso: ${ignorados}. Total no banco: ${total}.`);
}

if (require.main === module) {
  executar()
    .catch(erro => { console.error(`[Importação Discord] ${erro.message}`); process.exitCode = 1; })
    .finally(async () => { if (mongoose.connection.readyState) await mongoose.disconnect(); });
}

module.exports = { executar, carregarProgresso, salvarProgresso };

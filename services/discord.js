const SITE_URL = 'https://monstereviews.com.br/';
const COLOR_MONSTER = 0x39D353;

function textoSeguro(valor, limite) {
  return String(valor ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').slice(0, limite);
}

function urlHttps(valor) {
  if (typeof valor !== 'string' || !valor) return null;
  try {
    const url = new URL(valor);
    return url.protocol === 'https:' ? url.toString() : null;
  } catch {
    return null;
  }
}

function validarWebhookUrl(valor) {
  try {
    const url = new URL(valor);
    return url.protocol === 'https:' &&
      ['discord.com', 'discordapp.com'].includes(url.hostname) &&
      /^\/api\/webhooks\/\d+\/[A-Za-z0-9._-]+\/?$/.test(url.pathname);
  } catch {
    return false;
  }
}

function idWebhook(valor) {
  const match = String(valor).match(/\/api\/webhooks\/(\d+)\//);
  return match?.[1] || null;
}

function montarPayloadAvaliacao(avaliacao, autor = {}) {
  const nome = textoSeguro(autor.nome || avaliacao.sujeito || 'Usuário MonsterReviews', 256);
  const sabor = textoSeguro(avaliacao.sabor || 'Sabor não informado', 180);
  const comentario = textoSeguro(avaliacao.review || '', 4000).trim();
  const nota = Number(avaliacao.nota);
  const valor = Number(avaliacao.valor);
  const data = new Date(avaliacao.createdAt || Date.now());
  const timestamp = Number.isNaN(data.getTime()) ? new Date().toISOString() : data.toISOString();
  const foto = urlHttps(avaliacao.foto_url);
  const avatar = urlHttps(autor.avatarUrl);
  const id = textoSeguro(avaliacao._id || '', 80);

  const embed = {
    title: `Nova review: ${sabor}`.slice(0, 256),
    url: SITE_URL,
    color: COLOR_MONSTER,
    description: comentario || 'Uma nova latinha foi registrada no MonsterReviews!',
    fields: [
      { name: 'Nota', value: Number.isFinite(nota) ? `${nota.toLocaleString('pt-BR')}/10` : 'Não informada', inline: true },
      { name: 'Preço', value: Number.isFinite(valor) ? valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : 'Não informado', inline: true },
      { name: 'Valeu a pena?', value: avaliacao.valeu_a_pena === true ? 'Sim' : avaliacao.valeu_a_pena === false ? 'Não' : 'Não informado', inline: true }
    ],
    footer: { text: id ? `MonsterReviews • Review ${id}` : 'MonsterReviews' },
    timestamp
  };
  if (foto) embed.image = { url: foto };
  if (avatar) embed.author = { name: nome, icon_url: avatar };
  else embed.author = { name: nome };

  return {
    username: 'MonsterReviews',
    allowed_mentions: { parse: [] },
    embeds: [embed]
  };
}

function esperar(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function postarPayload(payload, opcoes = {}) {
  const webhookUrl = opcoes.webhookUrl ?? process.env.DISCORD_WEBHOOK_URL;
  const fetchImpl = opcoes.fetchImpl ?? globalThis.fetch;
  const maxRetries = Number.isInteger(opcoes.maxRetries) ? opcoes.maxRetries : 0;

  if (!webhookUrl) return { ok: false, motivo: 'nao_configurado', incerto: false };
  if (!validarWebhookUrl(webhookUrl)) return { ok: false, motivo: 'webhook_invalido', incerto: false };
  if (typeof fetchImpl !== 'function') return { ok: false, motivo: 'fetch_indisponivel', incerto: false };

  const url = new URL(webhookUrl);
  url.searchParams.set('wait', 'true');

  for (let tentativa = 0; tentativa <= maxRetries; tentativa++) {
    let resposta;
    try {
      resposta = await fetchImpl(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(10000)
      });
    } catch {
      // Uma falha de rede pode ocorrer depois que o Discord recebeu a mensagem.
      // Não repetir automaticamente evita duplicatas em caso de confirmação perdida.
      return { ok: false, motivo: 'falha_de_rede', incerto: true };
    }

    if (resposta.status === 429 && tentativa < maxRetries) {
      let dados = {};
      try { dados = await resposta.json(); } catch {}
      const esperaSegundos = Number(dados.retry_after);
      const esperaMs = Number.isFinite(esperaSegundos) ? Math.max(250, esperaSegundos * 1000 + 250) : 1500;
      await esperar(Math.min(esperaMs, 30000));
      continue;
    }

    if (!resposta.ok) {
      return { ok: false, motivo: `http_${resposta.status}`, incerto: resposta.status >= 500 };
    }

    let dados = {};
    try { dados = await resposta.json(); } catch {}
    return { ok: true, messageId: typeof dados.id === 'string' ? dados.id : null };
  }

  return { ok: false, motivo: 'limite_de_requisicoes', incerto: false };
}

async function notificarNovaAvaliacao(avaliacao, autor) {
  if (!process.env.DISCORD_WEBHOOK_URL) return;
  const payload = montarPayloadAvaliacao(avaliacao, autor);
  const resultado = await postarPayload(payload, { maxRetries: 2 });
  if (!resultado.ok) {
    // Nunca registrar a URL do webhook: ela contém o token de acesso ao canal.
    console.warn(`[Discord] Notificação não enviada (${resultado.motivo}).`);
  }
}

module.exports = {
  SITE_URL,
  validarWebhookUrl,
  idWebhook,
  montarPayloadAvaliacao,
  postarPayload,
  notificarNovaAvaliacao
};

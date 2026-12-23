const test = require('node:test');
const assert = require('node:assert/strict');
const {
  validarWebhookUrl,
  montarPayloadAvaliacao,
  postarPayload
} = require('../services/discord');

const webhook = 'https://discord.com/api/webhooks/123456789012345678/abcdefghijklmnopqrstuvwxyz_123456789';
const review = {
  _id: '507f1f77bcf86cd799439011',
  sabor: 'Mango Loco',
  nota: 9.5,
  valor: 8.9,
  valeu_a_pena: true,
  review: 'Muito boa! @everyone',
  foto_url: 'https://res.cloudinary.com/demo/image/upload/review.jpg',
  createdAt: '2026-11-30T12:00:00.000Z'
};

test('webhook: aceita somente URL HTTPS do endpoint oficial', () => {
  assert.equal(validarWebhookUrl(webhook), true);
  assert.equal(validarWebhookUrl('http://discord.com/api/webhooks/123/a'), false);
  assert.equal(validarWebhookUrl('https://example.com/api/webhooks/123/a'), false);
  assert.equal(validarWebhookUrl('https://discord.com/channels/123'), false);
});

test('payload: inclui os dados da review, foto, data e bloqueia menções', () => {
  const payload = montarPayloadAvaliacao(review, { nome: 'Guilherme', avatarUrl: 'https://cdn.example.com/avatar.png' });
  assert.equal(payload.username, 'MonsterReviews');
  assert.deepEqual(payload.allowed_mentions, { parse: [] });
  assert.equal(payload.embeds[0].title, 'Nova review: Mango Loco');
  assert.equal(payload.embeds[0].image.url, review.foto_url);
  assert.equal(payload.embeds[0].author.name, 'Guilherme');
  assert.equal(payload.embeds[0].timestamp, review.createdAt);
  assert.match(payload.embeds[0].description, /@everyone/);
});

test('payload: URLs inseguras de foto e avatar são omitidas', () => {
  const payload = montarPayloadAvaliacao({ ...review, foto_url: 'javascript:alert(1)' }, { nome: 'Teste', avatarUrl: 'http://example.com/a.png' });
  assert.equal(payload.embeds[0].image, undefined);
  assert.equal(payload.embeds[0].author.icon_url, undefined);
});

test('postarPayload: informa webhook não configurado sem fazer chamada', async () => {
  let chamado = false;
  const resultado = await postarPayload({}, { webhookUrl: '', fetchImpl: async () => { chamado = true; } });
  assert.equal(resultado.motivo, 'nao_configurado');
  assert.equal(chamado, false);
});

test('postarPayload: envia JSON com wait=true e retorna ID da mensagem', async () => {
  let chamada;
  const resultado = await postarPayload({ content: 'teste' }, {
    webhookUrl: webhook,
    fetchImpl: async (url, options) => {
      chamada = { url: String(url), options };
      return { ok: true, status: 200, json: async () => ({ id: '987654321' }) };
    }
  });
  assert.equal(resultado.ok, true);
  assert.equal(resultado.messageId, '987654321');
  assert.match(chamada.url, /wait=true/);
  assert.equal(chamada.options.method, 'POST');
  assert.deepEqual(JSON.parse(chamada.options.body), { content: 'teste' });
});

test('postarPayload: tenta novamente após 429', async () => {
  let chamadas = 0;
  const resultado = await postarPayload({}, {
    webhookUrl: webhook,
    maxRetries: 1,
    fetchImpl: async () => {
      chamadas++;
      if (chamadas === 1) return { ok: false, status: 429, json: async () => ({ retry_after: 0.001 }) };
      return { ok: true, status: 200, json: async () => ({ id: 'ok' }) };
    }
  });
  assert.equal(chamadas, 2);
  assert.equal(resultado.ok, true);
});

test('postarPayload: não repete falha de rede de resultado incerto', async () => {
  let chamadas = 0;
  const resultado = await postarPayload({}, {
    webhookUrl: webhook,
    maxRetries: 5,
    fetchImpl: async () => { chamadas++; throw new Error('timeout'); }
  });
  assert.equal(chamadas, 1);
  assert.equal(resultado.incerto, true);
});

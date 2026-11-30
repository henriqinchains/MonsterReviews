/* MonsterReviews — filtro visual de sabores. Carregar depois de index.js. */
const imagensCarrossel = Object.freeze({
  'Original': ['original.png', '#00ff66'],
  'Zero Sugar': ['zero-sugar.png', '#00e5ff'],
  'Absolutely Zero': ['absolutely-zero.png', '#298aff'],
  'Ultra White': ['ultra-white.png', '#e0e0e0'],
  'Ultra Violet': ['ultra-violet.png', '#b879ff'],
  'Ultra Strawberry Dreams': ['ultra-strawberry-dreams.png', '#ff9ece'],
  'Ultra Watermelon': ['ultra-watermelon.png', '#ff4265'],
  'Ultra Fiesta Mango': ['ultra-fiesta-mango.png', '#00d5ce'],
  'Ultra Peachy Keen': ['ultra-peachy-keen.png', '#ffa07a'],
  'Mango Loco': ['mango-loco.png', '#ffb42b'],
  'Pacific Punch': ['pacific-punch.png', '#f08080'],
  'Khaotic': ['khaotic.png', '#ff9c18'],
  'Pipeline Punch': ['pipeline-punch.png', '#ff719e'],
  'Rio Punch': ['rio-punch.png', '#98fb98'],
  'Dragon Ice Tea Limão': ['dragon-ice-tea-limao.png', '#cddc39'],
  'Dragon Ice Tea Pêssego': ['dragon-ice-tea-pessego.png', '#ffa07a'],
  'Ultra Golden Pineapple': ['ultra-golden-pineapple.png', '#d4af37']
});

// Chuva decorativa baseada em pages/login/chuva.js, com o PNG do sabor ativo.
function atualizarChuvaCarrossel(sabor) {
  const atual = document.getElementById('cs-chuva');
  const dados = Object.hasOwn(imagensCarrossel, sabor) ? imagensCarrossel[sabor] : null;
  const reduzido = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!dados || reduzido) {
    atual?.remove();
    document.body.classList.remove('cs-chuva-ativa');
    return;
  }
  if (atual?.dataset.sabor === sabor) return;
  atual?.remove();
  const chuva = document.createElement('div');
  chuva.id = 'cs-chuva';
  chuva.className = 'cs-chuva';
  chuva.dataset.sabor = sabor;
  chuva.setAttribute('aria-hidden', 'true');
  const quantidade = matchMedia('(max-width: 600px)').matches ? 12 : 20;
  for (let i = 0; i < quantidade; i++) {
    const gota = document.createElement('span');
    const tamanho = Math.random() * 40 + 25;
    const profundidade = Math.random();
    const direcao = Math.random() < 0.5 ? -1 : 1;
    gota.className = 'cs-gota';
    gota.style.width = `${tamanho}px`;
    gota.style.height = `${tamanho * 1.65}px`;
    gota.style.left = `${Math.random() * 100}%`;
    gota.style.backgroundImage = `url("./src/img/latinhas/${dados[0]}")`;
    gota.style.animationDuration = `${5 + Math.random() * 4}s`;
    // Atraso negativo distribui as gotas pela tela desde o primeiro instante.
    gota.style.animationDelay = `${-Math.random() * 9}s`;
    gota.style.setProperty('--cs-rot-start', `${Math.random() * 360}deg`);
    gota.style.setProperty('--cs-rot-delta', `${direcao * (80 + Math.random() * 200)}deg`);
    gota.style.setProperty('--cs-gota-opacidade', `${.24 + profundidade * .34}`);
    gota.style.filter = `blur(${1.5 - profundidade * 1.2}px)`;
    chuva.append(gota);
  }
  document.body.classList.add('cs-chuva-ativa');
  document.body.prepend(chuva);
}

function inicializarCarrosselSabores() {
  if (document.getElementById('carrossel-sabores')) return;
  const feed = document.getElementById('feed-container');
  if (!feed) return;
  // Preserve os controles antigos no DOM, pois index.js ainda os consulta.
  const antigo = document.querySelector('.filtro-accordion');
  if (antigo) antigo.hidden = true;
  const painel = document.createElement('section');
  painel.id = 'carrossel-sabores';
  painel.className = 'cs-painel';
  painel.hidden = true;
  painel.setAttribute('aria-label', 'Filtrar avaliações por sabor');
  painel.innerHTML = '<div class="cs-janela"><div class="cs-faixa"></div></div>';
  feed.before(painel);
  const janela = painel.querySelector('.cs-janela');
  const faixa = painel.querySelector('.cs-faixa');
  const reduzido = matchMedia('(prefers-reduced-motion: reduce)');
  let sabores = [], periodo = 0, posicao = 0, ultimo = 0, animacao = 0;
  let ponteiro = null, largura = 0, loop = false;

  function atualizarSelecao() {
    atualizarChuvaCarrossel(filtroAtualSabor);
    painel.classList.toggle('cs-travado', Boolean(filtroAtualSabor));
    faixa.querySelectorAll('.cs-lata').forEach(btn => {
      btn.setAttribute('aria-pressed', String(btn.dataset.sabor === filtroAtualSabor));
    });
  }
  function selecionar(sabor) {
    const estavaTravado = Boolean(filtroAtualSabor);
    filtroAtualSabor = filtroAtualSabor === sabor ? '' : sabor;
    filtroAtualOrdem = 'recentes';
    filtroAtualSujeito = '';
    atualizarSelecao();
    // Retoma exatamente de onde parou, sem saltar para o início.
    if (!filtroAtualSabor && estavaTravado) {
      posicao = janela.scrollLeft;
      ultimo = 0;
    }
    carregarFeed(true);
  }
  function montarGrupo(copia) {
    const grupo = document.createElement('div');
    grupo.className = 'cs-grupo';
    if (copia) grupo.setAttribute('aria-hidden', 'true');
    for (const sabor of sabores) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cs-lata';
      btn.dataset.sabor = sabor;
      btn.title = sabor;
      btn.setAttribute('aria-label', sabor);
      btn.setAttribute('aria-pressed', 'false');
      if (copia) btn.tabIndex = -1;
      const dados = Object.hasOwn(imagensCarrossel, sabor) ? imagensCarrossel[sabor] : null;
      const nome = document.createElement('span');
      nome.className = 'cs-sem-imagem';
      nome.textContent = sabor;
      if (dados) {
        btn.style.setProperty('--cs-cor', dados[1]);
        const img = document.createElement('img');
        img.src = './src/img/latinhas/' + dados[0];
        img.alt = '';
        img.draggable = false;
        nome.hidden = true;
        img.addEventListener('error', () => { img.hidden = true; nome.hidden = false; }, { once: true });
        btn.append(img);
      }
      btn.append(nome);
      grupo.append(btn);
    }
    return grupo;
  }
  function montarFaixa() {
    cancelAnimationFrame(animacao);
    ultimo = 0;
    ponteiro = null;
    faixa.replaceChildren();
    painel.hidden = !sabores.length;
    if (!sabores.length) return;
    faixa.append(montarGrupo(false));
    periodo = faixa.firstElementChild.getBoundingClientRect().width;
    largura = janela.clientWidth;
    loop = !reduzido.matches && sabores.length > 1 && periodo > 0 && largura > 0;
    if (loop) {
      // Cópias suficientes para preencher a janela mesmo com poucos sabores.
      const copias = Math.ceil(largura / periodo) + 1;
      for (let i = 0; i < copias; i++) faixa.append(montarGrupo(true));
    }
    janela.classList.toggle('cs-rolagem-manual', !loop);
    janela.scrollLeft = 0;
    if (filtroAtualSabor) {
      const alvo = [...faixa.firstElementChild.children].find(b => b.dataset.sabor === filtroAtualSabor);
      if (alvo) janela.scrollLeft = Math.max(0, alvo.offsetLeft - (largura - alvo.offsetWidth) / 2);
    }
    posicao = janela.scrollLeft;
    atualizarSelecao();
    if (loop) animacao = requestAnimationFrame(mover);
  }
  function mover(agora) {
    const dt = ultimo ? Math.min(agora - ultimo, 40) : 0;
    ultimo = agora;
    const focoTeclado = faixa.contains(document.activeElement) && document.activeElement.matches(':focus-visible');
    if (!filtroAtualSabor && ponteiro === null && !focoTeclado && !document.hidden) {
      if (Math.abs(janela.scrollLeft - posicao) > 1) posicao = janela.scrollLeft;
      posicao = (posicao + dt * 0.035) % periodo; // 35 px/s
      janela.scrollLeft = posicao;
    }
    animacao = requestAnimationFrame(mover);
  }
  // Não pausa no hover. Apenas estabiliza a lata durante o clique/toque.
  janela.addEventListener('pointerdown', e => { if (e.isPrimary) ponteiro = e.pointerId; });
  function soltar(e) { if (ponteiro === e.pointerId) ponteiro = null; }
  window.addEventListener('pointerup', soltar);
  window.addEventListener('pointercancel', soltar);
  // Evita que focar uma cópia da lata com o mouse desloque a faixa.
  faixa.addEventListener('mousedown', e => { if (e.button === 0 && e.target.closest('.cs-lata')) e.preventDefault(); });
  faixa.addEventListener('click', e => {
    const btn = e.target.closest('.cs-lata');
    if (btn) selecionar(btn.dataset.sabor);
  });
  reduzido.addEventListener('change', montarFaixa);
  new ResizeObserver(() => {
    if (janela.clientWidth > 0 && janela.clientWidth !== largura) montarFaixa();
  }).observe(janela);

  async function carregarSabores() {
    try {
      const resposta = await fetch(`${API_BASE}/sabores`, { cache: 'no-store' });
      if (!resposta.ok) throw new Error('Falha ao buscar sabores');
      const dados = await resposta.json();
      if (!Array.isArray(dados.sabores)) throw new Error('Resposta inválida');
      const validos = new Set(dados.sabores.filter(s => typeof s === 'string' && s.trim() && s.trim().toLowerCase() !== 'outro'));
      sabores = [...Object.keys(imagensCarrossel).filter(s => validos.has(s)), ...[...validos].filter(s => !Object.hasOwn(imagensCarrossel, s))];
      montarFaixa();
    } catch (erro) {
      console.error('Carrossel:', erro);
      painel.hidden = true;
    }
  }
  carregarSabores();
}

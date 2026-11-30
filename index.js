// Lógica do Menu Hambúrguer Mobile
const btnHamburguer = document.getElementById('btnHamburguer');
const navLinks = document.querySelector('.nav-links');

if (btnHamburguer && navLinks) {
  btnHamburguer.addEventListener('click', () => {
    navLinks.classList.toggle('open');
  });
}

// Converter para webp
async function convertWebp(inputId) {
  const arquivoInput = document.getElementById(inputId);

  if (!arquivoInput.files.length) return null;

  const arquivo = arquivoInput.files[0];

  return new Promise((resolve) => {
    const reader = new FileReader();

    reader.onerror = () => resolve(null);
    reader.onload = (e) => {
      const img = new Image();

      img.onerror = () => resolve(null);
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d");

        canvas.width = img.width;
        canvas.height = img.height;

        ctx.drawImage(img, 0, 0);

        canvas.toBlob(
          (blob) => resolve(blob),
          "image/webp",
          0.8
        );
      };

      img.src = e.target.result;
    };

    reader.readAsDataURL(arquivo);
  });
}

// ==========================================================================
// CONFIGURAÇÕES INICIAIS E CACHE IMEDIATO (ANTI-PISCADA)
// ==========================================================================
let loggedUser = "";
let loggedId = "";
let editandoId = null;
let userRole = "user";
let userEmail = "";
let todasAvaliacoes = [];
let filtrosAtivos = false;
let paginaAtual = 1;
let carregandoPosts = false;
let feedPronto = false;
let feedObserver = null;
let feedGeracao = 0;
let temMaisPosts = true;
let filtroAtualSabor = "";
let filtroAtualOrdem = "recentes";
let filtroAtualSujeito = "";
let csrfToken = ""; // 🛡️ NOSSO CRACHÁ GLOBAL
const feedContainer = document.getElementById("feed-container");
const cacheMemoriaAvatares = Object.create(null);
const listaSabores = [
  "Original",
  "Zero Sugar",
  "Absolutely Zero",
  "Ultra White",
  "Ultra Violet",
  "Ultra Strawberry Dreams",
  "Ultra Watermelon",
  "Ultra Fiesta Mango",
  "Ultra Peachy Keen",
  "Mango Loco",
  "Pacific Punch",
  "Khaotic",
  "Pipeline Punch",
  "Rio Punch",
  "Dragon Ice Tea Limão",
  "Dragon Ice Tea Pêssego",
  "Ultra Golden Pineapple",
  "Outro"
];

// Renderiza o cache de sessão imediatamente para a Navbar nascer preenchida
aplicarCacheImediato();

function aplicarCacheImediato() {
  if (!loggedUser) return;

  document.addEventListener("DOMContentLoaded", () => {
    const loggedUserEl = document.getElementById("loggedUser");
    const loggedUserEmailEl = document.getElementById("loggedUserEmail");
    const avatarNav = document.querySelector("#navUser .user-avatar");
    const inputSujeito = document.getElementById("sujeito");

    if (loggedUserEl) loggedUserEl.textContent = loggedUser;
    if (loggedUserEmailEl) loggedUserEmailEl.textContent = userEmail;
    if (inputSujeito) inputSujeito.value = loggedUser;

    if (avatarNav) {
      const avatarSalvo = sessionStorage.getItem(`cache_avatar_${loggedUser}`);
      if (avatarSalvo) {
        avatarNav.style.backgroundImage = `url("${urlSegura(avatarSalvo,"imagem")}")`;
        avatarNav.textContent = "";
      } else {
        avatarNav.style.backgroundImage = "none";
        avatarNav.textContent = loggedUser.substring(0, 2).toUpperCase();
      }
    }
  });
}

// ==========================================
// 🛡️ BUSCADOR DO TOKEN CSRF
// ==========================================
async function obterCsrfToken() {
  try {
    const response = await fetch((API_BASE + "/token-seguranca"), {
      method: "GET",
      credentials: "include"
    });
    const data = await response.json();
    csrfToken = data.token;
  } catch (error) {
    console.error("Erro ao obter CSRF Token:", error);
  }
}

// ==========================================
// 1. CONTROLE E VALIDAÇÃO DE SESSÃO SECURE
// ==========================================
async function verificarSessao() {
  try {
    const resposta = await fetch(
      (API_BASE + "/auth/me"),
      {
        method: "GET",
        credentials: "include",
      },
    );

    if (!resposta.ok) {
      sessionStorage.clear();
      await inicializarVisitante();
      return true;
    }

    const dadosUsuario = await resposta.json();

    loggedUser = dadosUsuario.login;
    loggedId = dadosUsuario.id;
    userRole = dadosUsuario.cargo || "user";
    userEmail = dadosUsuario.email || "";

    sessionStorage.setItem("cache_usuario", loggedUser);
    sessionStorage.setItem("cache_cargo", userRole);
    sessionStorage.setItem("cache_email", userEmail);

    inicializarInterface(dadosUsuario);
    return true;
  } catch (erro) {
    console.error("Erro ao verificar sessão segura:", erro);
    sessionStorage.clear();
    await inicializarVisitante();
    return true;
  }
}

// ==========================================
// 2. INICIALIZAÇÃO DA INTERFACE PÓS-LOGIN
// ==========================================
function popularSelectsDeSabor() {
  const datalistFiltro = document.getElementById("listaSaboresFiltro");
  const datalistModal = document.getElementById("listaSaboresModal");

  listaSabores.forEach(sabor => {
    if (datalistFiltro) {
      const optionFiltro = document.createElement("option");
      optionFiltro.value = sabor;
      datalistFiltro.appendChild(optionFiltro);
    }

    if (datalistModal) {
      const optionModal = document.createElement("option");
      optionModal.value = sabor;
      datalistModal.appendChild(optionModal);
    }
  });
}

async function inicializarVisitante() {
  const linkPerfil = document.querySelector(
    '.nav-links a[href="./pages/perfil/perfil.html"]'
  );
  if (linkPerfil) linkPerfil.href = "./pages/login/login.html";
  loggedUser = loggedId = userEmail = ""; userRole = "user";
  document.getElementById("navUser").style.display = "none";
  document.getElementById("entrarVisitante").hidden = false;
  const minhas = document.getElementById("checkMeusPosts"); if(minhas) minhas.disabled = true;
  const btn = document.getElementById("btn-abrir-registro");
  if (btn) {
    btn.innerHTML = "<span>Entre para avaliar</span>";
    btn.setAttribute("aria-label", "Entre para avaliar");
  }
  await Promise.all([carregarFeed(true), carregarRanking()]); ocultarLoading();
}
function exigirLogin() { if(loggedId)return true; window.location.href="./pages/login/login.html"; return false; }
async function inicializarInterface(usuario) {
  const loggedUserEl = document.getElementById("loggedUser");
  const loggedUserEmailEl = document.getElementById("loggedUserEmail");
  const inputSujeito = document.getElementById("sujeito");
  const avatarNav = document.querySelector("#navUser .user-avatar");

  if (loggedUserEl) loggedUserEl.textContent = usuario.login;
  if (loggedUserEmailEl) loggedUserEmailEl.textContent = usuario.email || "";
  if (inputSujeito) inputSujeito.value = usuario.login;

  if (avatarNav && usuario.login) {
    const avatarSalvo = sessionStorage.getItem(`cache_avatar_${usuario.login}`);
    if (avatarSalvo) {
      avatarNav.style.backgroundImage = `url("${urlSegura(avatarSalvo,"imagem")}")`;
      avatarNav.textContent = "";
    } else {
      buscarAvatarEmSegundoPlano(usuario.login);
    }
  }

  await Promise.all([
    carregarFeed(true),
    carregarRanking()
  ]);

  ocultarLoading();
}

function ocultarLoading() {
  const overlay = document.getElementById('loading-overlay');
  if (overlay) {
    overlay.style.opacity = '0';

    setTimeout(() => {
      overlay.style.visibility = 'hidden';
      overlay.style.display = 'none';
    }, 500);

    sessionStorage.setItem('jaViuLoading', 'true');
  }
}

async function buscarAvatarEmSegundoPlano(usuario) {
  try {
    const resposta = await fetch(`${API_BASE}/estatisticas?user=${encodeURIComponent(usuario)}`);
    const dados = await resposta.json();
    const urlFoto = dados.usuario?.avatarUrl || dados.avatarUrl;

    const avatarNav = document.querySelector("#navUser .user-avatar");

    if (urlFoto) {
      sessionStorage.setItem(`cache_avatar_${usuario}`, urlFoto);

      if (avatarNav) {
        avatarNav.style.backgroundImage = `url("${urlSegura(urlFoto,"imagem")}")`;
        avatarNav.textContent = "";
      }
    }
    else {
      sessionStorage.removeItem(`cache_avatar_${usuario}`);
      if (avatarNav) {
        avatarNav.style.backgroundImage = "none";
        avatarNav.textContent = usuario.substring(0, 2).toUpperCase();
      }
    }
  } catch (e) {
    console.warn("Não foi possível pré-carregar o avatar.");
  }
}

// ==========================================
// 3. INICIALIZAÇÃO DOS COMPONENTES VISUAIS (DOM)
// ==========================================
document.addEventListener("DOMContentLoaded", async () => {
  await obterCsrfToken();
  const logadoComSucesso = await verificarSessao();
  if (!logadoComSucesso) return;
  feedPronto = true;
  iniciarScroll();
  inicializarCarrosselSabores();
  popularSelectsDeSabor();

  document.querySelectorAll(".tl-tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      document.querySelectorAll(".tl-tab").forEach((t) => t.classList.remove("active"));
      tab.classList.add("active");
    });
  });

  const btnAbrirModal = document.getElementById("btn-abrir-registro");
  const modalContainer = document.getElementById("modal-container");
  const formAvaliacao = document.getElementById("formAvaliacao");
  const btnSubmit = document.getElementById("btnSubmit");
  const btnFecharModal = document.getElementById("btn-fechar-modal");
  const selectSabor = document.querySelector('input[name="sabor"]');

  if (btnAbrirModal) {
    btnAbrirModal.addEventListener("click", (e) => {
      e.preventDefault();
      if (!exigirLogin() || btnSubmit.disabled) return;
      editandoId = null;
      document.getElementById("foto").required = true;
      document.getElementById("tituloRegistro").textContent = "Registrar Nova Latinha";
      modalContainer.style.display = "flex";
      document.body.style.overflow = "hidden";
      
      const modalCardElement = document.querySelector(".modal-card");
      if (modalCardElement) {
          modalCardElement.style.setProperty('--cor-dinamica', '#95d600');
          modalCardElement.style.setProperty('--cor-glow', 'rgba(0, 255, 102, 0.15)');
      }

      if (btnSubmit) {
          btnSubmit.style.backgroundColor = "#95d600";
          btnSubmit.style.borderColor = "#95d600";
          btnSubmit.style.color = "#0a0e27"; 
      }
      
      if (selectSabor) {
        selectSabor.focus();
      }
    });
  }

  const fecharModal = (forcar = false) => {
    if (btnSubmit.disabled && forcar !== true) return;
    modalContainer.style.display = "none";
    document.body.style.overflow = "";
    if (formAvaliacao) formAvaliacao.reset();
    editandoId = null;
    document.getElementById("foto").required = true;
    document.getElementById("musicaSelecionada").textContent = "";
    document.getElementById("resultadosDeezer").textContent = "";
    document.getElementById("btnSubmit").textContent = "Enviar avaliação";
    const inputSujeito = document.getElementById("sujeito");
    if (inputSujeito) inputSujeito.value = loggedUser;
  };

  if (btnFecharModal) {
    btnFecharModal.addEventListener("click", fecharModal);
  }

  window.addEventListener("mousedown", (e) => {
    if (e.target === modalContainer) fecharModal();
  });

   if (formAvaliacao) {
    const coresMonsters = {
      "Original": "#95d600",
      "Zero Sugar": "#95d600",
      "Absolutely Zero": "#000080",
      "Ultra White": "#e0e0e0",
      "Ultra Violet": "#8a2be2",
      "Ultra Strawberry Dreams": "#ff69b4",
      "Ultra Watermelon": "#ff1a1a",
      "Ultra Fiesta Mango": "#33ccff",
      "Ultra Peachy Keen": "#ffb347",
      "Mango Loco": "#4169e1",
      "Khaotic": "#ffcc00",
      "Pipeline Punch": "#ff8c69",
      "Rio Punch": "#98fb98",
      "Pacific Punch": "#f08080", 
      "Dragon Ice Tea Limão": "#cddc39",
      "Dragon Ice Tea Pêssego": "#ffa07a",
      "Ultra Golden Pineapple": "#d4af37",
      "Outro": "#95d600" 
    };

    formAvaliacao.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!exigirLogin()) return;
      const inputSabor = document.getElementById("modalSabor").value;
      if (!listaSabores.includes(inputSabor) && !(editandoId && inputSabor.trim() && inputSabor.length <= 80)) {
        alert("Selecione um sabor válido da lista de Monsters.");
        document.getElementById("modalSabor").focus();
        return;
      }
      
      const btnSubmit = document.getElementById("btnSubmit");
      const textoOriginalBtn = btnSubmit.innerText;
      btnSubmit.innerText = "Enviando... 🚀";
      btnSubmit.disabled = true;

      const corLata = Object.hasOwn(coresMonsters,inputSabor) ? coresMonsters[inputSabor] : "#43b581";

      const modalCardElement = formAvaliacao.closest(".modal-card");
      if (modalCardElement) {
          modalCardElement.style.setProperty('--cor-dinamica', corLata);
          modalCardElement.style.setProperty('--cor-glow', `${corLata}33`);
      }

      const coresClaras = ["#e0e0e0", "#cddc39", "#ff9ece", "#ffa07a"];
      const corTexto = coresClaras.includes(corLata) ? "#0a0e27" : "#ffffff";
      
      btnSubmit.style.backgroundColor = corLata;
      btnSubmit.style.borderColor = corLata;
      btnSubmit.style.color = corTexto;
      btnSubmit.style.backgroundImage = "none";

      const hintBar = formAvaliacao.querySelector(".hint"); 
      let fillBar = null;
      let textoOriginalHint = "";

      if (hintBar) {
        textoOriginalHint = hintBar.innerText; 
        
        hintBar.style.setProperty('position', 'relative', 'important');
        hintBar.style.setProperty('overflow', 'hidden', 'important');
        hintBar.style.setProperty('display', 'flex', 'important');
        hintBar.style.setProperty('align-items', 'center', 'important');
        hintBar.style.setProperty('justify-content', 'center', 'important');
        hintBar.style.setProperty('border', `1px solid ${corLata}`, 'important');
        
        hintBar.innerHTML = `<span style="position: relative; z-index: 1;">${escaparHTML(textoOriginalHint)}</span>`;
        
        fillBar = document.createElement("div");
        fillBar.style.position = "absolute";
        fillBar.style.top = "0";
        fillBar.style.left = "0";
        fillBar.style.height = "100%";
        fillBar.style.width = "0%";
        fillBar.style.backgroundColor = corLata; 
        fillBar.style.zIndex = "2"; 
        fillBar.style.transition = "width 0.1s ease";
        fillBar.style.borderRadius = "inherit";
        
        hintBar.appendChild(fillBar);

        setTimeout(() => {
          fillBar.style.transition = "width 4s cubic-bezier(0.1, 0.8, 0.3, 1)";
          fillBar.style.width = "85%";
        }, 50);
      }

      try {
        const formData = new FormData(formAvaliacao);
        const blobWebp = await convertWebp("foto");
        if (!document.getElementById("foto").files.length) formData.delete("foto");

        if (blobWebp) {
          formData.set("foto", blobWebp, "imagem.webp");
        }

        const resposta = await fetch((API_BASE + "/avaliacoes") + (editandoId ? "/" + editandoId : ""), {
          method: editandoId ? "PUT" : "POST",
          headers: {
            "CSRF-Token": csrfToken // 🛡️ CRACHÁ AQUI! (Não vai Content-Type porque é FormData)
          },
          body: formData,
          credentials: "include",
        });

        const dados = await resposta.json();
        
        if (resposta.ok) {
          if (fillBar) {
            fillBar.style.transition = "width 0.2s ease";
            fillBar.style.width = "100%";
          }
          
          const audioLatinha = new Audio('./src/audio/latinha.mp3');
          audioLatinha.play().catch(erro => console.warn("Áudio bloqueado:", erro));
          
          setTimeout(() => {
            alert(editandoId ? "Review atualizada com sucesso!" : "Review postada com sucesso! 🔋");
            fecharModal(true);
            location.reload();
          }, 400); 
          
        } else {
          if (hintBar) {
            hintBar.innerText = textoOriginalHint;
            hintBar.style.border = "none";
          }
          alert(`Erro: ${dados.erro || "Falha ao postar"}`); 
        }
      } catch (erro) {
        if (hintBar) {
          hintBar.innerText = textoOriginalHint;
          hintBar.style.border = "none";
        }
        console.error("Erro no envio:", erro);
        alert("Erro ao conectar com o servidor.");
      } finally {
        btnSubmit.innerText = editandoId ? "Salvar alterações" : textoOriginalBtn;
        btnSubmit.disabled = false;
      }
    });
  }

// 2. Os botões agora só avisam o Backend e mandam buscar do zero
const btnAplicar = document.getElementById("btnAplicarFiltros");
const btnLimpar = document.getElementById("btnLimparFiltros");

if (btnAplicar) {
  btnAplicar.addEventListener("click", () => {
    const apenasMinhas = document.getElementById("checkMeusPosts").checked;
    
    // Salva o que o cara escolheu
    filtroAtualSabor = document.getElementById("filtroSabor").value;
    filtroAtualOrdem = document.getElementById("filtroOrdem").value;
    filtroAtualSujeito = apenasMinhas ? loggedUser : ""; 

    // Manda limpar a tela e buscar tudo novo na API
    carregarFeed(true);
  });
}

if (btnLimpar) {
  btnLimpar.addEventListener("click", () => {
    // Reseta o visual
    document.getElementById("checkMeusPosts").checked = false;
    document.getElementById("filtroSabor").value = "";
    document.getElementById("filtroOrdem").value = "recentes";

    // Reseta a memória
    filtroAtualSabor = "";
    filtroAtualOrdem = "recentes";
    filtroAtualSujeito = "";

    // Busca o feed original de novo
    carregarFeed(true);
  });
}

});

function toggleDropdown() {
  const nu = document.getElementById("navUser");
  if (nu) nu.classList.toggle("open");
}

document.addEventListener("click", (e) => {
  const nu = document.getElementById("navUser");
  if (nu && !nu.contains(e.target)) nu.classList.remove("open");
});

// 3. O carregarFeed agora manda os parâmetros na URL!
async function carregarFeed(recarregarTudo = false) {
  if (!feedContainer) return;

  if (recarregarTudo) {
    feedGeracao++;
    carregandoPosts = false;
    const fim = document.getElementById("msg-fim-feed"); if(fim) fim.style.display="none";
    paginaAtual = 1;
    temMaisPosts = true;
    feedContainer.innerHTML = ""; 
    todasAvaliacoes = []; // Zera os posts da memória
  }

  if (carregandoPosts || !temMaisPosts) return;

  carregandoPosts = true;
  const geracao = feedGeracao;

  try {
    // Montando a URL inteligente
    const url = new URL((API_BASE + "/avaliacoes"));
    url.searchParams.append("page", paginaAtual);
    url.searchParams.append("limit", 10);
    
    // Só adiciona na URL se o cara tiver filtrado algo
    if (filtroAtualSabor) url.searchParams.append("sabor", filtroAtualSabor);
    if (filtroAtualSujeito) url.searchParams.append("sujeito", filtroAtualSujeito);
    if (filtroAtualOrdem) url.searchParams.append("ordem", filtroAtualOrdem);

    const resposta = await fetch(url.toString());
    if (!resposta.ok) throw new Error("Falha ao carregar feed");
    const dados = await resposta.json();

    if (geracao !== feedGeracao) return;
    temMaisPosts = dados.hasMore;
    
    if (recarregarTudo) {
      todasAvaliacoes = dados.avaliacoes;
    } else {
      todasAvaliacoes = [...todasAvaliacoes, ...dados.avaliacoes];
    }

    // Passamos sempre dados, e a função renderizarPosts lá embaixo se vira
    renderizarPosts(dados);
    paginaAtual++;

  } catch (erro) {
    if (geracao !== feedGeracao) return;
    temMaisPosts = false;
    feedContainer.innerHTML = "<p>❌ Erro ao conectar com o servidor do Render.</p>";
    console.error(erro);
  } finally {
    if (geracao === feedGeracao) {
      carregandoPosts = false;
      ocultarLoading();
      const sentinela = document.getElementById("sentinela-scroll");
      if(feedObserver && sentinela){feedObserver.unobserve(sentinela);if(temMaisPosts)feedObserver.observe(sentinela);else {const fim=document.getElementById("msg-fim-feed");if(fim)fim.style.display="block";}}
    } 
  }
}

function renderizarPosts(dadosRecebidos) {

  // 🛡️ O PORTEIRO INTELIGENTE: Normaliza os dados para sempre ser um array
  let arrayAvaliacoes = [];

  if (Array.isArray(dadosRecebidos)) {
    arrayAvaliacoes = dadosRecebidos; 
  } else if (dadosRecebidos && Array.isArray(dadosRecebidos.avaliacoes)) {
    arrayAvaliacoes = dadosRecebidos.avaliacoes; 
  } else {
    console.error("renderizarPosts não conseguiu entender os dados:", dadosRecebidos);
    return;
  }

  if (arrayAvaliacoes.length === 0 && feedContainer.innerHTML.trim() === "") {
    feedContainer.innerHTML = "<p style='text-align: center; color: var(--text-muted); padding: 20px;'>Nenhuma avaliação postada ainda. Seja o primeiro!</p>";
    return;
  }
  
  arrayAvaliacoes.forEach((post) => {
    if (!/^[a-f0-9]{24}$/i.test(post._id)) return;
    const dataObjeto = new Date(post.createdAt);
    const dataFormatada = dataObjeto.toLocaleDateString("pt-BR");
    const horaFormatada = dataObjeto.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

    const dataEHoraFinal = `${dataFormatada} · ${horaFormatada}`;
    const notaEstrelas = Math.max(0, Math.min(5, Math.round((Number(post.nota) || 0) / 2)));
    const estrelas = "★".repeat(notaEstrelas) + "☆".repeat(5-notaEstrelas);
    const valeuClasse = post.valeu_a_pena ? "valeu-sim" : "valeu-nao";
    const valeuTexto = post.valeu_a_pena ? "Sim" : "Não";

    const avatarElementId = `avatar-feed-${post._id}`;
    const iniciais = post.sujeito ? post.sujeito.substring(0, 2).toUpperCase() : "US";

    const arrayLikes = post.likes || [];
    const jaCurtiu = !!loggedId && arrayLikes.includes(loggedId);

    const classeBotao = jaCurtiu ? 'post-action btn-curtir curtido' : 'post-action btn-curtir';

    const corIcone = jaCurtiu ? '#ff4d5a' : 'currentColor';
    const fillIcone = jaCurtiu ? '#ff4d5a' : 'none';
    const corTexto = jaCurtiu ? '#ff4d5a' : 'var(--text-muted)';
    const bgBotao = 'transparent';
    const numLikes = arrayLikes.length;

    const comentariosContainerId = `container-comentarios-${post._id}`;
    const formComentarioId = `form-comentario-${post._id}`;

    // ==========================================================
    // 🎵 ESTÉTICA INSTAGRAM (DEEZER)
    // ==========================================================
    let htmlMusicaTop = "";
    let cliqueImagem = "";

    if (post.musica_preview && post.musica_preview.includes("|||")) {
      const partes = post.musica_preview.split("|||");
      const previewUrl = urlSegura(partes[0], "musica");
      const nomeMusica = partes[1];
      const iconId = `music-icon-${post._id}`;

      // Texto da música que vai ficar lá no topo do post
      htmlMusicaTop = `
        <div style="font-size: 0.75rem; color: var(--monster-green); margin-top: 5px; display: flex; align-items: center; gap: 4px; font-weight: bold;">
          <span id="${iconId}" class="icone-musica-feed" style="display: inline-block;">🎵</span> ${escaparHTML(nomeMusica)}
        </div>
      `;
      
      // Transforma a foto da latinha em um botão gigante invisível para tocar a música
      cliqueImagem = previewUrl ? `style="cursor: pointer;"` : "";
    }
    
    const postArticle = document.createElement("article");
    postArticle.className = "post-card";
    postArticle.innerHTML = `
      <div class="post-head">
        <div class="post-avatar" id="${avatarElementId}" data-usuario="${escaparHTML(post.sujeito)}" style="
          background: linear-gradient(135deg,#e74c3c,#c0392b);
        <div class="post-avatar" id="${avatarElementId}" data-usuario="${post.sujeito}" style="
          background: linear-gradient(135deg,#00a844,#005c26);
          background-size: cover;
          background-position: center;
          display: flex;
          align-items: center;
          justify-content: center;
          font-weight: bold;
          color: white;
          border-radius: 50%;
        ">
          ${escaparHTML(iniciais)}
        </div>
        <div class="post-meta">
          <strong>
            <a href="./pages/perfil/perfil.html?id=${encodeURIComponent(post.autorId)}" style="color: inherit; text-decoration: none; font-family: 'Nova Square'" onmouseover="this.style.textDecoration='underline'" onmouseout="this.style.textDecoration='none'">
              ${escaparHTML(post.sujeito)}
            </a>
          </strong>
          <span>${dataEHoraFinal}</span>
          ${htmlMusicaTop}
        </div>
      </div>

      <div class="post-image" ${cliqueImagem}>
        <img src="${escaparHTML(urlSegura(post.foto_url, "imagem"))}" alt="Foto do Monster">
      </div>

      <div class="post-desc">${escaparHTML((post.review || "Sem descrição.").trim())}</div>
      
      <div class="post-info">
        <div class="info-item"><span class="info-label">Sabor</span><span class="info-value">${escaparHTML(post.sabor)}</span></div>
        <div class="info-item"><span class="info-label">Valor</span><span class="info-value">R$ ${Number(post.valor).toFixed(2).replace(".", ",")}</span></div>
        <div class="info-item"><span class="info-label">Nota</span><span class="info-value">${Number(post.nota).toFixed(1)} <span class="nota-stars">${estrelas}</span></span></div>
        <div class="info-item"><span class="info-label">Valeu a pena?</span><span class="info-value ${valeuClasse}">${valeuTexto}</span></div>
      </div>

      <div class="post-footer" style="display: flex; justify-content: space-between; align-items: center; border-top: 1px solid rgba(255,255,255,0.1); padding-top: 15px;">
        <button class="${classeBotao}" style="color: ${corTexto}; background-color: ${bgBotao}; border: none; cursor: pointer; display: flex; align-items: center; gap: 8px; font-weight: bold; padding: 6px 12px; border-radius: 6px; transition: all 0.2s;">
          <svg viewBox="0 0 24 24" fill="${fillIcone}" stroke="${corIcone}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width: 20px; height: 20px;">
            <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
          </svg>
          <span class="contador-likes">${numLikes}</span>
        </button>
        ${loggedId && (post.autorId === loggedId || userRole === "admin") ? `
          <button class="post-action" data-excluir="true" style="color: #ff4d4d; border: none; background: transparent; cursor: pointer; display: flex; align-items: center; gap: 5px; font-weight: bold; padding: 6px;">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width: 18px; height: 18px;"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
            Excluir
          </button>
        ` : ""}
      </div>
      
      <div class="post-comments-area">
        <div id="${comentariosContainerId}" class="comments-list">
          <p class="comments-loading">Carregando comentários...</p>
        </div>

        <form id="${formComentarioId}" class="comment-form">
          <input type="text" class="comment-input" maxlength="1000" placeholder="Escreva um comentário monstruoso..." required>
          <button type="submit" class="comment-submit">Enviar</button>
        </form>
      </div>
    `;

    postArticle.querySelector(".btn-curtir").addEventListener("click", e=>toggleCurtida(e.currentTarget,post._id));
    postArticle.querySelector("[data-excluir]")?.addEventListener("click",()=>deletarPost(post._id));
    postArticle.querySelector(".comment-form").addEventListener("submit",e=>enviarComentario(e,post._id));
    const musica = urlSegura((post.musica_preview || "").split("|||")[0], "musica");
    if (musica && post.musica_preview.includes("|||")) postArticle.querySelector(".post-image").addEventListener("click", () => tocarPausarMusica(musica, `music-icon-${post._id}`));
    if (loggedId && post.autorId === loggedId) {
      const editar = document.createElement("button"); editar.type="button"; editar.className="post-action"; editar.textContent="Editar";
      editar.addEventListener("click", () => abrirEdicao(post)); postArticle.querySelector(".post-footer").insertBefore(editar, postArticle.querySelector("[data-excluir]"));
    }
    if (!loggedId) {const form=postArticle.querySelector(".comment-form");const a=document.createElement("a");a.href="./pages/login/login.html";a.textContent="Entre para comentar";form.replaceWith(a);}
    feedContainer.appendChild(postArticle);

    buscarComentariosDoPost(post._id, comentariosContainerId);
    aplicarAvatarAtual(post.autorAvatarUrl, avatarElementId);
  });
}

// Busca os comentários específicos de um post e renderiza na caixinha dele
async function buscarComentariosDoPost(postId, containerId) {
  const container = document.getElementById(containerId);
  if (!container) return;

  try {
    const resposta = await fetch(`${API_BASE}/avaliacoes/${postId}/comentarios`);
    const comentarios = await resposta.json();

    if (comentarios.length === 0) {
      container.innerHTML = `<p style="color: var(--text-muted); font-size: 13px; font-style: italic; margin: 0;">Nenhum comentário ainda. Seja o primeiro a mandar a real!</p>`;
      return;
    }

    container.innerHTML = ""; // Limpa o "Carregando..."

    comentarios.forEach(comentario => {
      if (!/^[a-f0-9]{24}$/i.test(comentario._id) || !/^[a-f0-9]{24}$/i.test(comentario.avaliacaoId)) return;
      const dataComentario = new Date(comentario.createdAt).toLocaleDateString("pt-BR", { hour: '2-digit', minute: '2-digit' });
      const iniciais = comentario.sujeito ? comentario.sujeito.substring(0, 2).toUpperCase() : "US";
      const avatarComentarioId = `avatar-comment-${comentario._id}`;

      const arrayLikes = comentario.likes || [];
      const jaCurtiu = !!loggedId && arrayLikes.includes(loggedId);
      const classeBotao = jaCurtiu ? 'btn-curtir-comentario curtido' : 'btn-curtir-comentario';
      const corIcone = jaCurtiu ? '#ff4d5a' : 'rgba(255,255,255,0.4)';
      const fillIcone = jaCurtiu ? '#ff4d5a' : 'none';
      const numLikes = arrayLikes.length;

      const podeExcluir = !!loggedId && (comentario.autorId === loggedId || userRole === "admin");
      const btnExcluirHtml = podeExcluir ? `
        <button class="comment-delete-button" title="Excluir">
          <svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="3 6 5 6 21 6"></polyline>
            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
          </svg>
          Excluir
        </button>
      ` : '';

      const divComentario = document.createElement("div");
      divComentario.className = "comment-card";

      divComentario.innerHTML = `
        <div class="comment-avatar post-avatar" id="${avatarComentarioId}" data-usuario="${escaparHTML(comentario.sujeito)}">
          ${escaparHTML(iniciais)}
        </div>

        <div class="comment-body">
          <div class="comment-header">
            <strong class="comment-author">
              <a href="./pages/perfil/perfil.html?id=${encodeURIComponent(comentario.autorId)}" class="comment-author-link">
                ${escaparHTML(comentario.sujeito)}
              </a>
            </strong>
            <span class="comment-date">${dataComentario}</span>
          </div>
          <p class="comment-text">${escaparHTML(comentario.texto)}</p>
        </div>

        <div class="comment-actions">
          <button class="${classeBotao} btn-curtir-comentario">
            <svg viewBox="0 0 24 24" fill="${fillIcone}" stroke="${corIcone}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width: 16px; height: 16px;">
              <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
            </svg>
            <span class="contador-likes-comentario">${numLikes}</span>
          </button>
          ${btnExcluirHtml}
        </div>
      `;
      divComentario.querySelector(".btn-curtir-comentario").addEventListener("click",e=>toggleCurtidaComentario(e.currentTarget,comentario._id));
      divComentario.querySelector(".comment-delete-button")?.addEventListener("click",()=>excluirComentario(comentario._id,comentario.avaliacaoId));
      container.appendChild(divComentario);
      aplicarAvatarAtual(comentario.autorAvatarUrl, avatarComentarioId);
    });
  } catch (erro) {
    container.innerHTML = `<p style="color: #ff4d4d; font-size: 12px;">Erro ao carregar comentários.</p>`;
  }
}

// Envia o novo comentário para o backend
async function enviarComentario(event, postId) {
  event.preventDefault();
  if (!exigirLogin()) return;
  const form = event.target;
  const input = form.querySelector('input');
  const texto = input.value.trim();

  if (!texto) return;

  try {
    const resposta = await fetch(`${API_BASE}/avaliacoes/${postId}/comentarios`, {
      method: "POST",
      headers: { 
        "Content-Type": "application/json",
        "CSRF-Token": csrfToken // 🛡️ CRACHÁ AQUI!
      },
      body: JSON.stringify({ texto }),
      credentials: "include"
    });

    if (resposta.ok) {
      input.value = ""; 
      buscarComentariosDoPost(postId, `container-comentarios-${postId}`);
    } else {
      const dados = await resposta.json();
      alert(dados.erro || "Falha ao enviar comentário.");
    }
  } catch (erro) {
    console.error("Erro ao comentar:", erro);
    alert("Erro de conexão com o servidor.");
  }
}

// ==========================================================================
// GERENCIADOR DE AVATARES FIXADO CONTRA FALLBACK CINZA
// ==========================================================================
async function resolverAvatarDoCardFeed(usuario, elementId) {
  const el = document.getElementById(elementId);
  if (!el) return;

  const cacheSessao = sessionStorage.getItem(`cache_avatar_${usuario}`);
  if (cacheSessao) {
    if (cacheSessao !== "none_found") {
      el.style.background = "none";
      el.style.backgroundColor = "#11161d";
      el.style.backgroundSize = "cover";
      el.style.backgroundPosition = "center";
      el.style.backgroundRepeat = "no-repeat";
      el.style.backgroundImage = `url("${urlSegura(cacheSessao,"imagem")}")`;
      el.textContent = "";
    } else {
      el.style.background = "linear-gradient(135deg,#00a844,#005c26)";
      el.style.backgroundImage = "none";
    }
    return;
  }

  if (cacheMemoriaAvatares[usuario]) {
    if (cacheMemoriaAvatares[usuario] === "buscando") return;

    if (cacheMemoriaAvatares[usuario] !== "none_found") {
      el.style.background = "none";
      el.style.backgroundColor = "#11161d";
      el.style.backgroundSize = "cover";
      el.style.backgroundPosition = "center";
      el.style.backgroundRepeat = "no-repeat";
      el.style.backgroundImage = `url("${urlSegura(cacheMemoriaAvatares[usuario],"imagem")}")`;
      el.textContent = "";
    } else {
      el.style.background = "linear-gradient(135deg,#00a844,#005c26)";
      el.style.backgroundImage = "none";
    }
    return;
  }

  try {
    cacheMemoriaAvatares[usuario] = "buscando";

    const url = `${API_BASE}/estatisticas?user=${encodeURIComponent(usuario)}`;
    const resposta = await fetch(url);
    const dados = await resposta.json();
    const urlFoto = dados.usuario?.avatarUrl || dados.avatarUrl;

    const atualizarTodosOsAvatares = (fotoUrl) => {
      const avatares = [...document.querySelectorAll(".post-avatar[data-usuario]")].filter(el => el.dataset.usuario === usuario);
      avatares.forEach(avatarEl => {
        if (fotoUrl) {
          avatarEl.style.background = "none";
          avatarEl.style.backgroundColor = "#11161d";
          avatarEl.style.backgroundSize = "cover";
          avatarEl.style.backgroundPosition = "center";
          avatarEl.style.backgroundRepeat = "no-repeat";
          avatarEl.style.backgroundImage = `url("${urlSegura(fotoUrl,"imagem")}")`;
          avatarEl.textContent = "";
        } else {
          avatarEl.style.background = "linear-gradient(135deg,#00a844,#005c26)";
          avatarEl.style.backgroundImage = "none";
        }
      });
    };

    if (urlFoto) {
      sessionStorage.setItem(`cache_avatar_${usuario}`, urlFoto);
      cacheMemoriaAvatares[usuario] = urlFoto;
      atualizarTodosOsAvatares(urlFoto);
    } else {
      sessionStorage.setItem(`cache_avatar_${usuario}`, "none_found");
      cacheMemoriaAvatares[usuario] = "none_found";
      atualizarTodosOsAvatares(null);
    }
  } catch (erro) {
    cacheMemoriaAvatares[usuario] = "none_found";
    el.style.background = "linear-gradient(135deg,#00a844,#005c26)";
    el.style.backgroundImage = "none";
  }
}

async function sincronizarCurtida(btn, caminho, seletor) {
  if (!exigirLogin() || btn.disabled) return;
  btn.disabled = true;
  try {
    const resposta = await fetch(`${API_BASE}/${caminho}/curtidas`, {method:"POST",credentials:"include",headers:{"Content-Type":"application/json","CSRF-Token":csrfToken},body:JSON.stringify({curtido:!btn.classList.contains("curtido")})});
    const dados=await resposta.json(); if(!resposta.ok)throw new Error(dados.erro);
    const curtido=dados.likes.includes(loggedId);btn.classList.toggle("curtido",curtido);btn.querySelector(seletor).textContent=dados.likes.length;
    const svg=btn.querySelector("svg");svg.style.fill=curtido?"#ff4d5a":"none";svg.style.stroke=curtido?"#ff4d5a":"currentColor";btn.style.color=curtido?"#ff4d5a":"var(--text-muted)";
  } catch(e){alert(e.message || "Não foi possível registrar a curtida.");}finally{btn.disabled=false;}
}
window.toggleCurtida=(btn,id)=>sincronizarCurtida(btn,`avaliacoes/${id}`,".contador-likes");
window.toggleCurtidaComentario=(btn,id)=>sincronizarCurtida(btn,`comentarios/${id}`,".contador-likes-comentario");
function abrirEdicao(post) {
  if(!exigirLogin() || post.autorId!==loggedId || document.getElementById("btnSubmit").disabled)return;
  const f=document.getElementById("formAvaliacao");f.reset();editandoId=post._id;
  f.elements.sujeito.value=loggedUser;f.elements.sabor.value=post.sabor;f.elements.valor.value=post.valor;f.elements.nota.value=post.nota;f.elements.valeu_a_pena.value=String(post.valeu_a_pena);f.elements.review.value=post.review||"";f.elements.musica_preview.value=post.musica_preview||"";
  document.getElementById("musicaSelecionada").textContent=(post.musica_preview||"").split("|||")[1]||"";
  document.getElementById("foto").required=false;document.getElementById("tituloRegistro").textContent="Editar avaliação";document.getElementById("btnSubmit").textContent="Salvar alterações";document.getElementById("modal-container").style.display="flex";document.body.style.overflow="hidden";
}

async function deletarPost(id) {
  if (!confirm("Tem certeza que quer apagar essa review, monstro?")) return;
  try {
    const resposta = await fetch(`${API_BASE}/avaliacoes/${id}`, {
      method: "DELETE",
      headers: {
        "Content-Type": "application/json",
        "CSRF-Token": csrfToken // 🛡️ CRACHÁ AQUI!
      },
      credentials: "include",
    });
    if (resposta.ok) { alert("Post excluído com sucesso!"); location.reload(); }
    else { const dados = await resposta.json(); alert(dados.erro || "Erro ao deletar."); }
  } catch (erro) { console.error("Erro no fetch:", erro); }
}

window.excluirComentario = async function (comentarioId, postId) {
  const confirmacao = confirm("Tem certeza que deseja apagar esse comentário?");
  if (!confirmacao) return;

  try {
    const resposta = await fetch(`${API_BASE}/comentarios/${comentarioId}`, {
      method: "DELETE",
      headers: {
        "Content-Type": "application/json",
        "CSRF-Token": csrfToken // 🛡️ CRACHÁ AQUI!
      },
      credentials: "include"
    });

    if (resposta.ok) {
      buscarComentariosDoPost(postId, `container-comentarios-${postId}`);
    } else {
      const dados = await resposta.json();
      alert(dados.erro || "Falha ao excluir o comentário.");
    }
  } catch (erro) {
    console.error("❌ Erro ao excluir comentário:", erro);
    alert("Erro de conexão com o servidor. Tente novamente.");
  }
};

async function carregarRanking() {
  const containerDesktop = document.getElementById("ranking-container");
  const containerMobile = document.getElementById("ranking-container-mobile");
  
  try {
    const respuesta = await fetch((API_BASE + "/ranking"));
    const ranking = await respuesta.json();
    
    if (containerDesktop) containerDesktop.innerHTML = "";
    if (containerMobile) containerMobile.innerHTML = "";
    
    if (ranking.length === 0) {
      const msgVazio = "<p style='text-align: center; color: #888;'>Nenhuma latinha registrada ainda.</p>";
      if (containerDesktop) containerDesktop.innerHTML = msgVazio;
      if (containerMobile) containerMobile.innerHTML = msgVazio;
      return;
    }
    
    ranking.forEach((usuario, index) => {
      let iconePosicao = `${index + 1}`;
      let classePodio = "";
      if (index === 0) classePodio = "rank-1";
      else if (index === 1) classePodio = "rank-2";
      else if (index === 2) classePodio = "rank-3";

      const htmlLinha = `
        <div class="rank-info">
          <span class="rank-posicao">${iconePosicao}</span>
          <a class="rank-nome" href="./pages/perfil/perfil.html?id=${encodeURIComponent(usuario.autorId)}" style="font-family: 'Nova Square';">${escaparHTML(usuario._id)}</a>
        </div>
        <div class="rank-latinhas">
          ${escaparHTML(usuario.totalLatinhas)} 
          <img src="./src/img/monstrinho.png" class="rank-monster" alt="">
        </div>
      `;

      if (containerDesktop) {
        const linhaDesk = document.createElement("div");
        linhaDesk.className = `ranking-item ${classePodio}`;
        linhaDesk.innerHTML = htmlLinha;
        containerDesktop.appendChild(linhaDesk);
      }

      if (containerMobile) {
        const linhaMob = document.createElement("div");
        linhaMob.className = `ranking-item ${classePodio}`;
        linhaMob.innerHTML = htmlLinha;
        containerMobile.appendChild(linhaMob);
      }
    });
  } catch (erro) { 
    const msgErro = "<p style='text-align: center; color: #ff3333;'>Erro ao carregar o ranking.</p>";
    if (containerDesktop) containerDesktop.innerHTML = msgErro;
    if (containerMobile) containerMobile.innerHTML = msgErro;
    console.error(erro); 
  }
}

// Inicialização segura dos elementos do modal "Sobre"
const modal = document.getElementById("modalSobre");
const span = document.getElementById("fecharModal");
const btnHamSobre = document.getElementById("sobreProjetoBtnHam");

if (btnHamSobre && modal) {
  btnHamSobre.onclick = function () {
    modal.style.display = "block";
    document.body.style.overflow = "hidden";
  }
}

if (span && modal) {
  span.onclick = function () {
    modal.style.display = "none";
    document.body.style.overflow = "";
  }
}

window.onclick = function (event) {
  if (modal && event.target == modal) {
    modal.style.display = "none";
    document.body.style.overflow = "";
  }
}

// ==========================================================================
// SCROLL INFINITO (INTERSECTION OBSERVER)
// ==========================================================================
function iniciarScroll() {
  const sentinela = document.getElementById("sentinela-scroll");
  const msgFimFeed = document.getElementById("msg-fim-feed");

  if (!sentinela) return;

  const observer = new IntersectionObserver((entries) => {
    if (feedPronto && entries[0].isIntersecting && !carregandoPosts) {
      if (temMaisPosts) {
        carregarFeed(false);
      } else {
        if (msgFimFeed) msgFimFeed.style.display = "block";
        observer.unobserve(sentinela);
      }
    }
  }, {
    root: null,
    rootMargin: "100px", 
    threshold: 0.1
  });

  feedObserver = observer;
  observer.observe(sentinela);
}

// ==========================================
// CONTROLE DO MODAL DE RANKING NO MOBILE
// ==========================================
document.addEventListener("DOMContentLoaded", () => {
  const modalRankingMob = document.getElementById("modalRankingMobile");
  const btnRankingMob = document.getElementById("btn-ranking-mobile");
  const fecharRankingMob = document.getElementById("fecharModalRanking");
  const navLinks = document.querySelector('.nav-links');

  if (btnRankingMob && modalRankingMob) {
    btnRankingMob.addEventListener("click", () => {
      modalRankingMob.style.display = "flex";
      document.body.style.overflow = "hidden";
      
      if (navLinks && navLinks.classList.contains('open')) {
        navLinks.classList.remove('open');
      }
    });
  }

  if (fecharRankingMob && modalRankingMob) {
    fecharRankingMob.addEventListener("click", () => {
      modalRankingMob.style.display = "none";
      document.body.style.overflow = "";
    });
  }

  window.addEventListener("click", (event) => {
    if (modalRankingMob && event.target === modalRankingMob) {
      modalRankingMob.style.display = "none";
      document.body.style.overflow = "";
    }
  });
});

// ==========================================
// BUSCA DE MÚSICA
// ==========================================
document.addEventListener("DOMContentLoaded", () => {
  const inputBusca = document.getElementById("buscaDeezer");
  const divResultados = document.getElementById("resultadosDeezer");
  const inputHidden = document.getElementById("musicaPreviewUrl");
  const divSelecionada = document.getElementById("musicaSelecionada");
  let timeoutBusca;

  if (inputBusca) {
    inputBusca.addEventListener("input", (e) => {
      clearTimeout(timeoutBusca);
      const query = e.target.value.trim();

      if (query.length < 3) { divResultados.innerHTML = ""; return; }

      timeoutBusca = setTimeout(async () => {
        divResultados.innerHTML = "<span style='color: var(--text-muted); font-size: 0.85rem;'>Buscando na Apple Music... 🎧</span>";
        try {
          const resposta = await fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(query)}&entity=song&limit=5`);
          const dadosApi = await resposta.json();

          divResultados.innerHTML = "";
          
          if (!dadosApi.results || dadosApi.results.length === 0) {
            divResultados.innerHTML = "<span style='color: #ff4d4d; font-size: 0.85rem;'>Nenhuma música encontrada.</span>";
            return;
          }

          const musicas = dadosApi.results;

          musicas.forEach(musica => {
            if (!urlSegura(musica.previewUrl,"musica")) return;

            const item = document.createElement("div");
            item.textContent = `🎵 ${musica.trackName} - ${musica.artistName}`;
            item.style.cssText = "padding: 8px; background: rgba(0,255,102,0.1); border: 1px solid var(--monster-green); border-radius: 6px; cursor: pointer; font-size: 0.85rem; color: #fff;";
            
            item.addEventListener("click", () => {
              inputHidden.value = `${musica.previewUrl}|||${musica.trackName} - ${musica.artistName}`;
              divSelecionada.textContent = `✅ Selecionada: ${musica.trackName}`;
              divResultados.innerHTML = "";
              inputBusca.value = ""; 
            });
            divResultados.appendChild(item);
          });
        } catch (erro) {
          console.error("Erro na busca da Apple:", erro);
          divResultados.innerHTML = "<span style='color: #ff4d4d; font-size: 0.85rem;'>Erro na busca. Olhe o Console (F12).</span>";
        }
      }, 500);
    });
  }
});

// ==========================================
// PLAYER INVISÍVEL ESTILO INSTAGRAM
// ==========================================
let audioDeezer = null;
window.tocarPausarMusica = function(url, iconId) {
  const icone = document.getElementById(iconId);

  if (audioDeezer && audioDeezer.src === url) {
    if (!audioDeezer.paused) {
      audioDeezer.pause();
      icone.style.animation = "none";
    } else {
      audioDeezer.play();
      icone.style.animation = "pulse 2s infinite";
    }
    return;
  }

  if (audioDeezer) {
    audioDeezer.pause();
    document.querySelectorAll('.icone-musica-feed').forEach(el => el.style.animation = 'none');
  }

  audioDeezer = new Audio(url);
  audioDeezer.volume = 0.4;
  audioDeezer.play();
  icone.style.animation = "pulse 2s infinite";

  audioDeezer.onended = () => { icone.style.animation = "none"; };
};
function aplicarAvatarAtual(url,id){const el=document.getElementById(id),segura=urlSegura(url,"imagem");if(el&&segura){el.style.backgroundImage=`url("${segura}")`;el.style.backgroundSize="cover";el.style.backgroundPosition="center";el.textContent="";}}

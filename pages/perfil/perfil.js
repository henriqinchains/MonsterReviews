// Lógica do Menu Hambúrguer Mobile
const btnHamburguer = document.getElementById('btnHamburguer');
const navLinks = document.querySelector('.nav-links');

if (btnHamburguer && navLinks) {
  btnHamburguer.addEventListener('click', () => {
    navLinks.classList.toggle('open');
  });
}

// ==========================================================================
// CONFIGURAÇÕES, CACHE IMEDIATO E GERENCIAMENTO DE AVATARES
// ==========================================================================

let usuarioLogado = "";
let emailLogado = "";
let targetUser = "";
let targetId = "";
let sessaoPerfil = null;
let isMeuPerfil = false;
let csrfToken = ""; // 🛡️ NOSSA VARIÁVEL GLOBAL DO CSRF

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

document.addEventListener("DOMContentLoaded", async () => {
  await obterCsrfToken(); // 🛡️ BUSCA O CRACHÁ ASSIM QUE A PÁGINA CARREGA

  const loggedUserEmailEl = document.getElementById("loggedEmail");
  const loggedUserEl = document.getElementById("loggedUser");

  if (loggedUserEmailEl && emailLogado) {
    loggedUserEmailEl.textContent = emailLogado;
  }

  if (loggedUserEl && usuarioLogado) {
    loggedUserEl.textContent = usuarioLogado;
  }

  const avatarNav = document.querySelector("#navUser .user-avatar");
  if (avatarNav && usuarioLogado) {
    const avatarSalvo = sessionStorage.getItem(`cache_avatar_${usuarioLogado}`);
    if (avatarSalvo) {
      avatarNav.style.background = "none";
      avatarNav.style.backgroundColor = "#11161d";
      avatarNav.style.backgroundSize = "cover";
      avatarNav.style.backgroundPosition = "center";
      avatarNav.style.backgroundRepeat = "no-repeat";
      avatarNav.style.backgroundImage = `url("${urlSegura(avatarSalvo,"imagem")}")`;
      avatarNav.textContent = "";
    } else {
      avatarNav.style.backgroundImage = "none";
      avatarNav.textContent = usuarioLogado.substring(0, 2).toUpperCase();
    }
  }
});

// Executa o cache imediatamente para evitar a piscada visual


function aplicarCacheImediato() {
  isMeuPerfil = !!sessaoPerfil && String(sessaoPerfil.id) === targetId;
  const linkMeuPerfil = document.getElementById('navMeuPerfil');
  if (linkMeuPerfil) {
    linkMeuPerfil.href = sessaoPerfil ? './perfil.html' : '../login/login.html';
    linkMeuPerfil.classList.toggle('active', isMeuPerfil);
    if (isMeuPerfil) linkMeuPerfil.setAttribute('aria-current', 'page');
    else linkMeuPerfil.removeAttribute('aria-current');
  }

  {
    const profileNameEl = document.getElementById("profileNameDisplay");
    const loggedUserEl = document.getElementById("loggedUser");

    const avatarBox = document.getElementById('avatarPerfilBox');
    const inputFoto = document.getElementById('inputNovaFoto');
    const overlayEditar = document.getElementById('overlayEditarFoto');

    if (profileNameEl) profileNameEl.textContent = targetUser || "Carregando...";
    if (loggedUserEl) loggedUserEl.textContent = usuarioLogado;
  
    if (!isMeuPerfil) {
      if (overlayEditar) overlayEditar.remove();


      const statsIds = ["userTotalLatas", "userGasto", "userMediaPreco", "userMedia", "userSaborFav"];
      statsIds.forEach(id => {
        const el = document.getElementById(id);
        if (el) el.textContent = "...";
      });

    } else {

      // 1. Libera o hover e a mãozinha do mouse
      if (avatarBox) avatarBox.classList.add('avatar-editavel');
      
      // 2. Faz o clique na bolinha acionar o input invisível
      if (avatarBox && inputFoto && isMeuPerfil) {
        avatarBox.addEventListener('click', () => {
          inputFoto.click();
        });
      }

      // 3. Captura quando o usuário escolhe a foto e FAZ O UPLOAD
      if (inputFoto && isMeuPerfil) {
        inputFoto.addEventListener('change', async (event) => {
          const arquivo = event.target.files[0];
          
          if (arquivo) {
            console.log("Arquivo selecionado, iniciando upload...");
            
            if (overlayEditar) overlayEditar.innerHTML = "⏳";
            
            const formData = new FormData();
            formData.append("nome", usuarioLogado); // Pega do cache global
            formData.append("fotoPerfil", arquivo);

            try {
              const resposta = await fetch((API_BASE + "/usuarios/avatar"), {
                method: "POST",
                headers: {
                  "CSRF-Token": csrfToken // 🛡️ INJEÇÃO DO CRACHÁ CSRF NO UPLOAD DO AVATAR
                },
                body: formData,
                credentials: "include",
              });

              const dados = await resposta.json();
              
              if (resposta.ok) {
                sessionStorage.setItem(`cache_avatar_${usuarioLogado}`, dados.avatarUrl);
                atualizarAvatarPerfil(dados.avatarUrl);
                atualizarAvatarNavbar();
              } else {
                alert("Erro ao salvar a foto: " + dados.erro);
              }
            } catch (erro) {
              console.error("Erro no envio do upload:", erro);
              alert("Falha na conexão com o servidor.");
            } finally {
              // Volta o ícone normal da câmera
              if (overlayEditar) overlayEditar.innerHTML = "📷";
            }
          }
        });
      }

    }
  }

  carregarRanking();
}

// ==========================================================================
// FUNÇÕES GERENCIADORAS DE AVATARES (ALINHAMENTO BLINDADO REPLICADO DO FEED)
// ==========================================================================

function atualizarAvatarPerfil(source) {
  const avatarBox = document.getElementById("avatarPerfilBox");
  if (!avatarBox) return;

  const overlay = document.getElementById("overlayEditarFoto");

  if (source) {
    avatarBox.style.background = "none";
    avatarBox.style.backgroundColor = "#1f2833";
    avatarBox.style.backgroundSize = "cover";
    avatarBox.style.backgroundPosition = "center";
    avatarBox.style.backgroundRepeat = "no-repeat";
    avatarBox.style.backgroundImage = `url("${urlSegura(source,"imagem")}")`;
    
    avatarBox.innerHTML = "";
    if (overlay) avatarBox.appendChild(overlay);

  } else {
    const iniciaisTarget = targetUser ? targetUser.substring(0, 2).toUpperCase() : "US";
    avatarBox.style.background = "linear-gradient(135deg,#e74c3c,#c0392b)";
    avatarBox.style.backgroundImage = "none";
    avatarBox.textContent = iniciaisTarget;
    if (overlay) avatarBox.appendChild(overlay);
  }
}

function atualizarAvatarNavbar() {
  const avatarNav = document.querySelector("#navUser .user-avatar");
  if (!avatarNav) return;

  const meuAvatarNavbar = sessionStorage.getItem(`cache_avatar_${usuarioLogado}`);
  if (meuAvatarNavbar) {
    // ⚡ Blindagem aplicada na bolinha da navbar dentro do perfil
    avatarNav.style.background = "none";
    avatarNav.style.backgroundColor = "#11161d";
    avatarNav.style.backgroundSize = "cover";
    avatarNav.style.backgroundPosition = "center";
    avatarNav.style.backgroundRepeat = "no-repeat";
    avatarNav.style.backgroundImage = `url("${urlSegura(meuAvatarNavbar,"imagem")}")`;
    avatarNav.textContent = "";
  } else {
    const iniciaisLogado = usuarioLogado ? usuarioLogado.substring(0, 2).toUpperCase() : "US";
    avatarNav.textContent = iniciaisLogado;
    avatarNav.style.backgroundImage = "none";
  }
}

// ==========================================================================
// CONTROLE E VALIDAÇÃO DE SESSÃO
// ==========================================================================

async function verificarSessaoPerfil() {
  try {
    const resposta = await fetch(API_BASE + "/auth/me", {credentials:"include"});
    if (resposta.ok) {
      sessaoPerfil = await resposta.json();
      usuarioLogado = sessaoPerfil.login;
      emailLogado = sessaoPerfil.email || "";
      sessionStorage.setItem("cache_usuario",usuarioLogado);
      sessionStorage.setItem("cache_email",emailLogado);
      if(sessaoPerfil.avatarUrl)sessionStorage.setItem(`cache_avatar_${usuarioLogado}`,sessaoPerfil.avatarUrl);
    } else if(resposta.status === 401) {
      document.getElementById("navUser").style.display="none";
      document.getElementById("entrarVisitante").hidden=false;
      sessionStorage.removeItem("cache_usuario");sessionStorage.removeItem("cache_email");
    } else throw new Error("Não foi possível verificar a sessão.");
    const params=new URLSearchParams(location.search);
    const id=params.get("id"), nome=params.get("user");
    if(!id&&!nome&&!sessaoPerfil){location.replace("../login/login.html");return;}
    const consulta=id?`id=${encodeURIComponent(id)}`:nome?`user=${encodeURIComponent(nome)}`:`id=${encodeURIComponent(sessaoPerfil.id)}`;
    const r=await fetch(`${API_BASE}/estatisticas?${consulta}`);
    const dados=await r.json();
    if(!r.ok||!dados.usuario?.id)throw new Error(dados.erro||"Perfil não encontrado.");
    targetUser=dados.usuario.nome;targetId=String(dados.usuario.id);
    // Canonicaliza links antigos quando ainda resolvem um nome existente.
    if(params.has("user"))history.replaceState(null,"",`?id=${encodeURIComponent(targetId)}`);
    aplicarCacheImediato();
    inicializarStructurePerfil(dados);
  }catch(erro){console.error(erro);document.getElementById("profileNameDisplay").textContent=erro.message||"Não foi possível carregar o perfil.";}
}

// Inicializa a checagem com o servidor
verificarSessaoPerfil();

function inicializarStructurePerfil(dados) {
  document.getElementById("profileNameDisplay").textContent = targetUser;
  document.getElementById("loggedUser").textContent = usuarioLogado;

  // ⚡ CORREÇÃO: Garante que injeta o e-mail no local correto se o DOM demorar
  const loggedUserEmailEl = document.getElementById("loggedEmail");
  if (loggedUserEmailEl && emailLogado) {
    loggedUserEmailEl.textContent = emailLogado;
  }
  if (usuarioLogado) atualizarAvatarNavbar();
  carregarEstatisticas(targetUser,dados);
  window.iniciarTimelinePerfil({id:targetId,nome:targetUser,sessao:sessaoPerfil});
  if(isMeuPerfil) prepararTrocaNome();
}

// ==========================================================================
// BUSCA DE ESTATÍSTICAS E SINCRONIZAÇÃO DE DADOS EM TEMPO REAL
// ==========================================================================
async function carregarEstatisticas(target, dados) {
  try {


    const urlFotoReal = dados.usuario?.avatarUrl || dados.avatarUrl;

    if (urlFotoReal) {
      sessionStorage.setItem(`cache_avatar_${target}`, urlFotoReal);
      if (target === usuarioLogado) {
        sessionStorage.setItem(`cache_avatar_${usuarioLogado}`, urlFotoReal);
      }
      atualizarAvatarPerfil(urlFotoReal);
    } else {
      sessionStorage.removeItem(`cache_avatar_${target}`);
      if (target === usuarioLogado) {
        sessionStorage.removeItem(`cache_avatar_${usuarioLogado}`);
      }
      atualizarAvatarPerfil(null);
    }


    // Alimenta os dados específicos do usuário
    const total = Number(dados.usuario.totalLatas) || 0;
    const gasto = Number(dados.usuario.totalGasto) || 0;
    const moeda = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
    document.getElementById("userTotalLatas").textContent = total;
    document.getElementById("userGasto").textContent = moeda.format(gasto);
    document.getElementById("userMediaPreco").textContent = total > 0 ? moeda.format(gasto / total) : "—";
    document.getElementById("userMedia").textContent = total > 0 ? Number(dados.usuario.mediaNotas || 0).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : "—";
    document.getElementById("userSaborFav").textContent = dados.usuario.saborFavorito || "—";

  } catch (erro) {
    console.error("Erro ao carregar estatísticas:", erro);
  }
}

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
          <a class="rank-nome" href="./perfil.html?id=${encodeURIComponent(usuario.autorId)}" style="font-family: 'Nova Square';">${escaparHTML(usuario._id)}</a>
        </div>
        <div class="rank-latinhas">${escaparHTML(usuario.totalLatinhas)} <img class="rank-monster" src="../../src/img/Cute-Monster.png" alt=""></div>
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
      document.body.style.overflow = "hidden"; // 🔒 Trava a tela de fundo
      
      if (navLinks && navLinks.classList.contains('open')) {
        navLinks.classList.remove('open');
      }
    });
  }

  if (fecharRankingMob && modalRankingMob) {
    fecharRankingMob.addEventListener("click", () => {
      modalRankingMob.style.display = "none";
      document.body.style.overflow = ""; // 🔓 Destrava a tela
    });
  }

  window.addEventListener("click", (event) => {
    if (modalRankingMob && event.target === modalRankingMob) {
      modalRankingMob.style.display = "none";
      document.body.style.overflow = ""; // 🔓 Destrava a tela
    }
  });
});

// ==========================================================================
// CONTROLE DO DROPDOWN DO PERFIL (MENU SUPERIOR)
// ==========================================================================
function toggleDropdown() {
  const nu = document.getElementById("navUser");
  if (nu) nu.classList.toggle("open");
}

document.addEventListener("click", (e) => {
  const nu = document.getElementById("navUser");
  if (nu && !nu.contains(e.target)) nu.classList.remove("open");
});

const modal = document.getElementById("modalSobre");
const span = document.getElementById("fecharModal");
const btnHamSobre = document.getElementById("sobreProjetoBtnHam");

// Quando clica no botão do Nav, abre
if (btnHamSobre && modal) {
  btnHamSobre.onclick = function() {
    modal.style.display = "block";
  }
}

// Quando clica no X, fecha
if (span && modal) {
  span.onclick = function() {
    modal.style.display = "none";
  }
}

// Se o cara clicar fora da caixinha (no fundo escuro), fecha
window.onclick = function(event) {
  if (modal && event.target == modal) {
    modal.style.display = "none";
  }
}
function prepararTrocaNome(){
  const btn=document.getElementById('btnEditarNome'), form=document.getElementById('formNomePerfil'), input=document.getElementById('novoNomePerfil'), status=document.getElementById('statusNomePerfil');
  btn.hidden=false;
  btn.onclick=()=>{form.hidden=false;input.value=targetUser;status.textContent='';input.focus();};
  document.getElementById('cancelarNomePerfil').onclick=()=>{form.hidden=true;};
  form.onsubmit=async e=>{e.preventDefault();const nome=input.value.trim();if(!nome||nome===targetUser){form.hidden=true;return;}
    const salvar=form.querySelector('[type=submit]');salvar.disabled=true;status.textContent='Salvando...';
    try {await obterCsrfToken();const r=await fetch(API_BASE+'/usuarios/nome',{method:'PUT',credentials:'include',headers:{'Content-Type':'application/json','CSRF-Token':csrfToken},body:JSON.stringify({nome})});const dados=await r.json();if(!r.ok)throw new Error(dados.erro||'Não foi possível alterar o nome.');sessionStorage.removeItem(`cache_avatar_${targetUser}`);sessionStorage.setItem('cache_usuario',dados.nome);location.replace(`?id=${encodeURIComponent(targetId)}`);}
    catch(e){status.textContent=e.message;}finally{salvar.disabled=false;}
  };
}

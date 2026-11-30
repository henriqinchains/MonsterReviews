// Timeline de perfil: reaproveita a marcação e as interações da timeline original.
(() => {
'use strict';
let loggedId='', loggedUser='', userRole='user', perfilId='', csrfToken='', editandoId=null;
let pagina=1, carregando=false, hasMore=true, fixadaAtual=null, geracao=0, salvandoPin=false;
const el=id=>document.getElementById(id);
function exigirLogin(){if(loggedId)return true;location.href='../login/login.html';return false;}
function aplicarAvatar(id, url){const e=el(id), segura=urlSegura(url,'imagem');if(e&&segura){e.style.backgroundImage=`url("${segura}")`;e.style.backgroundSize='cover';e.style.backgroundPosition='center';e.textContent='';}}
async function atualizarCsrf(){const r=await fetch(API_BASE+'/token-seguranca',{credentials:'include'});if(!r.ok)throw new Error('Falha ao preparar sessão.');csrfToken=(await r.json()).token;}
window.iniciarTimelinePerfil=async ({id,nome,sessao})=>{
  perfilId=String(id);loggedId=String(sessao?.id||'');loggedUser=sessao?.login||'';userRole=sessao?.cargo||'user';
  el('perfil-timeline').hidden=false;
  try{if(loggedId)await atualizarCsrf();await carregarPagina(true);}catch(e){el('perfil-feed-status').textContent=e.message;}
};
async function carregarPagina(reset=false){
  if(reset){geracao++;pagina=1;hasMore=true;carregando=false;fixadaAtual=null;el('perfil-feed').replaceChildren();el('perfil-fixada-feed').replaceChildren();el('perfil-fixada').hidden=true;}
  if(carregando||!hasMore)return;
  const g=geracao;carregando=true;el('perfil-mais').hidden=true;el('perfil-feed-status').textContent='Carregando reviews...';
  try{
    const r=await fetch(`${API_BASE}/usuarios/${encodeURIComponent(perfilId)}/avaliacoes?page=${pagina}`);const d=await r.json();if(!r.ok)throw new Error(d.erro||'Não foi possível carregar as reviews.');if(g!==geracao)return;
    if(pagina>1 && (d.fixadaId||null)!==fixadaAtual){await carregarPagina(true);return;}
    if(pagina===1){
      fixadaAtual=d.fixadaId||null;
      const secao=el('perfil-fixada'), feed=el('perfil-fixada-feed');
      if(d.fixada){
        secao.hidden=false;
        renderizarPosts([d.fixada],feed,true);
      }else if(loggedId && loggedId===perfilId){
        const vazio=document.createElement('article');
        vazio.className='post-card perfil-fixada-vazia';
        vazio.innerHTML='<svg viewBox="0 0 24 24" width="38" height="38" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 3l5 5-3 1-3 5v3H7l-1-1 2-4 5-3zM10 16l-6 6"/></svg><h4>Nenhuma review fixada</h4><p>Desça até sua timeline e clique no alfinete de uma review para fixá-la aqui.</p>';
        feed.replaceChildren(vazio);
        secao.hidden=false;
      }else{
        secao.hidden=true;
      }
    }
    if(d.avaliacoes.length)renderizarPosts(d.avaliacoes,el('perfil-feed'));
    el('perfil-feed-status').textContent=pagina===1&&!d.avaliacoes.length?(d.fixada?'Nenhuma outra review publicada.':'Nenhuma review publicada ainda.'):'';
    pagina++;hasMore=d.hasMore;
  }catch(e){if(g===geracao){el('perfil-feed-status').textContent=e.message;}}
  finally{if(g===geracao){carregando=false;el('perfil-mais').hidden=!hasMore;}}
}
async function fixarReview(id,botao){
  if(salvandoPin||!exigirLogin()||loggedId!==perfilId)return;salvandoPin=true;botao.disabled=true;
  try{await atualizarCsrf();const r=await fetch(API_BASE+'/usuarios/fixada',{method:'PUT',credentials:'include',headers:{'Content-Type':'application/json','CSRF-Token':csrfToken},body:JSON.stringify({avaliacaoId:id})});const d=await r.json();if(!r.ok)throw new Error(d.erro||'Não foi possível fixar a review.');if(audioDeezer)audioDeezer.pause();await carregarPagina(true);if(id)el('perfil-fixada').scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});}
  catch(e){alert(e.message);}finally{salvandoPin=false;botao.disabled=false;}
}
el('perfil-mais').onclick=()=>carregarPagina();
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

function renderizarPosts(dadosRecebidos, feedContainer, fixada = false) {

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
    feedContainer.innerHTML = "<p style='text-align: center; color: #8b9bb4; padding: 20px;'>Nenhuma avaliação postada ainda. Seja o primeiro!</p>";
    return;
  }
  
  arrayAvaliacoes.forEach((post) => {
    if (!/^[a-f0-9]{24}$/i.test(post._id) || el(`avatar-feed-${post._id}`)) return;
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
            <a href="./perfil.html?id=${encodeURIComponent(post.autorId)}" style="color: inherit; text-decoration: none; font-family: 'Nova Square'" onmouseover="this.style.textDecoration='underline'" onmouseout="this.style.textDecoration='none'">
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
    if (!loggedId) {const form=postArticle.querySelector(".comment-form");const a=document.createElement("a");a.href="../login/login.html";a.textContent="Entre para comentar";form.replaceWith(a);}
    if (loggedId && loggedId === perfilId && String(post.autorId) === loggedId) {
      const pin=document.createElement('button');pin.type='button';pin.className='perfil-pin'+(fixada?' ativo':'');
      pin.setAttribute('aria-label',fixada?'Desafixar review':'Fixar review');pin.title=fixada?'Desafixar review':'Fixar review';pin.setAttribute('aria-pressed',String(fixada));
      pin.innerHTML='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 3l5 5-4 2-2 6-3 1-5-5 1-3 6-2zM9 15l-6 6"/></svg>';
      pin.onclick=()=>fixarReview(fixada?null:post._id,pin);postArticle.querySelector('.post-head').appendChild(pin);
    }
    feedContainer.appendChild(postArticle);

    buscarComentariosDoPost(post._id, comentariosContainerId);
    aplicarAvatar(avatarElementId,post.autorAvatarUrl);
  });
}

async function buscarComentariosDoPost(postId, containerId) {
  const container = document.getElementById(containerId);
  if (!container) return;

  try {
    const resposta = await fetch(`${API_BASE}/avaliacoes/${postId}/comentarios`);
    if(!resposta.ok)throw new Error("Comentários indisponíveis.");
    const comentarios = await resposta.json();

    if (comentarios.length === 0) {
      container.innerHTML = `<p style="color: #555; font-size: 13px; font-style: italic; margin: 0;">Nenhum comentário ainda. Seja o primeiro a mandar a real!</p>`;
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
              <a href="./perfil.html?id=${encodeURIComponent(comentario.autorId)}" class="comment-author-link">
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
      aplicarAvatar(avatarComentarioId,comentario.autorAvatarUrl);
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
const toggleCurtida=(btn,id)=>sincronizarCurtida(btn,`avaliacoes/${id}`,".contador-likes");
const toggleCurtidaComentario=(btn,id)=>sincronizarCurtida(btn,`comentarios/${id}`,".contador-likes-comentario");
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

const excluirComentario = async function (comentarioId, postId) {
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


// O mesmo formulário de edição da home, sem alterar a timeline principal.
const form=el('formAvaliacao');const submit=el('btnSubmit');
listaSabores.forEach(s=>{const o=document.createElement('option');o.value=s;el('listaSaboresModal').appendChild(o);});
function fecharModal(){if(submit.disabled)return;el('modal-container').style.display='none';document.body.style.overflow='';form.reset();editandoId=null;el('resultadosDeezer').replaceChildren();el('musicaSelecionada').textContent='';}
el('btn-fechar-modal').onclick=fecharModal;
el('modal-container').addEventListener('click',e=>{if(e.target===el('modal-container'))fecharModal();});
form.onsubmit=async e=>{
  e.preventDefault();if(!editandoId||!exigirLogin()||submit.disabled)return;submit.disabled=true;submit.textContent='Salvando...';
  try{await atualizarCsrf();const data=new FormData(form);const arquivo=el('foto').files[0];if(!arquivo)data.delete('foto');else if(arquivo.size>5*1024*1024)throw new Error('Escolha uma foto de até 5 MB.');else {const blob=await convertWebp('foto');if(blob)data.set('foto',blob,'imagem.webp');}
    const r=await fetch(`${API_BASE}/avaliacoes/${editandoId}`,{method:'PUT',credentials:'include',headers:{'CSRF-Token':csrfToken},body:data});const d=await r.json();if(!r.ok)throw new Error(d.erro||'Falha ao salvar.');location.reload();
  }catch(e){alert(e.message);}finally{submit.disabled=false;submit.textContent='Salvar alterações';}
};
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
        divResultados.innerHTML = "<span style='color: #8b9bb4; font-size: 0.85rem;'>Buscando na Apple Music... 🎧</span>";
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
function tocarPausarMusica(url, iconId) {
  const icone = document.getElementById(iconId);

  if (audioDeezer && audioDeezer.src === url) {
    if (!audioDeezer.paused) {
      audioDeezer.pause();
      if(icone) icone.style.animation = "none";
    } else {
      audioDeezer.play().catch(()=>{});
      if(icone) icone.style.animation = "pulse 2s infinite";
    }
    return;
  }

  if (audioDeezer) {
    audioDeezer.pause();
    document.querySelectorAll('.icone-musica-feed').forEach(el => el.style.animation = 'none');
  }

  audioDeezer = new Audio(url);
  audioDeezer.volume = 0.4;
  audioDeezer.play().catch(()=>{});
  if(icone) icone.style.animation = "pulse 2s infinite";

  audioDeezer.onended = () => { if(icone) icone.style.animation = "none"; };
};
})();

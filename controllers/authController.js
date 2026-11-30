const bcrypt = require('bcrypt');
const Usuario = require('../models/Usuario');
const { Resend } = require('resend');
const { emitir, verificar, pin, hashPin, desafio } = require('../middlewares/tokens');
const { cookies } = require('../middlewares/seguranca');
const texto = (s,max) => typeof s==='string' && s.trim().length>0 && s.length<=max;
const emailValido = s => texto(s,254) && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
const versao = u => u.tokenVersion || 0;
const erro = (res,status,msg)=>res.status(status).json({erro:msg});
// Os limites do bcrypt continuam sendo aplicados no servidor, sem expor detalhes técnicos na interface.
function mensagemSenha(s) {
  if (typeof s !== 'string' || s.length < 8) return 'A senha deve ter pelo menos 8 caracteres.';
  if (Buffer.byteLength(s) > 72) return 'Sua senha é muito longa. Escolha uma senha mais curta.';
  return null;
}
async function enviar(u,codigo,tipo) {
  const modelos = {
    cadastro: {
      subject: '🎉 Verifique sua conta - Monster Reviews',
      html: `
        <div style="background-color: #121212; color: #fff; padding: 20px; text-align: center;">
            <h2 style="color: #00ff66;">Bem-vindo, monstro!</h2>
            <p>Para ativar sua conta e fazer o primeiro login, digite o código abaixo:</p>
            <h1 style="background-color: #222; padding: 15px; letter-spacing: 5px; color: #00ff66;">${codigo}</h1>
            <p style="color: #aaa; font-size: 12px;">Válido por 5 minutos.</p>
        </div>
      `
    },
    login: {
      subject: '🔒 Código de Acesso - Monster Reviews',
      html: `
        <div style="background-color: #121212; color: #fff; padding: 20px; text-align: center;">
            <h2 style="color: #00ff66;">Toma teu código geladinho, monstro!</h2>
            <p>Seu código para logar no Monster Reviews é:</p>
            <h1 style="background-color: #222; padding: 15px; letter-spacing: 5px; color: #00ff66;">${codigo}</h1>
            <p style="color: #aaa; font-size: 12px;">Válido por 5 minutos.</p>
        </div>
      `
    },
    recuperacao: {
      subject: 'Monster Reviews - Seu Código de Recuperação',
      html: `
        <div style="font-family: Arial, sans-serif; background-color: #121212; color: #fff; padding: 20px; border-radius: 8px; text-align: center;">
            <h2 style="color: #00ff66;">Eae monstro!</h2>
            <p>Aqui está o seu código (não tão gelado) para criar uma nova senha:</p>
            <h1 style="background-color: #222; padding: 15px; letter-spacing: 5px; color: #00ff66; border-radius: 8px;">${codigo}</h1>
            <p style="color: #aaa; font-size: 12px;">Este código expira em 15 minutos.</p>
        </div>
      `
    },
  };
  const resend=new Resend(process.env.RESEND_API_KEY);
  const r=await resend.emails.send({
    from:'nao-responda@monstereviews.com.br', to:u.email,
    ...modelos[tipo],
    text:`Seu código é ${codigo}. Válido por ${tipo==='recuperacao'?15:5} minutos.`
  });
  if(r.error) throw new Error('Falha no envio do e-mail');
}
const campos = tipo => tipo==='2fa'?{hash:'codigo2FA',exp:'expiracao2FA',des:'desafio2FA',tent:'tentativas2FA'}:{hash:'codigoRecuperacao',exp:'expiracaoCodigo',des:'desafioRecuperacao',tent:'tentativasRecuperacao'};
async function iniciar(u,tipo,modelo=tipo==='recuperacao'?'recuperacao':'login') {
  const f=campos(tipo), codigo=pin(), d=desafio();
  await Usuario.updateOne({_id:u._id},{$set:{[f.hash]:hashPin(codigo,d),[f.exp]:new Date(Date.now()+(tipo==='2fa'?5:15)*60000),[f.des]:d,[f.tent]:0}});
  await enviar(u,codigo,modelo);
  return emitir(tipo,u,{desafio:d});
}
async function consumir(token,codigo,tipo,senha) {
  if(typeof codigo!=='string'||!/^\d{6}$/.test(codigo)) return null;
  let d;try{d=verificar(token,tipo);}catch{return null;}
  const f=campos(tipo);
  const filtro={_id:d.id,[f.des]:d.desafio,[f.exp]:{$gt:new Date()},[f.tent]:{$lt:5},$or:[{tokenVersion:d.versao},...(d.versao===0?[{tokenVersion:{$exists:false}}]:[])]};
  const tentativa=await Usuario.findOneAndUpdate(filtro,{$inc:{[f.tent]:1}},{returnDocument:'after'});
  if(!tentativa || tentativa[f.hash]!==hashPin(codigo,d.desafio)) return null;
  const update={$set:{[f.hash]:null,[f.exp]:null,[f.des]:null}};
  if(tipo==='recuperacao'){Object.assign(update.$set,{senha:await bcrypt.hash(senha,10),codigo2FA:null,expiracao2FA:null,desafio2FA:null});update.$inc={tokenVersion:1};}
  return Usuario.findOneAndUpdate({...filtro,[f.tent]:{$lte:5},[f.hash]:hashPin(codigo,d.desafio)},update,{returnDocument:'after'});
}
function sessao(res,u,salvar=false){
  res.cookie('authToken',emitir('sessao',u),{...cookies(),maxAge:7*86400000});
  if(salvar)res.cookie('trustedDevice',emitir('dispositivo',u),{...cookies(),maxAge:180*86400000});
  return res.json({mensagem:'Login realizado com sucesso!',requer2FA:false,login:u.nome,email:u.email,avatarUrl:u.avatarUrl});
}
exports.cadastro=async(req,res)=>{
  const {login,email,password}=req.body||{};
  if(!texto(login,40))return erro(res,400,'Informe um nome de usuário com até 40 caracteres.');
  if(!emailValido(email))return erro(res,400,'Informe um e-mail válido.');
  const problemaSenha=mensagemSenha(password);
  if(problemaSenha)return erro(res,400,problemaSenha);
  try{
    const u=await Usuario.create({nome:login.trim(),email:email.trim().toLowerCase(),senha:await bcrypt.hash(password,10)});
    return res.status(201).json({mensagem:'Conta criada! Verifique seu e-mail.',requer2FA:true,tokenTemporario:await iniciar(u,'2fa','cadastro')});
  }catch(e){return erro(res,e.code===11000?400:500,e.code===11000?'Nome ou e-mail já cadastrado.':'Erro ao cadastrar. Se a conta foi criada, tente fazer login.');}
};
exports.login=async(req,res)=>{
  const {login,password}=req.body||{};
  if(!texto(login,254)||!texto(password,72)||Buffer.byteLength(password)>72)return erro(res,400,'Credenciais inválidas.');
  const u=await Usuario.findOne({$or:[{nome:login.trim()},{email:login.trim().toLowerCase()}]});
  if(!u||!await bcrypt.compare(password,u.senha))return erro(res,400,'Usuário ou senha incorretos.');
  try{const d=verificar(req.cookies.trustedDevice,'dispositivo');if(d.id===String(u._id)&&d.versao===versao(u))return sessao(res,u);}catch{}
  return res.json({mensagem:'Código enviado para seu e-mail!',requer2FA:true,tokenTemporario:await iniciar(u,'2fa')});
};
exports.verify2FA=async(req,res)=>{
  const {tokenTemporario,codigoDigitado,salvarDispositivo}=req.body||{};
  const u=await consumir(tokenTemporario,codigoDigitado,'2fa');
  return u?sessao(res,u,salvarDispositivo===true):erro(res,400,'Código inválido, expirado ou limite de tentativas atingido.');
};
exports.logout=(req,res)=>{res.clearCookie('authToken',cookies());return res.json({mensagem:'Deslogado com sucesso!'});};
exports.me=(req,res)=>res.json({logado:true,login:req.usuario.nome,email:req.usuario.email,cargo:req.usuario.cargo,id:req.usuario.id,avatarUrl:req.usuario.avatarUrl});
exports.esqueciSenha=async(req,res)=>{
  const {email}=req.body||{};if(!emailValido(email))return erro(res,400,'E-mail inválido.');
  const u=await Usuario.findOne({email:email.trim().toLowerCase()});
  // Mesmo formato de resposta para contas inexistentes.
  const tokenAuth=u?await iniciar(u,'recuperacao'):emitir('recuperacao',{_id:new (require('mongoose').Types.ObjectId)()},{desafio:desafio()});
  return res.json({mensagem:'Se o e-mail estiver cadastrado, você receberá um código.',tokenAuth});
};
exports.resetarSenha=async(req,res)=>{
  const {token,codigoDigitado,novaSenha}=req.body||{};
  const problemaSenha=mensagemSenha(novaSenha);
  if(problemaSenha)return erro(res,400,problemaSenha);
  const u=await consumir(token,codigoDigitado,'recuperacao',novaSenha);
  if(!u)return erro(res,400,'Código inválido, expirado ou limite de tentativas atingido.');
  res.clearCookie('authToken',cookies());res.clearCookie('trustedDevice',cookies());return res.json({mensagem:'Senha atualizada com sucesso!'});
};

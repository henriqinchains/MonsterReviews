const mongoose = require('mongoose');
const Usuario = require('../models/Usuario');
const Avaliacao = require('../models/Avaliacao');
const { autoresAtuais } = require('./coreController');
const erro = (res,status,msg) => res.status(status).json({erro:msg});
const idValido = v => typeof v === 'string' && mongoose.isObjectIdOrHexString(v);
const collation = {locale:'pt', strength:2};
// Cria restrição real de unicidade, inclusive para cadastros concorrentes.
// Não modifica documentos existentes. Se houver conflito, a inicialização falha.
exports.garantirIndiceNomes = async () => {
  await Usuario.collection.createIndex({nome:1},{name:'nome_unico_ci_v1',unique:true,collation});
};
exports.alterarNome = async (req,res) => {
  const nome = typeof req.body?.nome === 'string' ? req.body.nome.trim() : '';
  if (!nome || nome.length > 40 || /[\p{Cc}\p{Cf}]/u.test(nome) || nome.includes('@')) return erro(res,400,'Informe um nome de 1 a 40 caracteres, sem @ ou caracteres de controle.');
  try {
    const u = await Usuario.findByIdAndUpdate(req.usuario.id,{$set:{nome}},{returnDocument:'after',runValidators:true}).select('nome');
    if (!u) return erro(res,404,'Usuário não encontrado.');
    return res.json({nome:u.nome});
  } catch(e) { if(e.code===11000) return erro(res,409,'Esse nome de usuário já está em uso. Escolha outro, monstro!'); throw e; }
};
exports.timeline = async (req,res) => {
  const page=Number(req.query.page??1);
  if(!Number.isInteger(page)||page<1||page>10000)return erro(res,400,'Página inválida.');
  const u=await Usuario.findById(req.params.id).select('avaliacaoFixadaId').lean();
  if(!u)return erro(res,404,'Perfil não encontrado.');
  const filtro={autorId:u._id};
  const fixada=u.avaliacaoFixadaId?await Avaliacao.findOne({...filtro,_id:u.avaliacaoFixadaId}).select('-commentVersion').lean():null;
  if(fixada)filtro._id={$ne:fixada._id};
  const docs=await Avaliacao.find(filtro).select('-commentVersion').sort({createdAt:-1,_id:-1}).skip((page-1)*10).limit(11).lean();
  const lista=await autoresAtuais(docs.slice(0,10));
  const [postFixado]=page===1&&fixada?await autoresAtuais([fixada]):[];
  return res.json({fixada:postFixado||null,fixadaId:fixada?._id||null,avaliacoes:lista,hasMore:docs.length>10});
};
exports.fixar = async (req,res) => {
  const id=req.body?.avaliacaoId;
  if(id!==null&&!idValido(id))return erro(res,400,'Avaliação inválida.');
  let status=200;
  await mongoose.connection.transaction(async session=>{
    status=200;
    if(id!==null){
      // Escreve no post para serializar com a exclusão concorrente.
      const post=await Avaliacao.findOneAndUpdate({_id:id,autorId:req.usuario.id},{$inc:{commentVersion:1}},{session,timestamps:false});
      if(!post){status=404;return;}
    }
    const u=await Usuario.updateOne({_id:req.usuario.id},{$set:{avaliacaoFixadaId:id}},{session});
    if(!u.matchedCount)status=404;
  });
  if(status!==200)return erro(res,status,'Avaliação própria não encontrada.');
  return res.json({fixadaId:id});
};

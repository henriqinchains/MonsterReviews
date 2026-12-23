const mongoose=require('mongoose');
const Avaliacao=require('../models/Avaliacao');
const Comentario=require('../models/Comentario');
const Usuario=require('../models/Usuario');
const {cloudinary,enviarImagem,imagemValida}=require('../middlewares/upload');
const { validarAvaliacao }=require('../middlewares/validacao');
const { notificarNovaAvaliacao }=require('../services/discord');
const erro=(res,status,msg)=>res.status(status).json({erro:msg});
const dono=(doc,req)=>String(doc.autorId)===String(req.usuario.id);
const podeExcluir=(doc,req)=>dono(doc,req)||req.usuario.cargo==='admin';
async function apagarImagem(url){
  try {const u=new URL(url);if(u.protocol!=='https:'||u.hostname!=='res.cloudinary.com')return;const m=u.pathname.match(/\/image\/upload\/v\d+\/(MonsterReviews|MonsterAvatares)\/([^/]+)\.[a-z0-9]+$/i);if(m)await cloudinary.uploader.destroy(`${m[1]}/${m[2]}`);}catch{console.warn('Não foi possível limpar imagem antiga.');}
}
// O ID é a fonte de verdade; sujeito permanece apenas como registro legado.
async function autoresAtuais(docs){
  const ids=[...new Set(docs.map(d=>String(d.autorId)))];
  const usuarios=await Usuario.find({_id:{$in:ids}}).select('nome avatarUrl').lean();
  const mapa=new Map(usuarios.map(u=>[String(u._id),u]));
  return docs.map(d=>{const u=mapa.get(String(d.autorId));return {...d,sujeito:u?.nome||d.sujeito,autorAvatarUrl:u?.avatarUrl||''};});
}
exports.autoresAtuais=autoresAtuais;
function texto(s,max){return typeof s==='string'&&s.length<=max;}
exports.getAvaliacoes=async(req,res)=>{
  const {sabor,sujeito,ordem}=req.query;
  if([sabor,sujeito,ordem].some(v=>v!==undefined&&!texto(v,100)))return erro(res,400,'Filtro inválido.');
  const page=Number(req.query.page??1),limit=Number(req.query.limit??10);
  if(!Number.isInteger(page)||page<1||page>10000||!Number.isInteger(limit)||limit<1||limit>50)return erro(res,400,'Paginação inválida.');
  const query={};if(sabor)query.sabor=sabor;
  if(sujeito){const u=await Usuario.findOne({nome:sujeito}).select('_id');if(!u)return res.json({avaliacoes:[],hasMore:false});query.autorId=u._id;}
  const sorts={antigos:{createdAt:1},maior_nota:{nota:-1},menor_nota:{nota:1},menor_preco:{valor:1},recentes:{createdAt:-1}};
  const sort=Object.hasOwn(sorts,ordem)?sorts[ordem]:sorts.recentes;
  const skip=(page-1)*limit;
  const docs=await Avaliacao.find(query).select('-commentVersion').sort({...sort,_id:1}).skip(skip).limit(limit+1).lean();
  return res.json({avaliacoes:await autoresAtuais(docs.slice(0,limit)),hasMore:docs.length>limit});
};
exports.postAvaliacao=async(req,res)=>{
  const campos=validarAvaliacao(req.body);if(!campos||!imagemValida(req.file))return erro(res,400,'Confira sabor, preço, nota, texto e foto (JPEG, PNG ou WebP).');
  const foto=await enviarImagem(req.file,'MonsterReviews');
  try{const avaliacao=await Avaliacao.create({...campos,autorId:req.usuario.id,sujeito:req.usuario.nome,foto_url:foto});void notificarNovaAvaliacao(avaliacao,req.usuario).catch(()=>console.warn('[Discord] Falha inesperada ao preparar notificação.'));return res.status(201).json({mensagem:'Avaliação salva com sucesso!',avaliacao});}catch(e){await apagarImagem(foto);throw e;}
};
exports.editarAvaliacao=async(req,res)=>{
  const doc=await Avaliacao.findById(req.params.id);if(!doc)return erro(res,404,'Avaliação não encontrada.');if(!dono(doc,req))return erro(res,403,'Somente o autor pode editar.');
  const campos=validarAvaliacao(req.body);if(!campos||(req.file&&!imagemValida(req.file)))return erro(res,400,'Dados inválidos.');
  const foto=req.file?await enviarImagem(req.file,'MonsterReviews'):null;
  let atual;
  try{atual=await Avaliacao.findOneAndUpdate({_id:doc._id,autorId:req.usuario.id,updatedAt:doc.updatedAt},{$set:{...campos,...(foto?{foto_url:foto}:{})}},{returnDocument:'after',runValidators:true});}catch(e){if(foto)await apagarImagem(foto);throw e;}
  if(!atual){if(foto)await apagarImagem(foto);return erro(res,409,'Avaliação mudou. Atualize e tente novamente.');}
  if(foto)await apagarImagem(doc.foto_url);
  return res.json({mensagem:'Avaliação atualizada!',avaliacao:atual});
};
exports.deleteAvaliacao=async(req,res)=>{
  let foto;let status=200;
  await mongoose.connection.transaction(async(session)=>{
    foto=null;status=200;
    const doc=await Avaliacao.findById(req.params.id).session(session);
    if(!doc){status=404;return;}if(!podeExcluir(doc,req)){status=403;return;}
    await Avaliacao.deleteOne({_id:doc._id},{session});await Usuario.updateOne({_id:doc.autorId,avaliacaoFixadaId:doc._id},{$unset:{avaliacaoFixadaId:1}},{session});await Comentario.deleteMany({avaliacaoId:doc._id},{session});foto=doc.foto_url;
  });
  if(status!==200)return erro(res,status,status===404?'Avaliação não encontrada.':'Sem permissão.');
  await apagarImagem(foto);return res.json({mensagem:'Avaliação excluída com sucesso!'});
};
function curtir(Model){return async(req,res)=>{
  const id=req.usuario.id;
  // estado explícito é idempotente; clientes antigos ainda podem alternar.
  const desejado=req.body?.curtido;
  if(desejado!==undefined&&typeof desejado!=='boolean')return erro(res,400,'Curtida inválida.');
  const likes={$ifNull:['$likes',[]]};
  const adicionar={$setUnion:[likes,[id]]},remover={$setDifference:[likes,[id]]};
  const doc=await Model.findOneAndUpdate({_id:req.params.id},[{$set:{likes:desejado===undefined?{$cond:[{$in:[id,likes]},remover,adicionar]}:desejado?adicionar:remover}}],{returnDocument:'after',updatePipeline:true});
  if(!doc)return erro(res,404,'Registro não encontrado.');return res.json({likes:doc.likes});
};}
exports.curtirAvaliacao=curtir(Avaliacao);exports.curtirComentario=curtir(Comentario);
exports.getComentarios=async(req,res)=>res.json(await autoresAtuais(await Comentario.find({avaliacaoId:req.params.id}).sort({createdAt:1}).lean()));
exports.postComentario=async(req,res)=>{
  const texto=req.body?.texto;if(typeof texto!=='string'||!texto.trim()||texto.length>1000)return erro(res,400,'Comentário deve ter de 1 a 1000 caracteres.');
  let doc;
  await mongoose.connection.transaction(async(session)=>{
    doc=null;
    // Escrever no pai serializa a criação com a exclusão da avaliação.
    const p=await Avaliacao.findOneAndUpdate({_id:req.params.id},{$inc:{commentVersion:1}},{session,timestamps:false});if(!p)return;
    [doc]=await Comentario.create([{avaliacaoId:p._id,autorId:req.usuario.id,sujeito:req.usuario.nome,texto:texto.trim()}],{session});
  });
  return doc?res.status(201).json(doc):erro(res,404,'Avaliação não encontrada.');
};
exports.deleteComentario=async(req,res)=>{
  const doc=await Comentario.findById(req.params.id);if(!doc)return erro(res,404,'Comentário não encontrado.');if(!podeExcluir(doc,req))return erro(res,403,'Sem permissão.');
  await Comentario.deleteOne({_id:doc._id});return res.json({mensagem:'Comentário excluído com sucesso!'});
};
exports.getRanking=async(req,res)=>res.json(await Avaliacao.aggregate([{$group:{_id:'$autorId',totalLatinhas:{$sum:1}}},{$lookup:{from:'usuarios',localField:'_id',foreignField:'_id',as:'autor'}},{$unwind:'$autor'},{$sort:{totalLatinhas:-1,_id:1}},{$limit:10},{$project:{_id:'$autor.nome',autorId:'$_id',totalLatinhas:1}}]));
async function stats(match){const [s]=await Avaliacao.aggregate([{$match:match},{$group:{_id:null,totalLatas:{$sum:1},totalGasto:{$sum:'$valor'},mediaNotas:{$avg:'$nota'}}}]);const [f]=await Avaliacao.aggregate([{$match:match},{$group:{_id:'$sabor',count:{$sum:1}}},{$sort:{count:-1,_id:1}},{$limit:1}]);return {totalLatas:s?.totalLatas||0,totalGasto:s?.totalGasto||0,mediaNotas:s?.mediaNotas||0,saborFavorito:f?._id||'-'};}
exports.getEstatisticas=async(req,res)=>{
  const {user,id}=req.query;if((user!==undefined&&!texto(user,100))||(id!==undefined&&(typeof id!=='string'||!mongoose.isObjectIdOrHexString(id))))return erro(res,400,'Usuário inválido.');
  const u=id?await Usuario.findById(id).select('_id nome avatarUrl'):user?await Usuario.findOne({nome:user}).select('_id nome avatarUrl'):null;
  if((id||user)&&!u)return erro(res,404,'Perfil não encontrado.');
  const [global,usuario]=await Promise.all([stats({}),stats(u?{autorId:u._id}:{_id:null})]);return res.json({global,usuario:{...usuario,id:u?._id||null,nome:u?.nome||'',avatarUrl:u?.avatarUrl||''}});
};
exports.atualizarAvatar=async(req,res)=>{
  if(!imagemValida(req.file))return erro(res,400,'Imagem inválida.');
  const foto=await enviarImagem(req.file,'MonsterAvatares');let antigo;
  try{antigo=await Usuario.findOneAndUpdate({_id:req.usuario.id},{$set:{avatarUrl:foto}});}catch(e){await apagarImagem(foto);throw e;}
  if(!antigo){await apagarImagem(foto);return erro(res,404,'Usuário não encontrado.');}await apagarImagem(antigo.avatarUrl);return res.json({mensagem:'Avatar atualizado!',avatarUrl:foto});
};

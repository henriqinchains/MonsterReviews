const dns = require("node:dns");
dns.setServers(["8.8.8.8", "8.8.4.4"]);

// Executar com a API antiga parada, backup conferido e banco de teste primeiro.
require('dotenv').config();const mongoose=require('mongoose');
async function run(){
 await mongoose.connect(process.env.DATABASE_URL,{family:4});const db=mongoose.connection.db;
 const users=await db.collection('usuarios').find({},{projection:{nome:1}}).toArray();const byName=new Map(users.map(u=>[u.nome,u._id]));const byId=new Map(users.map(u=>[String(u._id),u._id]));
 const apply=process.argv.includes('--apply');let errors=0;const changes=[];
 for(const name of ['avaliacoes','comentarios']){
  const coll=db.collection(name);let count=0,orphans=0;
  for await(const d of coll.find({})){
   const autor=d.autorId?byId.get(String(d.autorId)):byName.get(d.sujeito);
   const likes=Array.isArray(d.likes)?d.likes.map(v=>typeof v==='string'?byName.get(v):byId.get(String(v))):[];
   if(!autor||likes.some(v=>!v)){errors++;console.error(`${name} ${d._id}: autor ou curtida sem correspondência; corrigir manualmente.`);continue;}
   if(name==='comentarios'&&!await db.collection('avaliacoes').findOne({_id:d.avaliacaoId},{projection:{_id:1}})){orphans++;console.warn(`Comentário órfão: ${d._id}`);if(apply&&process.argv.includes('--remove-orphans'))changes.push({coll,op:{deleteOne:{filter:{_id:d._id}}}});continue;}
   count++;changes.push({coll,op:{updateOne:{filter:{_id:d._id},update:{$set:{autorId:autor,likes:[...new Map(likes.map(v=>[String(v),v])).values()]}}}}});
  }
  console.log(`${name}: ${count} registros mapeados; ${orphans} órfãos.`);if(orphans&&!process.argv.includes('--remove-orphans'))errors++;
 }
 if(errors)throw new Error('Migração bloqueada; nenhum registro alterado. Revise pendências.');
 if(apply){await mongoose.connection.transaction(async session=>{for(const {coll,op} of changes)await coll.bulkWrite([op],{session});});console.log('Migração concluída.');}else console.log('Simulação concluída. Nenhuma alteração.');
}
run().catch(e=>{console.error(e.message);process.exitCode=1;}).finally(()=>mongoose.disconnect());

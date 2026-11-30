function urlMusica(v){
 if(v==='')return true;
 if(typeof v!=='string'||v.length>2000)return false;
 const [url,nome,...rest]=v.split('|||');if(!nome||rest.length)return false;
 try{const u=new URL(url);return u.protocol==='https:'&&/(^|\.)(apple\.com|mzstatic\.com)$/.test(u.hostname)&&!u.username&&!u.password;}catch{return false;}
}
function numero(v,min,max){if(typeof v!=='number'&&(typeof v!=='string'||!v.trim()))return false;const n=Number(v);return Number.isFinite(n)&&n>=min&&n<=max;}
exports.validarAvaliacao=b=>{
 if(!b||typeof b.sabor!=='string'||!b.sabor.trim()||b.sabor.length>80||!numero(b.valor,0,10000)||!numero(b.nota,0,10)||![true,false,'true','false'].includes(b.valeu_a_pena))return null;
 const review=b.review??'',musica=b.musica_preview??'';
 if(typeof review!=='string'||review.length>2000||!urlMusica(musica))return null;
 return {sabor:b.sabor.trim(),valor:Number(b.valor),nota:Number(b.nota),valeu_a_pena:b.valeu_a_pena===true||b.valeu_a_pena==='true',review:review.trim(),musica_preview:musica};
};

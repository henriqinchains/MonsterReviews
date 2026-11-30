// Apenas para interpolar texto/atributos HTML; nunca em JavaScript inline.
function escaparHTML(v) { return String(v ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function urlSegura(v,tipo) { try { const u=new URL(v); if(u.protocol!=='https:'||u.username||u.password)return ''; if(tipo==='musica'&&!/(^|\.)(apple\.com|mzstatic\.com)$/.test(u.hostname))return ''; if(tipo==='imagem'&&u.hostname!=='res.cloudinary.com')return ''; return u.href; } catch {return '';} }

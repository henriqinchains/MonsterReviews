const multer = require('multer');
const cloudinary = require('cloudinary').v2;
const upload = multer({storage:multer.memoryStorage(),limits:{fileSize:5*1024*1024,files:1,fields:12,fieldSize:8192,parts:13},fileFilter(req,file,cb){ if (!['image/jpeg','image/png','image/webp'].includes(file.mimetype)) return cb(Object.assign(new Error('Imagem inválida'),{status:400})); cb(null,true); }});
cloudinary.config({cloud_name:process.env.CLOUDINARY_CLOUD_NAME,api_key:process.env.CLOUDINARY_API_KEY,api_secret:process.env.CLOUDINARY_API_SECRET});
function imagemValida(file) {
  if (!file || !file.buffer) return false;
  const b=file.buffer;
  return (file.mimetype==='image/jpeg' && b.subarray(0,3).equals(Buffer.from([255,216,255]))) || (file.mimetype==='image/png' && b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))) || (file.mimetype==='image/webp' && b.toString('ascii',0,4)==='RIFF' && b.toString('ascii',8,12)==='WEBP');
}
function enviarImagem(file,folder) { return new Promise((resolve,reject)=> { if (!imagemValida(file)) return reject(Object.assign(new Error('Imagem inválida'),{status:400})); const stream=cloudinary.uploader.upload_stream({folder,resource_type:'image',format:'webp',transformation:[{width:1600,height:1600,crop:'limit'}]},(err,result)=>err?reject(err):resolve(result.secure_url)); stream.end(file.buffer); }); }
module.exports={upload,cloudinary,enviarImagem,imagemValida};

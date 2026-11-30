const dns = require("node:dns");
dns.setServers(["8.8.8.8", "8.8.4.4"]);

require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const cookieParser = require('cookie-parser');
const seguranca = require('./middlewares/seguranca');
const app = express();
app.disable('x-powered-by');
app.set('trust proxy', Number(process.env.TRUST_PROXY || 1));
const allowedOrigins = (process.env.ALLOWED_ORIGINS || 'https://monstereviews.com.br').split(',').map(s=>s.trim());
app.use(cors({ origin: (origin, cb) => cb(null, !origin || allowedOrigins.includes(origin)), credentials: true, methods: ['GET','POST','PUT','DELETE','OPTIONS'], allowedHeaders: ['Content-Type','CSRF-Token'] }));
app.use('/api', (req,res,next)=> {
  res.set('Cache-Control','no-store');
  res.set('X-Content-Type-Options','nosniff');
  if (req.get('Origin') && !allowedOrigins.includes(req.get('Origin'))) return res.status(403).json({erro:'Origem não autorizada.'});
  next();
});
app.use('/api', rateLimit({windowMs:60000,limit:100,standardHeaders:true,legacyHeaders:false,message:{erro:'Muitas requisições.'}}));
app.use(cookieParser());
app.use(express.json({limit:'32kb'}));
app.use('/api', seguranca.antiNoSql, seguranca.csrfProtection);
app.get('/api/token-seguranca', (req,res)=>res.json({token:req.csrfToken}));
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api', require('./routes/coreRoutes'));
app.use('/api', require('./routes/perfilRoutes'));
app.use((err,req,res,next)=> {
  if (res.headersSent) return next(err);
  console.error("[ERRO BACKEND]", err.name, err.message);
  const status = err.code === 'LIMIT_FILE_SIZE' ? 413 : err.name === 'MulterError' || err.status === 400 || err.name === 'ValidationError' || err.name === 'CastError' ? 400 : 500;
  res.status(status).json({erro:status === 500 ? 'Erro interno.' : 'Dados ou arquivo inválidos.'});
});
async function start() {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) throw new Error('JWT_SECRET deve ter pelo menos 32 caracteres aleatórios.');
  await mongoose.connect(process.env.DATABASE_URL,{family:4});
  await require('./controllers/perfilController').garantirIndiceNomes();
  for (const name of ['avaliacoes','comentarios']) {
    const legacy = await mongoose.connection.db.collection(name).findOne({$or:[{autorId:{$not:{$type:'objectId'}}},{likes:{$elemMatch:{$type:'string'}}}]},{projection:{_id:1}});
    if (legacy) throw new Error('Dados legados detectados em '+name+'. Execute a migração v1 antes de iniciar.');
  }
  app.listen(process.env.PORT || 3000,()=>console.log('MonsterReviews API v1.0.0'));
}
if (require.main === module) start().catch(e=>{console.error('Falha ao iniciar:',e.message);process.exit(1);});
module.exports=app;

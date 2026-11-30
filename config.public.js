// Configuração pública, nunca colocar chaves ou senhas aqui.
// Para testar, sirva esta branch em localhost:5500 e execute o backend em localhost:3000.
const API_BASE = ['localhost','127.0.0.1'].includes(location.hostname)
  ? `${location.protocol}//${location.hostname}:3000/api`
  : 'https://monster-reviews-api.onrender.com/api';

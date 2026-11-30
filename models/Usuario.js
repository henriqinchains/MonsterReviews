const mongoose = require("mongoose");

const UsuarioSchema = new mongoose.Schema({
  nome: { type: String, required: true, unique: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  senha: { type: String, required: true },
  cargo: { type: String, enum: ["user", "admin"], default: "user" },
  codigoRecuperacao: { type: String, default: null },
  expiracaoCodigo: { type: Date, default: null },
  codigo2FA: { type: String, default: null },
  expiracao2FA: { type: Date, default: null },
  tokenVersion: { type: Number, default: 0 },
  desafio2FA: String, tentativas2FA: { type: Number, default: 0 },
  desafioRecuperacao: String, tentativasRecuperacao: { type: Number, default: 0 },
  avaliacaoFixadaId: { type: mongoose.Schema.Types.ObjectId, ref: "Avaliacao", default: null },
  avatarUrl: { type: String, default: "" },
}, { timestamps: true });

module.exports = mongoose.model("Usuario", UsuarioSchema, "usuarios");

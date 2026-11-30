const mongoose = require("mongoose");

const AvaliacaoSchema = new mongoose.Schema({
  autorId: { type: mongoose.Schema.Types.ObjectId, ref: "Usuario", required: true, index: true },
  sujeito: { type: String, required: true },
  sabor: { type: String, required: true, maxlength: 80 },
  valor: { type: Number, required: true, min: 0, max: 10000 },
  nota: { type: Number, required: true, min: 0, max: 10 },
  valeu_a_pena: { type: Boolean, required: true },
  review: { type: String, maxlength: 2000 },
  foto_url: { type: String, required: true },
  likes: { type: [mongoose.Schema.Types.ObjectId], default: [] },
  commentVersion: { type: Number, default: 0 },
  musica_preview: { type: String, required: false, default: "" }
}, { timestamps: true });

module.exports = mongoose.model("Avaliacao", AvaliacaoSchema, "avaliacoes");

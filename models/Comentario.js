const mongoose = require("mongoose");

const ComentarioSchema = new mongoose.Schema({
  avaliacaoId: { type: mongoose.Schema.Types.ObjectId, ref: 'Avaliacao', required: true, index: true },
  autorId: { type: mongoose.Schema.Types.ObjectId, ref: "Usuario", required: true, index: true },
  sujeito: { type: String, required: true },
  texto: { type: String, required: true, maxlength: 1000 },
  likes: { type: [mongoose.Schema.Types.ObjectId], default: [] }
}, { timestamps: true });

module.exports = mongoose.model("Comentario", ComentarioSchema, "comentarios");

const mongoose = require("mongoose");
const { ObjectId } = mongoose.Schema.Types;

const schema = new mongoose.Schema({
  conversation: { type: ObjectId, required: true },
  sender: { type: ObjectId, required: true },
  text: { type: String, required: true, trim: true, maxlength: 2000 },
}, { timestamps: { createdAt: true, updatedAt: false } });

schema.index({ conversation: 1, _id: -1 });

module.exports = mongoose.model("Message", schema);

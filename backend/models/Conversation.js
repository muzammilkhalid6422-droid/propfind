const mongoose = require("mongoose");
const { ObjectId } = mongoose.Schema.Types;

const schema = new mongoose.Schema({
  property: { type: ObjectId, ref: "Property", required: true },
  title: { type: String, required: true },
  buyer: { type: ObjectId, ref: "User", required: true },
  owner: { type: ObjectId, ref: "User", required: true },
  buyerReadAt: Date,
  ownerReadAt: Date,
}, { timestamps: true });

schema.index({ property: 1, buyer: 1 }, { unique: true });
schema.index({ buyer: 1 });
schema.index({ owner: 1 });

module.exports = mongoose.model("Conversation", schema);

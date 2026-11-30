const express = require("express");
const rateLimit = require("express-rate-limit");
const { isObjectIdOrHexString } = require("mongoose");
const { protect } = require("../middleware/auth");
const Conversation = require("../models/Conversation");
const Message = require("../models/Message");
const Property = require("../models/Property");

const router = express.Router();
const writeLimit = rateLimit({
  windowMs: 60_000,
  limit: 30,
  keyGenerator: (req) => String(req.user._id),
  message: { message: "Too many chat requests. Try again in a minute." },
});
const route = (handler) => (req, res, next) => handler(req, res, next).catch(next);
const participants = (userId) => ({ $or: [{ buyer: userId }, { owner: userId }] });

router.use(protect);

router.get("/", route(async (req, res) => {
  const userId = req.user._id;
  const conversations = await Conversation.aggregate([
    { $match: participants(userId) },
    { $lookup: {
      from: Message.collection.name,
      localField: "_id",
      foreignField: "conversation",
      pipeline: [{ $sort: { _id: -1 } }, { $limit: 1 }],
      as: "latest",
    } },
    { $set: { latest: { $first: "$latest" } } },
    { $set: { activityAt: { $ifNull: ["$latest.createdAt", "$createdAt"] } } },
    { $sort: { activityAt: -1, _id: -1 } },
  ]);
  await Conversation.populate(conversations, [
    { path: "buyer", select: "name" },
    { path: "owner", select: "name" },
  ]);
  res.json(conversations.map(({ buyer, owner, buyerReadAt, ownerReadAt, latest, ...conversation }) => {
    const isBuyer = String(buyer?._id) === String(userId);
    const readAt = isBuyer ? buyerReadAt : ownerReadAt;
    return {
      ...conversation,
      other: isBuyer ? owner : buyer,
      latest,
      unread: Boolean(latest && String(latest.sender) !== String(userId) && (!readAt || latest.createdAt > readAt)),
    };
  }));
}));

router.post("/property/:propertyId", writeLimit, route(async (req, res) => {
  if (!isObjectIdOrHexString(req.params.propertyId)) return res.sendStatus(404);
  const property = await Property.findById(req.params.propertyId).select("title owner status");
  if (!property) return res.status(404).json({ message: "Property unavailable." });
  if (property.owner.equals(req.user._id)) {
    return res.status(400).json({ message: "Manage conversations for your listings in Messages." });
  }
  const key = { property: property._id, buyer: req.user._id };
  const existing = await Conversation.findOne(key).select("_id");
  if (existing) return res.json(existing);
  if (property.status !== "active") return res.status(404).json({ message: "Property unavailable." });

  try {
    const now = new Date();
    const conversation = await Conversation.findOneAndUpdate(key, {
      $setOnInsert: { title: property.title, owner: property.owner, createdAt: now, updatedAt: now },
    }, { upsert: true, new: true, timestamps: false, setDefaultsOnInsert: true }).select("_id");
    res.json(conversation);
  } catch (error) {
    if (error.code !== 11000) throw error;
    res.json(await Conversation.findOne(key).select("_id").orFail());
  }
}));

router.use("/:id", route(async (req, res, next) => {
  if (!isObjectIdOrHexString(req.params.id)) return res.sendStatus(404);
  req.conversation = await Conversation.findOne({ _id: req.params.id, ...participants(req.user._id) });
  if (!req.conversation) return res.status(404).json({ message: "Conversation not found." });
  next();
}));

router.get("/:id/messages", route(async (req, res) => {
  const { before } = req.query;
  if (before && !isObjectIdOrHexString(before)) return res.status(400).json({ message: "Invalid message cursor." });
  const conversation = req.conversation._id;
  const filter = before ? { conversation, _id: { $lt: before } } : { conversation };
  const messages = await Message.find(filter).sort({ _id: -1 }).limit(41).lean();
  const hasMore = messages.length > 40;
  if (hasMore) messages.pop();
  if (!before && messages.length) {
    const readField = req.conversation.buyer.equals(req.user._id) ? "buyerReadAt" : "ownerReadAt";
    await Conversation.updateOne({ _id: conversation }, { $max: { [readField]: messages[0].createdAt } });
  }
  res.json({ messages: messages.reverse(), hasMore });
}));

router.post("/:id/messages", writeLimit, route(async (req, res) => {
  const text = typeof req.body.text === "string" ? req.body.text.trim() : "";
  if (!text || text.length > 2000) {
    return res.status(400).json({ message: "Enter a message between 1 and 2,000 characters." });
  }
  const message = await Message.create({ conversation: req.conversation._id, sender: req.user._id, text });
  res.status(201).json(message);
}));

module.exports = router;

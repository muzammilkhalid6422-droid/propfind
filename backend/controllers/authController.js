const User = require("../models/User");
const generateToken = require("../utils/generateToken");

// @desc Register new user
// @route POST /api/auth/register
const registerUser = async (req, res) => {
  try {
    const { name, email, password, phone, role } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ message: "Name, email and password are required" });
    }

    const existing = await User.findOne({ email });
    if (existing) return res.status(400).json({ message: "Email already registered" });

    // Only allow 'user' or 'owner' self-signup; admin accounts are created via seed/manually
    const allowedRole = role === "owner" ? "owner" : "user";

    const user = await User.create({ name, email, password, phone, role: allowedRole });

    res.status(201).json({
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      token: generateToken(user._id, user.role),
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// @desc Login user
// @route POST /api/auth/login
const loginUser = async (req, res) => {
  try {
    const { email, username, password } = req.body;
    const login = username ?? email;
    if (typeof login !== "string" || typeof password !== "string" || !login.trim() || !password) {
      return res.status(400).json({ message: "Email or username and password are required" });
    }
    const user = await User.findOne(username == null ? { email: login } : { username: login });
    if (!user) return res.status(401).json({ message: "Invalid login or password" });
    if (user.isBlocked) return res.status(403).json({ message: "Your account has been blocked. Contact admin." });

    const isMatch = await user.matchPassword(password);
    if (!isMatch) return res.status(401).json({ message: "Invalid login or password" });

    res.json({
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      token: generateToken(user._id, user.role),
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// @desc Get logged in user profile
// @route GET /api/auth/me
const getMe = async (req, res) => {
  res.json(req.user);
};

const updateMe = async (req, res) => {
  try {
    const { name, email, phone, currentPassword, newPassword } = req.body;
    if (typeof name !== "string" || !name.trim() || name.trim().length > 100 ||
        typeof email !== "string" || email.trim().length > 254 || !/^[^\s@]+@[^\s@]+$/.test(email.trim()) ||
        typeof phone !== "string" || phone.trim().length > 30) {
      return res.status(400).json({ message: "Enter a valid name, email, and phone number." });
    }
    const account = await User.findById(req.user._id);
    if (!account || account.isBlocked) return res.status(403).json({ message: "Profile is unavailable." });
    const nextEmail = email.trim().toLowerCase();
    if (nextEmail !== account.email || newPassword) {
      if (typeof currentPassword !== "string" || !await account.matchPassword(currentPassword)) {
        return res.status(400).json({ message: "Enter your current password to change your email or password." });
      }
    }
    if (newPassword) {
      if (typeof newPassword !== "string" || newPassword.length < 6 || Buffer.byteLength(newPassword) > 72) {
        return res.status(400).json({ message: "Use a password with at least 6 characters and at most 72 bytes." });
      }
      account.password = newPassword;
    }
    Object.assign(account, { name: name.trim(), email: nextEmail, phone: phone.trim() });
    await account.save();
    const { _id, role, username } = account;
    res.json({ _id, role, username, name: account.name, email: account.email, phone: account.phone });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: "Email already registered." });
    res.status(500).json({ message: "Could not update your profile." });
  }
};

module.exports = { registerUser, loginUser, getMe, updateMe };

const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");

function verifyMessageToken(token) {
  if (!token) {
    throw new Error("Authentication token required");
  }

  const decoded = jwt.verify(
    token,
    process.env.JWT_SECRET
  );

  const userId =
    decoded.id ||
    decoded.userId ||
    decoded._id ||
    decoded.sub;

  if (!mongoose.isValidObjectId(userId)) {
    throw new Error("Invalid user ID");
  }

  return String(userId);
}

function messageAuth(req, res, next) {
  try {
    const authorization = req.headers.authorization;

    const token = authorization?.startsWith("Bearer ")
      ? authorization.slice(7)
      : null;

    req.messageUserId = verifyMessageToken(token);

    next();
  } catch (error) {
    res.status(401).json({
      success: false,
      message: "Unauthorized access",
    });
  }
}

module.exports = {
  messageAuth,
  verifyMessageToken,
};
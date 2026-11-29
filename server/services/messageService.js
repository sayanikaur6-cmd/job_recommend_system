const mongoose = require("mongoose");
const Message = require("../models/Message");
const Connection = require("../models/Connection");

function createError(message, status = 400) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function getConversationId(user1, user2) {
  return [String(user1), String(user2)]
    .sort()
    .join("_");
}

async function verifyConnection(userId, otherUserId) {
  if (
    !mongoose.isValidObjectId(userId) ||
    !mongoose.isValidObjectId(otherUserId)
  ) {
    throw createError("Invalid user ID");
  }

  if (String(userId) === String(otherUserId)) {
    throw createError("Cannot message yourself");
  }

  const connection = await Connection.exists({
    status: "accepted",

    $or: [
      {
        sender: userId,
        receiver: otherUserId,
      },
      {
        sender: otherUserId,
        receiver: userId,
      },
    ],
  });

  if (!connection) {
    throw createError(
      "You can only message connected people",
      403
    );
  }
}

async function sendMessage(sender, receiver, message) {
  await verifyConnection(sender, receiver);

  if (
    typeof message !== "string" ||
    !message.trim() ||
    message.trim().length > 4000
  ) {
    throw createError("Invalid message content");
  }

  const newMessage = await Message.create({
    conversationId: getConversationId(
      sender,
      receiver
    ),
    sender,
    receiver,
    message: message.trim(),
  });

  return newMessage;
}

async function getMessages(userId, otherUserId, before) {
  await verifyConnection(userId, otherUserId);

  const query = {
    conversationId: getConversationId(
      userId,
      otherUserId
    ),
  };

  if (before) {
    const date = new Date(before);

    if (Number.isNaN(date.getTime())) {
      throw createError("Invalid pagination date");
    }

    query.createdAt = { $lt: date };
  }

  const messages = await Message.find(query)
    .sort({ createdAt: -1, _id: -1 })
    .limit(51)
    .lean();

  const hasMore = messages.length > 50;

  return {
    messages: messages.slice(0, 50).reverse(),
    hasMore,
  };
}

async function markMessagesAsRead(userId, otherUserId) {
  await verifyConnection(userId, otherUserId);

  const readAt = new Date();

  const result = await Message.updateMany(
    {
      sender: otherUserId,
      receiver: userId,
      isRead: false,
    },
    {
      $set: {
        isRead: true,
        readAt,
      },
    }
  );

  return {
    modifiedCount: result.modifiedCount,
    readAt,
  };
}

async function getUnreadCount(userId) {
  return Message.countDocuments({
    receiver: userId,
    isRead: false,
  });
}

module.exports = {
  getConversationId,
  verifyConnection,
  sendMessage,
  getMessages,
  markMessagesAsRead,
  getUnreadCount,
};
const messageService = require(
  "../services/messageService"
);

function handleError(res, error) {
  return res.status(error.status || 500).json({
    success: false,
    message: error.status
      ? error.message
      : "Internal server error",
  });
}

exports.getMessages = async (req, res) => {
  try {
    const result = await messageService.getMessages(
      req.messageUserId,
      req.params.userId,
      req.query.before
    );

    res.status(200).json({
      success: true,
      ...result,
    });
  } catch (error) {
    handleError(res, error);
  }
};

exports.sendMessage = async (req, res) => {
  try {
    const { receiver, message } = req.body;

    const newMessage =
      await messageService.sendMessage(
        req.messageUserId,
        receiver,
        message
      );

    const io = req.app.get("io");

    if (io) {
      io.to(`user:${receiver}`)
        .to(`user:${req.messageUserId}`)
        .emit("message:new", newMessage);
    }

    res.status(201).json({
      success: true,
      message: newMessage,
    });
  } catch (error) {
    handleError(res, error);
  }
};

exports.markAsRead = async (req, res) => {
  try {
    const result =
      await messageService.markMessagesAsRead(
        req.messageUserId,
        req.params.userId
      );

    const io = req.app.get("io");

    if (io && result.modifiedCount > 0) {
      io.to(`user:${req.params.userId}`)
        .to(`user:${req.messageUserId}`)
        .emit("message:read", {
          readerId: req.messageUserId,
          senderId: req.params.userId,
          readAt: result.readAt,
        });
    }

    res.status(200).json({
      success: true,
      ...result,
    });
  } catch (error) {
    handleError(res, error);
  }
};

exports.getUnreadCount = async (req, res) => {
  try {
    const count =
      await messageService.getUnreadCount(
        req.messageUserId
      );

    res.status(200).json({
      success: true,
      count,
    });
  } catch (error) {
    handleError(res, error);
  }
};
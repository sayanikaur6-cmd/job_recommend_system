const express = require("express");

const router = express.Router();

const messageController = require(
  "../controllers/messageController"
);

const {
  messageAuth,
} = require("../middleware/messageAuth");

router.use(messageAuth);

router.get(
  "/unread/count",
  messageController.getUnreadCount
);

router.get(
  "/:userId",
  messageController.getMessages
);

router.post(
  "/send",
  messageController.sendMessage
);

router.patch(
  "/read/:userId",
  messageController.markAsRead
);

module.exports = router;
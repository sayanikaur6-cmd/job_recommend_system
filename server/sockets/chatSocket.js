const { Server } = require("socket.io");

const {
  verifyMessageToken,
} = require("../middleware/messageAuth");

const messageService = require(
  "../services/messageService"
);

function initializeChatSocket(httpServer) {
  const io = new Server(httpServer, {
    cors: {
      origin:
        process.env.CLIENT_URL ||
        "http://localhost:5173",

      methods: ["GET", "POST"],
      credentials: true,
    },

    maxHttpBufferSize: 100000,
  });

  // Authenticate every socket connection

  io.use((socket, next) => {
    try {
      const token = socket.handshake.auth.token;

      socket.userId = verifyMessageToken(token);

      next();
    } catch (error) {
      next(new Error("Unauthorized socket"));
    }
  });

  io.on("connection", (socket) => {
    const userId = socket.userId;

    socket.join(`user:${userId}`);

    console.log("Chat connected:", userId);

    let messageTimes = [];

    // Send a private message

    socket.on("message:send", async (data, callback) => {
      const respond =
        typeof callback === "function"
          ? callback
          : () => {};

      try {
        const now = Date.now();

        messageTimes = messageTimes.filter(
          (time) => now - time < 10000
        );

        if (messageTimes.length >= 15) {
          return respond({
            success: false,
            message: "Too many messages. Try again.",
          });
        }

        messageTimes.push(now);

        const { receiver, message } = data || {};

        const savedMessage =
          await messageService.sendMessage(
            userId,
            receiver,
            message
          );

        io.to(`user:${receiver}`)
          .to(`user:${userId}`)
          .emit("message:new", savedMessage);

        respond({
          success: true,
          message: savedMessage,
        });
      } catch (error) {
        respond({
          success: false,
          message: error.status
            ? error.message
            : "Unable to send message",
        });
      }
    });

    // Typing indicator

    socket.on("typing:start", async (data) => {
      try {
        const receiver = data?.receiver;

        await messageService.verifyConnection(
          userId,
          receiver
        );

        socket.to(`user:${receiver}`).emit(
          "typing:start",
          {
            senderId: userId,
          }
        );
      } catch (error) {
        // Ignore unauthorized typing events
      }
    });

    socket.on("typing:stop", async (data) => {
      try {
        const receiver = data?.receiver;

        await messageService.verifyConnection(
          userId,
          receiver
        );

        socket.to(`user:${receiver}`).emit(
          "typing:stop",
          {
            senderId: userId,
          }
        );
      } catch (error) {
        // Ignore unauthorized typing events
      }
    });

    socket.on("disconnect", () => {
      console.log("Chat disconnected:", userId);
    });
  });

  return io;
}

module.exports = initializeChatSocket;
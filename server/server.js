require("dotenv").config();
const connectDB = require("./config/db");
const app = require("./app");
const session = require("express-session");
const startJobAlertCron = require("./jobs/jobAlertCron");
const http = require("http");

const initializeChatSocket = require(
  "./sockets/chatSocket"
);

// startJobAlertCron();
//startJobAlertCron();
connectDB();

const server = http.createServer(app);
initializeChatSocket(server);

server.listen(5000, () => {
  console.log(`Server running on port ${5000}`);
  console.log("Socket.IO messaging is ready");
});

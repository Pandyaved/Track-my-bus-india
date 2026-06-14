// app.js
const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const path = require("path");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const vehicles = {};

// serve static frontend
app.use(express.static(path.join(__dirname, "public")));

io.on("connection", (socket) => {
  socket.on("driver_update", (data) => {
    if (!data.vehicleId) return;
    vehicles[data.vehicleId] = data;
    io.emit("vehicle_update", { vehicle: data });
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`✅ Server running at http://localhost:${PORT}`);
});

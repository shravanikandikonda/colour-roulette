const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const cors = require("cors");

const app = express();

app.use(cors({
  origin: "http://localhost:5173"
}));

app.use(express.json());

const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: "http://localhost:5173"
  }
});

// Server health check
app.get("/", (req, res) => {
  res.send("Colour Roulette server is running!");
});

// Store active rooms
const rooms = new Map();

// Generate a unique six-character room code
function generateRoomCode() {
  const characters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";

  let code;

  do {
    code = "";

    for (let i = 0; i < 6; i++) {
      const index = Math.floor(
        Math.random() * characters.length
      );

      code += characters[index];
    }
  } while (rooms.has(code));

  return code;
}

// Handle player connections
io.on("connection", (socket) => {
  console.log("Player connected:", socket.id);

  // Create a room
  socket.on("create_room", (size) => {
    if (![12, 15, 17].includes(size)) {
      socket.emit("room_error", "Invalid difficulty");
      return;
    }

    if (socket.data.roomCode) {
      socket.emit("room_error", "Already in a room");
      return;
    }

    const roomCode = generateRoomCode();
rooms.set(roomCode, {
  players: [socket.id],
  size: size,
  stacks: [[], []],
  locked: [false, false],
  turn: 0,
  status: "waiting",
  guesses: [0, 0],
  hits: [0, 0],
  startTime: null,
rematch: [false, false]
});

    socket.join(roomCode);
    socket.data.roomCode = roomCode;

    console.log("Room created:", roomCode);

    socket.emit("room_created", roomCode);
  });

  // Join an existing room
  socket.on("join_room", (code) => {
    console.log("Join request received:", code);

    if (typeof code !== "string") {
      socket.emit("room_error", "Invalid room code");
      return;
    }

    const roomCode = code.trim().toUpperCase();
    const room = rooms.get(roomCode);

    if (!room) {
      socket.emit("room_error", "Room does not exist");
      return;
    }

    if (socket.data.roomCode) {
      socket.emit("room_error", "Already in a room");
      return;
    }

    if (room.players.length >= 2) {
      socket.emit("room_error", "Room is full");
      return;
    }

    room.players.push(socket.id);

    socket.join(roomCode);
    socket.data.roomCode = roomCode;

    room.status = "building";

    console.log("Player joined room:", roomCode);
    console.log("Players in room:", room.players.length);

    // Notify both players
    // Notify both players
    room.players.forEach((playerId, index) => {
      io.to(playerId).emit("game_start", {
        roomCode: roomCode,
        size: room.size,
        playerNumber: index + 1
      });
    });
  });
// Lock candy stack
socket.on("lock_stack", (stack) => {
  const roomCode = socket.data.roomCode;
  const room = rooms.get(roomCode);

  if (!room) {
    socket.emit("room_error", "Room not found");
    return;
  }

  const playerIndex = room.players.indexOf(socket.id);

  if (playerIndex === -1) {
    socket.emit("room_error", "Invalid player");
    return;
  }

  if (room.status !== "building") {
    socket.emit("room_error", "Cannot lock stack now");
    return;
  }

  if (room.locked[playerIndex]) {
    socket.emit("room_error", "Stack already locked");
    return;
  }

  const validColors = [
    "red",
    "blue",
    "green",
    "yellow",
    "orange",
    "purple"
  ];

  if (!Array.isArray(stack) || stack.length !== room.size) {
    socket.emit("room_error", "Invalid stack size");
    return;
  }

  if (!stack.every(color => validColors.includes(color))) {
    socket.emit("room_error", "Invalid candy colour");
    return;
  }

  room.stacks[playerIndex] = [...stack];
  room.locked[playerIndex] = true;

  socket.emit("stack_locked");

  console.log(
    `Player ${playerIndex + 1} locked their stack in ${roomCode}`
  );

  if (room.locked.every(Boolean)) {
    room.status = "playing";
    room.turn = 0;
room.startTime = Date.now();
room.guesses = [0, 0];
room.hits = [0, 0];
    io.to(roomCode).emit("start_playing", {
      turn: 1
    });

    console.log("Game started in room:", roomCode);
  }
});
// Handle colour guesses
socket.on("guess_color", (color) => {
  const roomCode = socket.data.roomCode;
  const room = rooms.get(roomCode);

  if (!room || room.status !== "playing") {
    socket.emit("room_error", "Game is not active");
    return;
  }

  const playerIndex = room.players.indexOf(socket.id);

  if (playerIndex !== room.turn) {
    socket.emit("room_error", "It is not your turn");
    return;
  }

  const validColors = [
    "red",
    "blue",
    "green",
    "yellow",
    "orange",
    "purple"
  ];

  if (!validColors.includes(color)) {
    socket.emit("room_error", "Invalid colour");
    return;
  }
room.guesses[playerIndex]++;
  const opponentIndex = 1 - playerIndex;
  const opponentId = room.players[opponentIndex];
  const opponentStack = room.stacks[opponentIndex];

  const index = opponentStack.lastIndexOf(color);

  if (index === -1) {
    room.turn = opponentIndex;

    io.to(opponentId).emit("guess_missed", color);

    io.to(roomCode).emit("turn_changed", {
      turn: room.turn + 1
    });

    return;
  }

  room.status = "removing";
  room.target = color;

  socket.emit("waiting_for_removal");

  io.to(opponentId).emit("remove_candies", {
    color: color
  });
});
// Confirm candy elimination
socket.on("confirm_removal", () => {
  const roomCode = socket.data.roomCode;
  const room = rooms.get(roomCode);

  if (!room || room.status !== "removing") {
    socket.emit("room_error", "Invalid removal");
    return;
  }

  const playerIndex = room.players.indexOf(socket.id);

  if (playerIndex !== 1 - room.turn) {
    socket.emit("room_error", "Not authorised");
    return;
  }

  const stack = room.stacks[playerIndex];

  const index = stack.lastIndexOf(room.target);

  if (index === -1) return;

  const remaining = stack.slice(0, index);

  room.stacks[playerIndex] = remaining;
  room.hits[room.turn]++;
  room.target = null;

  socket.emit("stack_updated", remaining);

  if (remaining.length === 0) {
    room.status = "finished";

   const duration = Math.floor(
  (Date.now() - room.startTime) / 1000
);

io.to(roomCode).emit("game_over", {
  winner: room.turn + 1,

  guesses: room.guesses,

  hits: room.hits,

  misses: [
    room.guesses[0] - room.hits[0],
    room.guesses[1] - room.hits[1]
  ],

  eliminated: [
    room.size - room.stacks[1].length,
    room.size - room.stacks[0].length
  ],

  duration: duration
});

    return;
  }

  room.turn = playerIndex;
  room.status = "playing";

  io.to(roomCode).emit("turn_changed", {
    turn: room.turn + 1
  });
});
// Handle rematch requests
socket.on("request_rematch", () => {
  const roomCode = socket.data.roomCode;
  const room = rooms.get(roomCode);

  if (
    !room ||
    room.status !== "finished" ||
    room.players.length !== 2
  ) {
    socket.emit("room_error", "Rematch unavailable");
    return;
  }

  const playerIndex = room.players.indexOf(socket.id);

  if (playerIndex === -1) return;

  room.rematch[playerIndex] = true;

  socket.emit("rematch_waiting");

  if (room.rematch.every(Boolean)) {
    room.stacks = [[], []];
    room.locked = [false, false];
    room.guesses = [0, 0];
    room.hits = [0, 0];
    room.rematch = [false, false];
    room.turn = 0;
    room.target = null;
    room.startTime = null;
    room.status = "building";

    io.to(roomCode).emit("rematch_started");

    console.log("Rematch started:", roomCode);
  } else {
    socket.to(roomCode).emit("rematch_requested");
  }
});
  // Handle disconnection
  socket.on("disconnect", () => {
    console.log("Player disconnected:", socket.id);

    const roomCode = socket.data.roomCode;

    if (!roomCode) return;

    const room = rooms.get(roomCode);

    if (!room) return;

    room.players = room.players.filter(
      id => id !== socket.id
    );

    if (room.players.length === 0) {
      rooms.delete(roomCode);
      console.log("Room deleted:", roomCode);
    } else {
      io.to(roomCode).emit(
        "opponent_disconnected",
        "Your opponent disconnected"
      );

      room.status = "waiting";
room.stacks = [[], []];
room.locked = [false, false];
room.turn = 0;
room.rematch = [false, false];
    }
  });
});

// Start server
const PORT = 3000;

server.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const cors = require("cors");

const app = express();

const CLIENT_URL =
  process.env.CLIENT_URL || "http://localhost:5173";

app.use(cors({
  origin: CLIENT_URL
}));
app.use(express.json());

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: CLIENT_URL
  }
});

// Server health check
app.get("/", (req, res) => {
  res.send("Colour Roulette server is running!");
});

// Store active rooms
const rooms = new Map();
const sessions = new Map();

const RECONNECT_TIME = 30000;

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
function closeRoom(roomCode) {
  const room = rooms.get(roomCode);

  if (!room) return;

  for (const [sessionId, session] of sessions) {
    if (session.roomCode === roomCode) {
      clearTimeout(session.timer);
      sessions.delete(sessionId);
    }
  }

  for (const playerId of room.players) {
    const player = io.sockets.sockets.get(playerId);

    if (player) {
      player.leave(roomCode);
      player.data.roomCode = null;
    }
  }

  rooms.delete(roomCode);
}

function getMatchStats(room, winner) {
  return {
    winner,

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

    duration: room.startTime
      ? Math.floor(
          ((room.pausedAt ?? Date.now()) -
            room.startTime) / 1000
        )
      : 0
  };
}
io.use((socket, next) => {
  const sessionId = socket.handshake.auth.sessionId;

  if (
    typeof sessionId !== "string" ||
    !/^[a-f0-9-]{36}$/i.test(sessionId)
  ) {
    return next(new Error("Invalid session"));
  }

  const existing = sessions.get(sessionId);

  if (
    existing &&
    io.sockets.sockets.has(existing.socketId)
  ) {
    return next(new Error("Session already active"));
  }

  socket.data.sessionId = sessionId;

  next();
});

// Handle player connections
io.on("connection", (socket) => {
  console.log("Player connected:", socket.id);
  const sessionId = socket.data.sessionId;
const existingSession = sessions.get(sessionId);

if (existingSession) {
  const roomCode = existingSession.roomCode;
  const room = rooms.get(roomCode);

  if (room) {
    clearTimeout(existingSession.timer);

    const index = existingSession.playerIndex;

    room.players[index] = socket.id;

    existingSession.socketId = socket.id;
    existingSession.timer = null;
    existingSession.deadline = null;

    socket.data.roomCode = roomCode;

    socket.join(roomCode);

    const allConnected = room.players.every(
      id => io.sockets.sockets.has(id)
    );

    if (allConnected) {
      if (room.startTime && room.pausedAt) {
        room.startTime += Date.now() - room.pausedAt;
      }

      room.paused = false;
      room.pausedAt = null;
    }

    socket.emit("session_restored", {
      roomCode,
      playerNumber: index + 1,
      size: room.size,
      stack: room.stacks[index],
      locked: room.locked[index],
      turn: room.turn + 1,
      status: room.status,
      paused: Boolean(room.paused),
      target:
        room.status === "removing" &&
        index !== room.turn
          ? room.target
          : null
    });

    if (allConnected) {
      io.to(roomCode).emit("player_reconnected");
    }

    console.log("Player reconnected:", roomCode);

  } else {
    sessions.delete(sessionId);
  }
}
socket.use(([event], next) => {
  const room = rooms.get(socket.data.roomCode);

  const gameEvents = [
    "lock_stack",
    "guess_color",
    "confirm_removal",
    "request_rematch"
  ];

  if (room?.paused && gameEvents.includes(event)) {
    socket.emit(
      "room_error",
      "Waiting for opponent to reconnect"
    );

    return;
  }

  next();
});
socket.on("resume_game", () => {
  const sessionId = socket.data.sessionId;
  const session = sessions.get(sessionId);

  if (!session) {
    socket.emit("room_error", "No active session found");
    return;
  }

  const roomCode = session.roomCode;
  const room = rooms.get(roomCode);

  if (!room) {
    socket.emit("room_error", "Room has expired");
    return;
  }

  if (session.deadline && Date.now() >= session.deadline) {
    socket.emit("room_error", "Reconnection time expired");
    return;
  }

  const index = session.playerIndex;

  if (
    session.socketId !== socket.id &&
    io.sockets.sockets.has(session.socketId)
  ) {
    socket.emit("room_error", "Session already active");
    return;
  }

  clearTimeout(session.timer);

  room.players[index] = socket.id;

  session.socketId = socket.id;
  session.timer = null;
  session.deadline = null;

  socket.data.roomCode = roomCode;
  socket.join(roomCode);

  const allConnected = room.players.every(
    id => io.sockets.sockets.has(id)
  );

  if (allConnected) {
    if (room.startTime && room.pausedAt) {
      room.startTime += Date.now() - room.pausedAt;
    }

    room.paused = false;
    room.pausedAt = null;
  }

  socket.emit("session_restored", {
    roomCode,
    playerNumber: index + 1,
    size: room.size,
    stack: room.stacks[index],
    locked: room.locked[index],
    turn: room.turn + 1,
    status: room.status,
    paused: Boolean(room.paused),
    target:
      room.status === "removing" &&
      index !== room.turn
        ? room.target
        : null
  });

  if (allConnected) {
    io.to(roomCode).emit("player_reconnected");
  }

  console.log("Manual reconnection:", roomCode);
});
  // Create a room
  socket.on("create_room", (size) => {
    if (![12, 15, 17].includes(size)) {
      console.log("Create room request received:", size);
console.log("Existing room:", socket.data.roomCode);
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
sessions.set(socket.data.sessionId, {
  socketId: socket.id,
  roomCode: roomCode,
  playerIndex: 0,
  timer: null,
  deadline: null
});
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
  console.log("Join rejected: Room is full", roomCode);

  socket.emit(
    "room_error",
    "Room is full. Only two players are allowed."
  );

  return;
}
if (room.paused) {
  socket.emit(
    "room_error",
    "Waiting for a player to reconnect"
  );
  return;
}
    room.players.push(socket.id);

    socket.join(roomCode);
    socket.data.roomCode = roomCode;
    sessions.set(socket.data.sessionId, {
  socketId: socket.id,
  roomCode: roomCode,
  playerIndex: 1,
  timer: null,
  deadline: null
});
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
// Handle voluntary room exit
socket.on("leave_room", () => {
  const roomCode = socket.data.roomCode;

  if (roomCode) {
    socket.to(roomCode).emit("opponent_left");

    closeRoom(roomCode);
  }

  socket.emit("room_left");
});
  // Handle disconnection
  // Handle temporary disconnection
socket.on("disconnect", (reason) => {
  console.log("Disconnection detected:", socket.id);
  console.log("Reason:", reason);
  const sessionId = socket.data.sessionId;
  const session = sessions.get(sessionId);

  if (!session || session.socketId !== socket.id) {
    return;
  }

  const roomCode = session.roomCode;
  const room = rooms.get(roomCode);

  if (!room) {
    sessions.delete(sessionId);
    return;
  }

  console.log("Player disconnected:", socket.id);

  room.paused = true;
  room.pausedAt ??= Date.now();

  session.deadline = Date.now() + RECONNECT_TIME;

  io.to(roomCode).emit("opponent_reconnecting", {
    deadline: session.deadline
  });

  session.timer = setTimeout(() => {
    if (sessions.get(sessionId) !== session) return;
    if (rooms.get(roomCode) !== room) return;

    const opponentIndex = 1 - session.playerIndex;

    const opponentId = room.players[opponentIndex];

    const opponent = io.sockets.sockets.get(opponentId);

    if (
      opponent &&
      (room.status === "playing" ||
        room.status === "removing")
    ) {
      const stats = getMatchStats(
        room,
        opponentIndex + 1
      );

      opponent.emit("game_over", {
        ...stats,
        reason: "disconnect"
      });
    } else if (opponent) {
      opponent.emit("opponent_left");
    }

    closeRoom(roomCode);

    console.log("Reconnection expired:", roomCode);

  }, RECONNECT_TIME);
});
});

// Start server
const PORT = process.env.PORT || 3000;

server.listen(PORT, "0.0.0.0", () => {
  console.log(`Server running on port ${PORT}`);
});


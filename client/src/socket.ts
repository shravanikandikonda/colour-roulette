import { io } from "socket.io-client";

let sessionId = sessionStorage.getItem("sessionId");

if (!sessionId) {
  sessionId = crypto.randomUUID();
  sessionStorage.setItem("sessionId", sessionId);
}

const SERVER_URL =
  import.meta.env.VITE_SERVER_URL || "http://localhost:3000";

export const socket = io(SERVER_URL, {
  autoConnect: false,

  auth: {
    sessionId
  },

  reconnection: true,
  reconnectionAttempts: 15,
  reconnectionDelay: 1000,
  reconnectionDelayMax: 3000
});
socket.on("connect", () => {
  console.log("Connected:", socket.id);
});

socket.on("disconnect", (reason) => {
  console.log("Disconnected:", reason);
});

socket.on("connect_error", (error) => {
  console.log("Connection error:", error.message);
});

socket.on("session_restored", () => {
  console.log("Session restored successfully");
});

socket.on("opponent_reconnecting", () => {
  console.log("Opponent reconnecting");
});

socket.on("player_reconnected", () => {
  console.log("Opponent reconnected");
});
if (import.meta.env.DEV) {
  Object.assign(window, { gameSocket: socket });
}
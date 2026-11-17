import { createServer } from "node:http";
import express from "express";
import { Server } from "socket.io";

const STUDENT = { name: "Туболев М. Р.", group: "ІП-34", variant: 16 } as const;
const AUTO_INTERVAL_MS = (10 + STUDENT.variant) * 1000;
const PORT = Number(process.env.PORT ?? 3000);

type MessageKind = "user" | "system" | "auto";

type ChatMessage = {
  kind: MessageKind;
  author: string;
  text: string;
  at: string;
};

type ServerToClient = {
  "chat message": (message: ChatMessage) => void;
  "online": (names: string[]) => void;
};

type ClientToServer = {
  "join": (name: string) => void;
  "chat message": (text: string) => void;
};

type SocketData = { name?: string };

const app = express();
const httpServer = createServer(app);
const io = new Server<ClientToServer, ServerToClient, never, SocketData>(httpServer);

app.use(express.static(new URL("./public", import.meta.url).pathname));

function message(kind: MessageKind, author: string, text: string): ChatMessage {
  return { kind, author, text, at: new Date().toISOString() };
}

async function broadcastOnline() {
  const sockets = await io.fetchSockets();
  const names = sockets.flatMap((s) => (s.data.name ? [s.data.name] : []));
  io.emit("online", names);
}

io.on("connection", (socket) => {
  socket.on("join", (rawName) => {
    const name = rawName.trim().slice(0, 32);
    if (!name || socket.data.name) return;

    socket.data.name = name;
    socket.emit("chat message", message("system", "Сервер", `Вітаємо в чаті, ${name}!`));
    socket.broadcast.emit("chat message", message("system", "Сервер", `${name} приєднується до чату`));
    void broadcastOnline();
  });

  socket.on("chat message", (rawText) => {
    const text = rawText.trim().slice(0, 1000);
    if (!socket.data.name || !text) return;
    io.emit("chat message", message("user", socket.data.name, text));
  });

  socket.on("disconnect", () => {
    if (!socket.data.name) return;
    io.emit("chat message", message("system", "Сервер", `${socket.data.name} залишає чат`));
    void broadcastOnline();
  });
});

const autoText = `Автоматичне повідомлення від ст. ${STUDENT.name} гр. ${STUDENT.group} Варіант ${STUDENT.variant}`;
setInterval(() => io.emit("chat message", message("auto", "Бот", autoText)), AUTO_INTERVAL_MS);

httpServer.listen(PORT, () => {
  console.log(`Chat: http://localhost:${PORT} (автоповідомлення кожні ${AUTO_INTERVAL_MS / 1000} с)`);
});

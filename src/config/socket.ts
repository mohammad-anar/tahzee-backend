import colors from "colors";
import { Server, Socket } from "socket.io";
import env from "./env.js";

let io: Server | null = null;
const socketMap: Map<string, Set<string>> = new Map();

export const initSocket = (server: any) => {
  const allowAllOrigins =
    env.cors_origins.length === 0 || env.cors_origins.includes("*");

  io = new Server(server, {
    pingTimeout: 60000,
    cors: {
      origin: allowAllOrigins ? true : env.cors_origins,
      credentials: true,
    },
  });

  io.on("connection", (socket: Socket) => {
    console.log(colors.green("A user connected via socket: " + socket.id));

    socket.on("register", (id: string) => {
      if (!id) return;
      if (!socketMap.has(id)) socketMap.set(id, new Set());
      socketMap.get(id)!.add(socket.id);
      console.log(colors.blue(`Registered socket ${socket.id} for ID ${id}`));
    });

    socket.on("disconnect", () => {
      console.log(colors.red(`Socket disconnected: ${socket.id}`));
      for (const [id, sockets] of socketMap.entries()) {
        if (sockets.has(socket.id)) {
          sockets.delete(socket.id);
          if (sockets.size === 0) socketMap.delete(id);
        }
      }
    });

    socket.on("join_room", (roomId: string) => {
      if (!roomId) return;
      socket.join(roomId);
      console.log(colors.blue(`Socket ${socket.id} joined room ${roomId}`));
    });

    socket.on("leave_room", (roomId: string) => {
      if (!roomId) return;
      socket.leave(roomId);
      console.log(colors.gray(`Socket ${socket.id} left room ${roomId}`));
    });
  });

  return io;
};

export const getIO = (): Server => {
  if (!io) {
    throw new Error("Socket.io is not initialized!");
  }
  return io;
};

export const getSocketIds = (id: string): string[] => {
  return Array.from(socketMap.get(id) || []);
};

export interface NewOrderNotificationPayload {
  id: string;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  totalAmount: number;
  createdAt: Date | string;
}

export const emitNewOrderNotification = (
  payload: NewOrderNotificationPayload,
) => {
  if (!io) return;
  io.to("admins").emit("new_order", payload);
};

export default {
  initSocket,
  getIO,
  getSocketIds,
  emitNewOrderNotification,
};

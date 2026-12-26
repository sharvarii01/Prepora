import mongoose from "mongoose";
import { env } from "./env";

export type DatabaseConnectionState =
  | "connected"
  | "connecting"
  | "disconnected"
  | "disconnecting"
  | "unconfigured";

const READY_STATE_MAP: Record<number, DatabaseConnectionState> = {
  0: "disconnected",
  1: "connected",
  2: "connecting",
  3: "disconnecting",
};

let listenersRegistered = false;

function registerConnectionListeners(): void {
  if (listenersRegistered) return;
  listenersRegistered = true;

  mongoose.connection.on("connected", () => {
    console.info(`[DB] MongoDB connected (${mongoose.connection.host}/${mongoose.connection.name})`);
  });

  mongoose.connection.on("error", (err) => {
    console.error("[DB] MongoDB connection error:", err.message);
  });

  mongoose.connection.on("disconnected", () => {
    console.warn("[DB] MongoDB disconnected");
  });
}

export async function connectDatabase(): Promise<DatabaseConnectionState> {
  if (!env.MONGODB_URI) {
    console.warn(
      "[DB] MONGODB_URI is not configured. Server will start without an active database connection."
    );
    return "unconfigured";
  }

  if (mongoose.connection.readyState === 1) {
    return "connected";
  }

  registerConnectionListeners();

  try {
    await mongoose.connect(env.MONGODB_URI, {
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 45000,
      maxPoolSize: 10,
      minPoolSize: 1,
    });
    return "connected";
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown database connection error";
    console.error(`[DB] Failed to connect to MongoDB: ${message}`);

    if (env.isProduction) {
      throw error;
    }

    return "disconnected";
  }
}

export async function disconnectDatabase(): Promise<void> {
  if (mongoose.connection.readyState === 0) {
    return;
  }

  await mongoose.connection.close();
  console.info("[DB] MongoDB connection closed gracefully");
}

export function getDatabaseStatus(): {
  state: DatabaseConnectionState;
  configured: boolean;
  host: string | null;
  database: string | null;
} {
  if (!env.MONGODB_URI) {
    return {
      state: "unconfigured",
      configured: false,
      host: null,
      database: null,
    };
  }

  const state = READY_STATE_MAP[mongoose.connection.readyState] ?? "disconnected";

  return {
    state,
    configured: true,
    host: state === "connected" ? mongoose.connection.host : null,
    database: state === "connected" ? mongoose.connection.name : null,
  };
}

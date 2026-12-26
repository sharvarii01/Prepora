const DEFAULT_API_URL = "http://localhost:4001/api/v1";

export const publicEnv = {
  apiUrl: (process.env.NEXT_PUBLIC_API_URL || DEFAULT_API_URL).replace(/\/+$/, ""),
  appName: process.env.NEXT_PUBLIC_APP_NAME || "PREPORA",
} as const;

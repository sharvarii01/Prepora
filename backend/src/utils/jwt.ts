import jwt, { type SignOptions } from "jsonwebtoken";
import { env } from "../config/env";
import type { UserRole } from "../models/user.model";

export interface AccessTokenPayload {
  sub: string;
  sid: string;
  role: UserRole;
  typ: "access";
}

export interface RefreshTokenPayload {
  sub: string;
  sid: string;
  jti: string;
  typ: "refresh";
}

export function signAccessToken(payload: Omit<AccessTokenPayload, "typ">): string {
  const options: SignOptions = {
    expiresIn: env.JWT_ACCESS_EXPIRES_IN as SignOptions["expiresIn"],
    algorithm: "HS256",
  };
  return jwt.sign({ ...payload, typ: "access" }, env.JWT_SECRET, options);
}

export function signRefreshToken(payload: Omit<RefreshTokenPayload, "typ">): string {
  const options: SignOptions = {
    expiresIn: env.JWT_REFRESH_EXPIRES_IN as SignOptions["expiresIn"],
    algorithm: "HS256",
  };
  return jwt.sign({ ...payload, typ: "refresh" }, env.JWT_REFRESH_SECRET, options);
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  const decoded = jwt.verify(token, env.JWT_SECRET, {
    algorithms: ["HS256"],
  }) as AccessTokenPayload;

  if (decoded.typ !== "access" || !decoded.sub || !decoded.sid) {
    throw new Error("Invalid access token payload");
  }
  return decoded;
}

export function verifyRefreshToken(token: string): RefreshTokenPayload {
  const decoded = jwt.verify(token, env.JWT_REFRESH_SECRET, {
    algorithms: ["HS256"],
  }) as RefreshTokenPayload;

  if (decoded.typ !== "refresh" || !decoded.sub || !decoded.sid || !decoded.jti) {
    throw new Error("Invalid refresh token payload");
  }
  return decoded;
}

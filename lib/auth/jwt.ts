import jwt from "jsonwebtoken";

export type SessionPayload = {
  sub: string;
  email: string;
  sessionVersion: number;
};

export function signSessionToken(payload: SessionPayload): string {
  return jwt.sign(payload, process.env.JWT_SECRET!, { algorithm: "HS256", expiresIn: "7d" });
}

export function verifySessionToken(token: string): SessionPayload | null {
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET!, {algorithms: ["HS256"]});

    if (
      typeof payload === "string" ||
      typeof payload.sub !== "string" ||
      typeof payload.email !== "string" ||
      typeof payload.sessionVersion !== "number" ||
      !Number.isSafeInteger(payload.sessionVersion) ||
      payload.sessionVersion < 0
    ) {
        return null;
      }
      
      return {
        sub: payload.sub,
        email: payload.email,
        sessionVersion: payload.sessionVersion
      };
  } catch {
    return null;
  }
}

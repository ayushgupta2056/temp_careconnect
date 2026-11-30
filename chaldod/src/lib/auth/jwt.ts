import { jwtVerify, SignJWT } from "jose";

/** Edge/Node-safe session token helpers (used by proxy.ts and server code). */
export const SESSION_COOKIE = "cd_session";
export const SESSION_TTL_S = 60 * 60 * 12; // 12h — a volunteer shift / admin day

export type SessionPayload = {
  sub: string; // profile id, or "pin:<eventId>" for PIN volunteers
  role: "admin" | "volunteer";
  name: string;
  /** PIN volunteers are scoped to exactly one event. */
  eventId?: string;
};

function key(secret: string) {
  return new TextEncoder().encode(secret);
}

export async function signSession(p: SessionPayload, secret: string): Promise<string> {
  return new SignJWT({ role: p.role, name: p.name, eventId: p.eventId })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(p.sub)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_S}s`)
    .setIssuer("chaldod")
    .sign(key(secret));
}

export async function verifySession(token: string | undefined, secret: string): Promise<SessionPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key(secret), { issuer: "chaldod", algorithms: ["HS256"] });
    const role = payload.role;
    if ((role !== "admin" && role !== "volunteer") || typeof payload.sub !== "string") return null;
    return {
      sub: payload.sub,
      role,
      name: typeof payload.name === "string" ? payload.name : "",
      eventId: typeof payload.eventId === "string" ? payload.eventId : undefined,
    };
  } catch {
    return null;
  }
}

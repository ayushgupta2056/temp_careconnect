import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { env } from "../env";
import { getDb, schema as s } from "../db";
import { SESSION_COOKIE, SESSION_TTL_S, signSession, verifySession, type SessionPayload } from "./jwt";

export async function setSession(p: SessionPayload) {
  const token = await signSession(p, env.sessionSecret);
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: env.isProd,
    path: "/",
    maxAge: SESSION_TTL_S,
  });
}

export async function clearSession() {
  (await cookies()).delete(SESSION_COOKIE);
}

/** Verified session or null. Also re-checks the profile is still active (revocation). */
export async function getSession(): Promise<SessionPayload | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const session = await verifySession(token, env.sessionSecret);
  if (!session) return null;
  if (session.sub.startsWith("pin:")) {
    const pinId = session.sub.split(":")[2];
    if (!pinId) return session; // shared event PIN
    const db = await getDb();
    const [np] = await db.select({ id: s.scannerPins.id }).from(s.scannerPins).where(and(eq(s.scannerPins.id, pinId), eq(s.scannerPins.active, true)));
    return np ? session : null; // revoked PIN → signed out
  }
  const db = await getDb();
  const [p] = await db
    .select({ id: s.profiles.id, role: s.profiles.role })
    .from(s.profiles)
    .where(and(eq(s.profiles.id, session.sub), eq(s.profiles.active, true)));
  if (!p || p.role !== session.role) return null;
  return session;
}

export class AuthError extends Error {
  constructor(public status: 401 | 403) {
    super(status === 401 ? "Not signed in" : "Forbidden");
  }
}

/** For server actions / route handlers: throws AuthError. Admin satisfies any role. */
export async function requireRole(role: "admin" | "volunteer"): Promise<SessionPayload> {
  const session = await getSession();
  if (!session) throw new AuthError(401);
  if (role === "admin" && session.role !== "admin") throw new AuthError(403);
  return session;
}

/** For pages: redirects to login instead of throwing. */
export async function requirePageRole(role: "admin" | "volunteer"): Promise<SessionPayload> {
  const session = await getSession();
  const login = role === "admin" ? "/admin/login" : "/scan/login";
  if (!session) redirect(login);
  if (role === "admin" && session.role !== "admin") redirect(login);
  return session;
}

/** Volunteers may only scan for events they're assigned to (PIN sessions: their one event). */
export async function canScanEvent(session: SessionPayload, eventId: string): Promise<boolean> {
  if (session.role === "admin") return true;
  if (session.eventId) return session.eventId === eventId;
  const db = await getDb();
  const [row] = await db
    .select({ id: s.volunteerAssignments.id })
    .from(s.volunteerAssignments)
    .where(and(eq(s.volunteerAssignments.profileId, session.sub), eq(s.volunteerAssignments.eventId, eventId)));
  return !!row;
}

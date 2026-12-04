import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

export const SESSION_COOKIE_NAME = "dropvault_session";
export const SESSION_DURATION_SECONDS = 60 * 60 * 24 * 7; // 7 days

function getSecretKey() {
  const secret = process.env.AUTH_SECRET || process.env.JWT_SECRET;
  if (!secret) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("AUTH_SECRET environment variable is required in production.");
    }
    return new TextEncoder().encode("dropvault-local-dev-secret-change-me");
  }
  return new TextEncoder().encode(secret);
}

/** Create a signed JWT containing basic user identity fields. */
export async function signSessionToken({ userId, name, email }) {
  return new SignJWT({ sub: String(userId), name, email })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DURATION_SECONDS}s`)
    .sign(getSecretKey());
}

/** Verify a session JWT and return its payload, or null if invalid/expired. */
export async function verifySessionToken(token) {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    if (!payload.sub || !payload.email) return null;
    return {
      id: String(payload.sub),
      name: String(payload.name || ""),
      email: String(payload.email),
    };
  } catch {
    return null;
  }
}

/** Read and verify the current user from the HTTP-only session cookie. */
export async function getSessionUser() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(token);
}

/** Attach an HTTP-only session cookie to a NextResponse. */
export function attachSessionCookie(response, token) {
  response.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_DURATION_SECONDS,
  });
  return response;
}

/** Clear the session cookie on a NextResponse. */
export function clearSessionCookie(response) {
  response.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  return response;
}

/** Build a JSON response with a signed session cookie for the given user. */
export async function createAuthenticatedResponse(user, status = 200) {
  const userPayload = {
    id: String(user._id),
    name: user.name,
    email: user.email,
  };
  const token = await signSessionToken({
    userId: userPayload.id,
    name: userPayload.name,
    email: userPayload.email,
  });
  const response = NextResponse.json({ user: userPayload }, { status });
  return attachSessionCookie(response, token);
}

const UNLOCK_COOKIE_PREFIX = "dropvault_unlock_";
const UNLOCK_DURATION_SECONDS = 60 * 60; // 1 hour

export function getShareUnlockCookieName(shareId) {
  return `${UNLOCK_COOKIE_PREFIX}${shareId}`;
}

/** Create a signed short-lived JWT proving the client unlocked a password-protected share. */
export async function signShareUnlockToken(shareId) {
  return new SignJWT({ shareId, type: "share_unlock" })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${UNLOCK_DURATION_SECONDS}s`)
    .sign(getSecretKey());
}

/** Verify whether the current request cookies contain a valid unlock token for shareId. */
export async function hasShareUnlockCookie(shareId) {
  const cookieStore = await cookies();
  const token = cookieStore.get(getShareUnlockCookieName(shareId))?.value;
  if (!token) return false;
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    return payload.type === "share_unlock" && payload.shareId === shareId;
  } catch {
    return false;
  }
}

/** Attach an HTTP-only share unlock cookie to a NextResponse. */
export function attachShareUnlockCookie(response, shareId, token) {
  response.cookies.set(getShareUnlockCookieName(shareId), token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: UNLOCK_DURATION_SECONDS,
  });
  return response;
}

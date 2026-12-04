import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { connectDB } from "@/backend/config/mongodb";
import {
  clearSessionCookie,
  createAuthenticatedResponse,
  getSessionUser,
} from "@/backend/lib/auth";
import User from "@/backend/models/User";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function parseJsonBody(request) {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

/** Register a new user account in MongoDB and issue an HTTP-only session cookie. */
export async function registerUser(request) {
  const body = await parseJsonBody(request);
  if (!body) {
    return NextResponse.json(
      { error: "Invalid request payload." },
      { status: 400 }
    );
  }

  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const email =
    typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body?.password === "string" ? body.password : "";

  if (name.length < 2 || name.length > 80) {
    return NextResponse.json(
      { error: "Name must be between 2 and 80 characters." },
      { status: 400 }
    );
  }

  if (!EMAIL_REGEX.test(email)) {
    return NextResponse.json(
      { error: "Please enter a valid email address." },
      { status: 400 }
    );
  }

  if (password.length < 6 || password.length > 72) {
    return NextResponse.json(
      { error: "Password must be between 6 and 72 characters." },
      { status: 400 }
    );
  }

  try {
    await connectDB();

    const existingUser = await User.findOne({ email }).lean();
    if (existingUser) {
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 409 }
      );
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const user = await User.create({ name, email, passwordHash });

    return createAuthenticatedResponse(user, 201);
  } catch (error) {
    if (error?.code === 11000) {
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 409 }
      );
    }

    console.error("Register error:", error);
    return NextResponse.json(
      { error: "Unable to create account right now. Check database connection." },
      { status: 500 }
    );
  }
}

/** Authenticate an existing user by email and password and set session cookie. */
export async function loginUser(request) {
  const body = await parseJsonBody(request);
  if (!body) {
    return NextResponse.json(
      { error: "Invalid request payload." },
      { status: 400 }
    );
  }

  const email =
    typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body?.password === "string" ? body.password : "";

  if (!email || !password) {
    return NextResponse.json(
      { error: "Email and password are required." },
      { status: 400 }
    );
  }

  try {
    await connectDB();

    const user = await User.findOne({ email }).select("+passwordHash");
    if (!user) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    return createAuthenticatedResponse(user, 200);
  } catch (error) {
    console.error("Login error:", error);
    return NextResponse.json(
      { error: "Unable to sign in right now. Check database connection." },
      { status: 500 }
    );
  }
}

/** Sign out the current user by clearing the session cookie. */
export async function logoutUser() {
  const response = NextResponse.json({ success: true });
  return clearSessionCookie(response);
}

/** Return the currently authenticated session user, or 401 if unauthenticated. */
export async function getCurrentUser() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ user: null }, { status: 401 });
  }
  return NextResponse.json({ user });
}

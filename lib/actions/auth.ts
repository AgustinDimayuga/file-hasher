"use server";

import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { signSessionToken } from "@/lib/auth/jwt";
import { SESSION_COOKIE } from "@/lib/auth/constants";

const BCRYPT_ROUNDS = 12;
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7;

export type AuthResult = { success: true; token: string } | { success: false; error: string };

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

async function setSessionCookie(token: string) {
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: false,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

export async function signUp(_prevState: AuthResult | null, formData: FormData): Promise<AuthResult> {
  const firstName = String(formData.get("firstName") ?? "").trim();
  const lastName = String(formData.get("lastName") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const confirmPassword = String(formData.get("confirmPassword") ?? "");

  if (!firstName || !lastName || !email || !password) {
    return { success: false, error: "All fields are required." };
  }
  if (!isValidEmail(email)) {
    return { success: false, error: "Enter a valid email address." };
  }
  if (password.length < 8) {
    return { success: false, error: "Password must be at least 8 characters." };
  }
  if (password !== confirmPassword) {
    return { success: false, error: "Passwords do not match." };
  }

  const supabase = createSupabaseServerClient();

  const { data: existing } = await supabase.from("users").select("id").eq("email", email).maybeSingle();

  if (existing) {
    return { success: false, error: "An account with that email already exists." };
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

  const { data: user, error } = await supabase
    .from("users")
    .insert({ email, password_hash: passwordHash, full_name: `${firstName} ${lastName}` })
    .select("id, email")
    .single();

  if (error || !user) {
    return { success: false, error: "Could not create account." };
  }

  const token = signSessionToken({ sub: user.id, email: user.email });
  await setSessionCookie(token);
  revalidatePath("/dashboard", "layout");

  return { success: true, token };
}

export async function logIn(_prevState: AuthResult | null, formData: FormData): Promise<AuthResult> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");

  const genericError: AuthResult = { success: false, error: "Invalid email or password." };

  if (!email || !password) {
    return genericError;
  }

  const supabase = createSupabaseServerClient();

  const { data: user } = await supabase
    .from("users")
    .select("id, email, password_hash")
    .eq("email", email)
    .maybeSingle();

  if (!user) return genericError;

  const passwordMatches = await bcrypt.compare(password, user.password_hash);
  if (!passwordMatches) return genericError;

  const token = signSessionToken({ sub: user.id, email: user.email });
  await setSessionCookie(token);
  revalidatePath("/dashboard", "layout");

  return { success: true, token };
}

export async function logOut() {
  (await cookies()).delete(SESSION_COOKIE);
  revalidatePath("/dashboard", "layout");
}

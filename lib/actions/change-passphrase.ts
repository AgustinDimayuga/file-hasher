"use server";

import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { getCurrentUser } from "@/lib/auth/current-user";
import { SESSION_COOKIE } from "../auth/constants";
import { createSupabaseServerClient } from "../supabase/server";

const BCRYPT_ROUNDS = 12;

export type ChangePassphraseResult =
  | { success: true }
  | { success: false; error: string };

export async function changePassphrase(
  formData: FormData,
): Promise<ChangePassphraseResult> {
  const user = await getCurrentUser();

  if (!user) {
    return { success: false, error: "Please log in again" };
  }

  const currentPassphrase = formData.get("currentPassphrase");
  const newPassphrase = formData.get("newPassphrase");

  if (
    typeof currentPassphrase !== "string" ||
    typeof newPassphrase !== "string" ||
    !currentPassphrase ||
    currentPassphrase.length > 1024 ||
    !/^[a-z]+(?: [a-z]+){5}$/.test(newPassphrase) ||
    new TextEncoder().encode(newPassphrase).length > 72
  ) {
    return {
      success: false,
      error: "Enter your current passphrase and save a new six-word passphrase",
    };
  }

  const supabase = createSupabaseServerClient();

  const { data: allowed, error: limitedError } = await supabase.rpc(
    "consume_passphrase_attempt",
    { p_user_id: user.id },
  );

  if (limitedError) {
    return {
      success: false,
      error: "Could not verify attempts, try again later",
    };
  }

  if (allowed !== true) {
    return {
      success: false,
      error: "Too many attempts, try again in 15 minutes",
    };
  }

  const { data: account, error: accountError } = await supabase
    .from("users")
    .select("password_hash, session_version")
    .eq("id", user.id)
    .maybeSingle();

  if (
    accountError ||
    !account ||
    account.session_version !== user.sessionVersion
  ) {
    return {
      success: false,
      error: "Your session is no longer valid, please log in again",
    };
  }

  if (!(await bcrypt.compare(currentPassphrase, account.password_hash))) {
    return { success: false, error: "The current passphrase is incorrect" };
  }

  if (await bcrypt.compare(newPassphrase, account.password_hash)) {
    return { success: false, error: "Choose a different passphrase" };
  }

  const passwordHash = await bcrypt.hash(newPassphrase, BCRYPT_ROUNDS);

  const { data: updated, error: updateError } = await supabase
    .from("users")
    .update({
      password_hash: passwordHash,
      session_version: account.session_version + 1,
    })
    .eq("id", user.id)
    .eq("password_hash", account.password_hash)
    .eq("session_version", account.session_version)
    .select("id")
    .maybeSingle();

  if (updateError || !updated) {
    return {
      success: false,
      error: "Could not change passphrase, reload and try again",
    };
  }

  (await cookies()).delete(SESSION_COOKIE);

  return { success: true };
}

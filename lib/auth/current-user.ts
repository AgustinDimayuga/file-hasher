import { cache } from "react";
import { cookies } from "next/headers";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { verifySessionToken } from "./jwt";
import { SESSION_COOKIE } from "./constants";

export type CurrentUser = {
  id: string;
  email: string;
  full_name: string;
  sessionVersion: number;
};

export async function getSessionUser(token: string | undefined): Promise<CurrentUser | null> {
  if (!token) return null;

  const payload = verifySessionToken(token);
  if (!payload) return null;

  const supabase = createSupabaseServerClient();
  const {data, error} = await supabase
    .from("users")
    .select("id, email, full_name, session_version")
    .eq("id", payload.sub)
    .maybeSingle();

  if (
    error ||
    !data ||
    data.session_version !== payload.sessionVersion
  ) {
    return null;
  }

  return {
    id: data.id,
    email: data.email,
    full_name: data.full_name,
    sessionVersion: data.session_version
  };
}

export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return getSessionUser(token);
});

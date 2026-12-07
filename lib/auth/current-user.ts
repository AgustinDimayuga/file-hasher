import { cache } from "react";
import { cookies } from "next/headers";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { verifySessionToken } from "./jwt";
import { SESSION_COOKIE } from "./constants";

export type CurrentUser = {
  id: string;
  email: string;
  full_name: string;
};

export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const payload = verifySessionToken(token);
  if (!payload) return null;

  const supabase = createSupabaseServerClient();
  const { data, error } = await supabase
    .from("users")
    .select("id, email, full_name")
    .eq("id", payload.sub)
    .single();

  if (error || !data) return null;

  return data;
});

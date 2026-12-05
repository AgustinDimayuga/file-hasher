import { createSupabaseServerClient } from "@/lib/supabase/server";

export const CURRENT_USER_EMAIL = "guy@secureshare.test";

export type CurrentUser = {
  id: string;
  email: string;
  full_name: string;
};

export async function getCurrentUser(): Promise<CurrentUser> {
  const supabase = createSupabaseServerClient();

  const { data, error } = await supabase
    .from("users")
    .select("id, email, full_name")
    .eq("email", CURRENT_USER_EMAIL)
    .single();

  if (error || !data) {
    throw new Error("Current user not found");
  }

  return data;
}

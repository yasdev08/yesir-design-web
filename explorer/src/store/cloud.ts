import type { SupabaseClient } from "@supabase/supabase-js";
import { currentWorkspace, readWorkspace } from "./backup";
import { useApp } from "./app-store";

const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
/** Cloud copy is optional: without these two variables the app is entirely local. */
export const cloudEnabled = !!URL_ && !!KEY;

let client: Promise<SupabaseClient> | null = null;
const db = () => (client ??= import("@supabase/supabase-js").then((m) => m.createClient(URL_!, KEY!)));

export async function cloudUser(): Promise<string | null> {
  const { data } = await (await db()).auth.getSession();
  return data.session?.user.email ?? null;
}
export async function signIn(email: string) {
  const { error } = await (await db()).auth.signInWithOtp({ email, options: { emailRedirectTo: `${location.origin}/settings` } });
  if (error) throw new Error(error.message);
}
export const signOut = async () => void (await (await db()).auth.signOut());

async function userId() {
  const { data } = await (await db()).auth.getUser();
  if (!data.user) throw new Error("Sign in first.");
  return data.user.id;
}
export async function saveToCloud() {
  const { error } = await (await db()).from("workspaces").upsert({ user_id: await userId(), data: currentWorkspace(), updated_at: new Date().toISOString() });
  if (error) throw new Error(error.message);
}
export async function loadFromCloud() {
  const { data, error } = await (await db()).from("workspaces").select("data").eq("user_id", await userId()).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error("Nothing has been saved to the cloud yet.");
  useApp.getState().replaceAll(readWorkspace(data.data));
}

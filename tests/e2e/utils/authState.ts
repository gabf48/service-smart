import fs from "fs";

type StoredSupabaseSession = {
  access_token: string;
  refresh_token: string;
};

export function readSupabaseSession(authFilePath: string): StoredSupabaseSession {
  const authState = JSON.parse(fs.readFileSync(authFilePath, "utf-8")) as {
    supabaseSession?: StoredSupabaseSession;
  };

  if (!authState.supabaseSession) {
    throw new Error(`Missing Supabase session in auth state: ${authFilePath}`);
  }

  return authState.supabaseSession;
}

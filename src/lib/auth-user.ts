import type { NextRequest } from "next/server";
import { getSessionFromRequest } from "@/lib/auth-session";
import { loadStore } from "@/lib/store";

export async function getAuthenticatedUser(request: NextRequest) {
  const session = await getSessionFromRequest(request);
  if (!session) {
    return null;
  }

  const store = await loadStore();
  const user = store.users.find((entry) => entry.id === session.userId);
  if (!user) {
    return null;
  }

  return user;
}

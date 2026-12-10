import { headers } from "next/headers";
import { cache } from "react";
import { getAuth } from "./auth";
import { isConfigured } from "./config";

export const currentUser = cache(async () => {
  if (!isConfigured()) return null;
  const session = await getAuth().api.getSession({ headers: await headers() });
  return session?.user ?? null;
});

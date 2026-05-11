import { auth } from "@/lib/auth";

// Delegate to better-auth per request. Written this way (rather than
// `export const { GET, POST } = toNextJsHandler(auth.handler)`) so that
// evaluating the module at build time does not access `auth.handler` —
// which through the Proxy in lib/auth.ts would eagerly init the Drizzle
// adapter and fail when DATABASE_URL isn't set.
async function handle(request: Request): Promise<Response> {
  return auth.handler(request);
}

export const GET = handle;
export const POST = handle;
export const PATCH = handle;
export const PUT = handle;
export const DELETE = handle;

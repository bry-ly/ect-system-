import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { lastLoginMethod, multiSession } from "better-auth/plugins";
import { db, schema } from "@/db/client";

/**
 * Main better-auth instance.
 *
 * - Drizzle adapter against Neon Postgres.
 * - Google OAuth only (per spec); email+password disabled.
 * - `role` and `studentNumber` are exposed to the session so server code
 *   can quickly authorize requests without a second DB trip.
 *
 * Lazy-initialized via Proxy so that `import { auth }` does NOT touch the
 * database. This matters at build time, where Next.js imports route
 * modules to inspect their exports; we don't want an empty DATABASE_URL
 * to crash the build. The first real property access (e.g. `auth.handler`,
 * `auth.api.getSession`) wires up the adapter.
 */
function build() {
  return betterAuth({
    baseURL: process.env.BETTER_AUTH_URL ?? "http://localhost:3000",
    secret: process.env.BETTER_AUTH_SECRET,
    database: drizzleAdapter(db(), {
      provider: "pg",
      schema: {
        user: schema.user,
        session: schema.session,
        account: schema.account,
        verification: schema.verification,
      },
      camelCase: true,
    }),
    emailAndPassword: { enabled: false },
    socialProviders: {
      google: {
        clientId: process.env.GOOGLE_CLIENT_ID ?? "",
        clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
      },
    },
    session: {
      // Session lifetime. Defaults shown for clarity.
      expiresIn: 60 * 60 * 24 * 7, // 7 days
      updateAge: 60 * 60 * 24,     // refresh expiry every day of use

      // Signed cookie cache so getSession() validates locally instead of
      // hitting Postgres on every navigation. Without this, the /admin/**
      // proxy and every Server Component that calls getSessionUser()
      // triggers two DB roundtrips per request. With it, better-auth
      // verifies the HMAC-signed cookie and only touches the DB when the
      // cache expires or when the session is revoked.
      //
      // maxAge tradeoff: a revoked session OR a role change remains
      // effective on the user's browser until the cookie cache expires.
      // 60 seconds keeps per-request reads fast while letting role
      // changes (via the Users admin page or the CLI) propagate within a
      // minute. Shorten further if immediate revocation is critical.
      cookieCache: {
        enabled: true,
        maxAge: 60, // 1 minute
      },
    },
    user: {
      additionalFields: {
        role: {
          type: "string",
          required: true,
          defaultValue: "student",
          input: false, // Never settable by sign-up flow; promoted by seed script.
          returned: true,
        },
        studentNumber: {
          type: "string",
          required: false,
          input: false,
          returned: true,
        },
      },
    },
    plugins: [
      // Tracks which auth method the user used last (stored in a cookie).
      // The UI reads this to badge the Google button with "Last used" so
      // returning users have a one-click path back in.
      lastLoginMethod(),

      // Allow multiple concurrent accounts in the same browser. Useful
      // for faculty/admin testing as a student, or switching between
      // personal + school accounts. `signOut()` revokes every session on
      // the device by default — switching accounts uses `setActive()`.
      multiSession({
        maximumSessions: 5,
      }),
    ],
  });
}

type AuthInstance = ReturnType<typeof build>;
let _auth: AuthInstance | undefined;
function getAuth(): AuthInstance {
  if (!_auth) _auth = build();
  return _auth;
}

export const auth = new Proxy({} as AuthInstance, {
  get(_target, prop, receiver) {
    return Reflect.get(getAuth() as object, prop, receiver);
  },
});

export type Auth = AuthInstance;

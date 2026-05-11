import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/guards";
import { canAccessAdmin } from "@/lib/role";
import AdminShell from "./admin-shell";

/**
 * /admin layout: re-checks auth server-side (defense-in-depth on top of the
 * proxy) and hands off to the client-side sidebar shell.
 */
export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const me = await getSessionUser();
  if (!me || !canAccessAdmin(me.role)) {
    redirect("/sign-in");
  }

  return (
    <AdminShell
      user={{
        id: me.id,
        name: me.name,
        email: me.email,
        image: me.image,
        role: me.role,
      }}
    >
      {children}
    </AdminShell>
  );
}

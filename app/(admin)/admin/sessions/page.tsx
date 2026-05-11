import { WarningIcon } from "@phosphor-icons/react/dist/ssr";
import { listSessions, listSectionsForFaculty } from "./actions";
import SessionsClient from "./sessions-client";

export default async function SessionsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const adminOnly = params.adminOnly === "1";

  const [sessions, sections] = await Promise.all([
    listSessions(),
    listSectionsForFaculty(),
  ]);

  return (
    <>
      {adminOnly && (
        <div
          className="border-destructive/30 bg-destructive/5 text-destructive mb-4 flex items-start gap-2 rounded-md border p-3 text-sm"
          role="alert"
        >
          <WarningIcon className="mt-0.5 shrink-0" />
          <span>
            That page is admin-only. Ask an existing admin to promote your
            account if you need access.
          </span>
        </div>
      )}
      <SessionsClient sessions={sessions} sections={sections} />
    </>
  );
}

import { Badge } from "@/components/ui/badge";
import type { AttendanceStatus } from "@/db/schema/attendance";

export function StatusBadge({ status }: { status: AttendanceStatus }) {
  if (status === "open") {
    return (
      <Badge className="border-green-600/20 bg-green-500/10 text-green-700 dark:text-green-400">
        Open
      </Badge>
    );
  }
  if (status === "closed") {
    return <Badge variant="secondary">Closed</Badge>;
  }
  return <Badge variant="outline">Scheduled</Badge>;
}

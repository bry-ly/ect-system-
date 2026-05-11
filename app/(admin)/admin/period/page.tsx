import {
  computeCurrentPeriod,
  getActivePeriod,
  formatPeriodLabel,
} from "@/lib/academic";
import { listPeriods } from "./actions";
import PeriodClient from "./period-client";

export default async function PeriodPage() {
  // Role enforced by proxy.ts (ADMIN_ONLY_PREFIXES).
  const [periods, active] = await Promise.all([
    listPeriods(),
    getActivePeriod(),
  ]);

  const computed = computeCurrentPeriod();

  return (
    <PeriodClient
      periods={periods}
      active={{
        label: formatPeriodLabel(active),
        source: active.source,
      }}
      computedLabel={formatPeriodLabel({ ...computed })}
    />
  );
}

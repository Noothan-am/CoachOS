"use client";

import { HealthStatus } from "@/types/coach";

export function StatusBadge({
  status,
  daysSinceActive,
}: {
  status: HealthStatus;
  daysSinceActive?: number;
}) {
  if (status === "on_track") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 ring-1 ring-inset ring-emerald-600/20">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
        On Track
      </span>
    );
  }
  if (status === "slipping") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-700 ring-1 ring-inset ring-amber-600/20">
        <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
        Slipping {daysSinceActive ? `· ${daysSinceActive}d` : ""}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-700 ring-1 ring-inset ring-rose-600/20">
      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-rose-500" />
      At Risk {daysSinceActive ? `· ${daysSinceActive}d inactive` : ""}
    </span>
  );
}

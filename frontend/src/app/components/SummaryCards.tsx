import { STATUS_BAR_COLORS, cx } from "@/app/components/ui";
import type { ApplicationSummary } from "@/lib/api";
import { STATUS_OPTIONS } from "@/lib/api";

type SummaryCardsProps = {
  summary: ApplicationSummary | null;
  // Number of applications per status across all applications (never the
  // filtered table), or null while loading.
  statusCounts: Record<string, number> | null;
  loading: boolean;
};

function Metric({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-xl border border-line bg-surface px-4 py-3 shadow-card">
      <p className="text-xs font-medium text-fg-muted">{label}</p>
      <p className="mt-1 text-2xl font-semibold tracking-tight text-fg">{value}</p>
      {hint && <p className="mt-0.5 text-xs text-fg-subtle">{hint}</p>}
    </div>
  );
}

// Headline numbers plus a pipeline bar showing how applications are spread
// over the statuses. Always reflects every application, independent of the
// filters on the table below.
export default function SummaryCards({ summary, statusCounts, loading }: SummaryCardsProps) {
  const total = summary?.totalApplications ?? 0;
  // Employer responses only: a withdrawal is your own decision, not hearing back.
  const heardBack = statusCounts
    ? STATUS_OPTIONS.filter((s) => s !== "Applied" && s !== "Withdrawn").reduce(
        (sum, s) => sum + (statusCounts[s] ?? 0),
        0
      )
    : 0;
  const ready = !loading && summary !== null;
  const countedTotal = statusCounts ? Object.values(statusCounts).reduce((a, b) => a + b, 0) : 0;

  return (
    <div className="mb-6 space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Metric label="Applications" value={ready ? String(total) : "—"} />
        <Metric
          label="Heard back"
          value={ready && statusCounts && total > 0 ? `${Math.round((heardBack / total) * 100)}%` : "—"}
          hint={ready && statusCounts && total > 0 ? `${heardBack} of ${total} moved past Applied` : undefined}
        />
        <Metric label="Interviews" value={ready ? String(summary.interviews) : "—"} />
        <Metric label="Offers" value={ready ? String(summary.offers) : "—"} />
      </div>

      {statusCounts && countedTotal > 0 && (
        <div>
          <div className="flex h-2 gap-0.5 overflow-hidden rounded-full bg-subtle" aria-hidden="true">
            {STATUS_OPTIONS.map((status) =>
              statusCounts[status] ? (
                <div
                  key={status}
                  className={cx("h-full", STATUS_BAR_COLORS[status] ?? "bg-fg-subtle")}
                  style={{ flexGrow: statusCounts[status] }}
                />
              ) : null
            )}
          </div>
          <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-fg-muted" aria-label="Applications by status">
            {STATUS_OPTIONS.map((status) => (
              <li key={status} className="flex items-center gap-1.5">
                <span className={cx("h-2 w-2 rounded-full", STATUS_BAR_COLORS[status])} aria-hidden="true" />
                {status} <span className="font-medium text-fg">{statusCounts[status] ?? 0}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

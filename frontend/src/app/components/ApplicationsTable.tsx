"use client";

// The applications report table: sortable columns, colored status pills,
// short dates, and a row menu. Clicking a row opens it for editing.

import { useMemo, useState } from "react";
import { EmptyState, Menu, StatusPill, cx, formatShortDate } from "@/app/components/ui";
import { ChevronDownIcon, ChevronUpIcon, LinkIcon } from "@/app/components/ui/icons";
import { Application, STATUS_OPTIONS } from "@/lib/api";

type SortKey = "company" | "position" | "status" | "appliedDate";
type Sort = { key: SortKey; dir: "asc" | "desc" };

function compare(a: Application, b: Application, key: SortKey): number {
  switch (key) {
    case "company":
      return a.companyName.localeCompare(b.companyName);
    case "position":
      return a.position.localeCompare(b.position);
    case "status":
      return STATUS_OPTIONS.indexOf(a.status) - STATUS_OPTIONS.indexOf(b.status);
    case "appliedDate":
      return (a.appliedDate ?? "").localeCompare(b.appliedDate ?? "");
  }
}

type ApplicationsTableProps = {
  applications: Application[];
  loading: boolean;
  hasFilters: boolean;
  deletingId: number | null;
  onEdit: (application: Application) => void;
  onDelete: (application: Application) => void;
  onAdd: () => void;
  onClearFilters: () => void;
};

export default function ApplicationsTable({
  applications,
  loading,
  hasFilters,
  deletingId,
  onEdit,
  onDelete,
  onAdd,
  onClearFilters,
}: ApplicationsTableProps) {
  const [sort, setSort] = useState<Sort>({ key: "appliedDate", dir: "desc" });

  const rows = useMemo(() => {
    const sorted = [...applications].sort((a, b) => {
      // Applications without an applied date always go last.
      if (sort.key === "appliedDate" && !a.appliedDate !== !b.appliedDate) {
        return a.appliedDate ? -1 : 1;
      }
      const result = compare(a, b, sort.key);
      return sort.dir === "asc" ? result : -result;
    });
    return sorted;
  }, [applications, sort]);

  function toggleSort(key: SortKey) {
    setSort((current) =>
      current.key === key ? { key, dir: current.dir === "asc" ? "desc" : "asc" } : { key, dir: key === "appliedDate" ? "desc" : "asc" }
    );
  }

  function header(key: SortKey, label: string, className?: string) {
    const active = sort.key === key;
    return (
      <th scope="col" className={cx("px-4 py-2.5 text-left font-medium", className)} aria-sort={active ? (sort.dir === "asc" ? "ascending" : "descending") : "none"}>
        <button type="button" onClick={() => toggleSort(key)} className="inline-flex items-center gap-1 hover:text-fg">
          {label}
          {active && (sort.dir === "asc" ? <ChevronUpIcon className="h-3.5 w-3.5" /> : <ChevronDownIcon className="h-3.5 w-3.5" />)}
        </button>
      </th>
    );
  }

  if (!loading && applications.length === 0) {
    return (
      <div className="rounded-xl border border-line bg-surface shadow-card">
        {hasFilters ? (
          <EmptyState
            title="No applications match"
            action={
              <button type="button" onClick={onClearFilters} className="text-sm font-medium text-accent-fg hover:underline">
                Clear search and filters
              </button>
            }
          >
            Try a different search or remove a filter.
          </EmptyState>
        ) : (
          <EmptyState
            title="Track your first application"
            action={
              <button type="button" onClick={onAdd} className="text-sm font-medium text-accent-fg hover:underline">
                Add application
              </button>
            }
          >
            Add an application to start the report.
          </EmptyState>
        )}
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-line bg-surface shadow-card">
      <table className={cx("w-full min-w-[40rem] border-collapse text-sm", loading && "opacity-60")}>
        <thead className="bg-subtle text-xs text-fg-muted">
          <tr>
            {header("company", "Company", "w-[26%]")}
            {header("position", "Role")}
            {header("status", "Status", "w-28")}
            {header("appliedDate", "Applied", "w-28")}
            <th scope="col" className="w-12 px-2 py-2.5">
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {loading && applications.length === 0
            ? Array.from({ length: 5 }, (_, i) => (
                <tr key={i}>
                  <td colSpan={5} className="px-4 py-3.5">
                    <div className="h-4 w-2/3 animate-pulse rounded bg-subtle" />
                  </td>
                </tr>
              ))
            : rows.map((app) => {
                return (
                  <tr
                    key={app.id}
                    onClick={() => onEdit(app)}
                    className={cx("cursor-pointer transition-colors hover:bg-subtle", deletingId === app.id && "opacity-50")}
                  >
                    <td className="px-4 py-3 font-medium text-fg">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onEdit(app);
                        }}
                        className="text-left hover:underline"
                      >
                        {app.companyName}
                      </button>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="truncate text-fg-muted">{app.position}</span>
                        {app.jobUrl && (
                          <a
                            href={app.jobUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            title="Open job posting"
                            className="shrink-0 text-fg-subtle hover:text-accent-fg"
                          >
                            <LinkIcon className="h-3.5 w-3.5" />
                            <span className="sr-only">Job posting</span>
                          </a>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <StatusPill status={app.status} />
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-fg-muted">{formatShortDate(app.appliedDate)}</td>
                    <td className="px-2 py-2 text-right" onClick={(e) => e.stopPropagation()}>
                      <Menu
                        label={`Actions for ${app.companyName}`}
                        items={[
                          { label: "Edit", onSelect: () => onEdit(app) },
                          "divider",
                          { label: "Delete", danger: true, onSelect: () => onDelete(app) },
                        ]}
                      />
                    </td>
                  </tr>
                );
              })}
        </tbody>
      </table>
    </div>
  );
}

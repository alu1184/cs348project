"use client";

// Toolbar above the applications table: text search, one chip per status
// (with counts), a "Filters" popover for company and date range, and the
// add/manage actions.

import { useState } from "react";
import { Button, Field, Menu, buttonClass, cx, inputClass, useDismiss } from "@/app/components/ui";
import { FilterIcon, PlusIcon, SearchIcon } from "@/app/components/ui/icons";
import type { ApplicationFilters as Filters, Company } from "@/lib/api";
import { STATUS_OPTIONS } from "@/lib/api";

type ApplicationToolbarProps = {
  companies: Company[];
  filters: Filters;
  onChange: (filters: Filters) => void;
  search: string;
  onSearchChange: (value: string) => void;
  statusCounts: Record<string, number> | null;
  total: number | null;
  onAdd: () => void;
  onManageCompanies: () => void;
};

export default function ApplicationToolbar({
  companies,
  filters,
  onChange,
  search,
  onSearchChange,
  statusCounts,
  total,
  onAdd,
  onManageCompanies,
}: ApplicationToolbarProps) {
  const [filtersOpen, setFiltersOpen] = useState(false);
  const popoverRef = useDismiss(filtersOpen, () => setFiltersOpen(false));

  function update(changes: Partial<Filters>) {
    onChange({ ...filters, ...changes });
  }

  const extraFilterCount =
    (filters.companyId !== undefined ? 1 : 0) + (filters.startDate ? 1 : 0) + (filters.endDate ? 1 : 0);

  const chips: { value: string | undefined; label: string; count: number | null }[] = [
    { value: undefined, label: "All", count: total },
    ...STATUS_OPTIONS.map((status) => ({ value: status, label: status, count: statusCounts?.[status] ?? null })),
  ];

  return (
    <div className="mb-3 space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[12rem] flex-1">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-fg-subtle" />
          <input
            type="search"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search company or role"
            aria-label="Search applications"
            className={cx(inputClass, "pl-9")}
          />
        </div>

        <div ref={popoverRef} className="relative">
          <Button onClick={() => setFiltersOpen((v) => !v)} aria-expanded={filtersOpen}>
            <FilterIcon /> Filters
            {extraFilterCount > 0 && (
              <span className="rounded-full bg-accent px-1.5 text-xs font-semibold text-white">{extraFilterCount}</span>
            )}
          </Button>
          {filtersOpen && (
            <div className="absolute right-0 z-40 mt-1 w-72 space-y-3 rounded-xl border border-line bg-surface p-4 shadow-pop">
              <Field label="Company">
                <select
                  className={inputClass}
                  value={filters.companyId ?? ""}
                  onChange={(e) => update({ companyId: e.target.value ? Number(e.target.value) : undefined })}
                >
                  <option value="">All companies</option>
                  {companies.map((company) => (
                    <option key={company.id} value={company.id}>
                      {company.name}
                    </option>
                  ))}
                </select>
              </Field>
              <div className="grid grid-cols-2 gap-2">
                <Field label="Applied from">
                  <input
                    type="date"
                    className={inputClass}
                    value={filters.startDate ?? ""}
                    onChange={(e) => update({ startDate: e.target.value || undefined })}
                  />
                </Field>
                <Field label="Applied to">
                  <input
                    type="date"
                    className={inputClass}
                    value={filters.endDate ?? ""}
                    onChange={(e) => update({ endDate: e.target.value || undefined })}
                  />
                </Field>
              </div>
              <div className="flex justify-between pt-1">
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => update({ companyId: undefined, startDate: undefined, endDate: undefined })}
                >
                  Clear
                </Button>
                <Button size="sm" onClick={() => setFiltersOpen(false)}>
                  Done
                </Button>
              </div>
            </div>
          )}
        </div>

        <button type="button" onClick={onAdd} className={buttonClass("primary")}>
          <PlusIcon /> Add application
        </button>
        <Menu items={[{ label: "Manage companies", onSelect: onManageCompanies }]} label="More application actions" />
      </div>

      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by status">
        {chips.map((chip) => {
          const active = filters.status === chip.value;
          return (
            <button
              key={chip.label}
              type="button"
              aria-pressed={active}
              onClick={() => update({ status: chip.value })}
              className={cx(
                "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                active
                  ? "border-accent bg-accent-soft text-accent-fg"
                  : "border-line bg-surface text-fg-muted hover:border-line-strong hover:text-fg"
              )}
            >
              {chip.label}
              {chip.count !== null && <span className={active ? "" : "text-fg-subtle"}>{chip.count}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

"use client";

import { useCallback, useEffect, useMemo, useState, useTransition } from "react";
import ApplicationFormModal from "@/app/components/ApplicationFormModal";
import ApplicationToolbar from "@/app/components/ApplicationFilters";
import ApplicationsTable from "@/app/components/ApplicationsTable";
import CompanyManagerModal from "@/app/components/CompanyManagerModal";
import SummaryCards from "@/app/components/SummaryCards";
import { Notice } from "@/app/components/ui";
import { BriefcaseIcon } from "@/app/components/ui/icons";
import {
  Application,
  ApplicationFilters,
  ApplicationSummary,
  Company,
  deleteApplication,
  fetchApplicationSummary,
  fetchCompanies,
  fetchFilteredApplications,
} from "@/lib/api";

export default function Home() {
  const [applications, setApplications] = useState<Application[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [isDataPending, startDataTransition] = useTransition();
  // Keeps the loading state on the first render, before the initial fetch
  // has started, so the empty state doesn't flash.
  const [hasLoadedData, setHasLoadedData] = useState(false);
  const loading = isDataPending || !hasLoadedData;
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingApplication, setEditingApplication] = useState<Application | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [isCompanyManagerOpen, setIsCompanyManagerOpen] = useState(false);

  const [summary, setSummary] = useState<ApplicationSummary | null>(null);
  // Every application (unfiltered), for the per-status counts.
  const [allApplications, setAllApplications] = useState<Application[] | null>(null);
  const [summaryLoading, startSummaryTransition] = useTransition();

  // Server-side filters (Spring Boot / PostgreSQL) plus a quick text search
  // over the rows already loaded.
  const [filters, setFilters] = useState<ApplicationFilters>({});
  const [search, setSearch] = useState("");

  // The report: re-fetches applications for the current filters, plus the
  // company list for the drop-downs (the create form can add companies).
  // Every insert, update and delete calls this, so the report always shows
  // the data as it is in the database after the change.
  const loadData = useCallback(() => {
    startDataTransition(async () => {
      setLoadError("");
      try {
        const [applicationData, companyData] = await Promise.all([fetchFilteredApplications(filters), fetchCompanies()]);
        setApplications(applicationData);
        setCompanies(companyData);
      } catch (err) {
        setLoadError(err instanceof Error ? err.message : "Couldn't load your applications.");
      } finally {
        setHasLoadedData(true);
      }
    });
  }, [filters]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Independent of the filters on purpose: the summary always reflects every
  // application in the database.
  const loadSummary = useCallback(() => {
    startSummaryTransition(async () => {
      try {
        const [summaryData, everything] = await Promise.all([fetchApplicationSummary(), fetchFilteredApplications({})]);
        setSummary(summaryData);
        setAllApplications(everything);
      } catch {
        // Keep the last known summary rather than failing the dashboard.
      }
    });
  }, []);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  const refreshAll = useCallback(() => {
    loadData();
    loadSummary();
  }, [loadData, loadSummary]);

  const statusCounts = useMemo(() => {
    if (!allApplications) return null;
    const counts: Record<string, number> = {};
    for (const app of allApplications) counts[app.status] = (counts[app.status] ?? 0) + 1;
    return counts;
  }, [allApplications]);

  const visibleApplications = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return applications;
    return applications.filter((app) =>
      [app.companyName, app.position].some((value) => value.toLowerCase().includes(query))
    );
  }, [applications, search]);

  const hasActiveFilters =
    filters.companyId !== undefined || !!filters.status || !!filters.startDate || !!filters.endDate || search.trim() !== "";

  function openCreateForm() {
    setActionError("");
    setEditingApplication(null);
    setIsFormOpen(true);
  }

  function openEditForm(application: Application) {
    setActionError("");
    setEditingApplication(application);
    setIsFormOpen(true);
  }

  function closeForm() {
    setIsFormOpen(false);
    setEditingApplication(null);
  }

  function handleSaved() {
    closeForm();
    refreshAll();
  }

  async function handleDelete(application: Application) {
    const confirmed = window.confirm(
      `Delete the application for "${application.position}" at ${application.companyName}? This can't be undone.`
    );
    if (!confirmed) return;

    setActionError("");
    setDeletingId(application.id);
    try {
      await deleteApplication(application.id);
      refreshAll();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Couldn't delete the application.");
    } finally {
      setDeletingId(null);
    }
  }

  // Deleting a company never changes application counts (it's blocked while
  // applications reference it). If it was the active filter, clear that
  // filter so the table doesn't query a company that no longer exists.
  function handleCompanyDeleted(deletedCompanyId: number) {
    if (filters.companyId === deletedCompanyId) {
      setFilters((prev) => {
        const next = { ...prev };
        delete next.companyId;
        return next;
      });
    }
    loadData();
  }

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b border-line bg-surface/85 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-2 px-3 sm:px-6">
          <div className="flex shrink-0 items-center gap-2 font-semibold text-fg">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-accent text-white">
              <BriefcaseIcon className="h-4 w-4" />
            </span>
            <span>Recruiting Analytics</span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="mb-6">
          <h1 className="text-2xl font-semibold tracking-tight text-fg">Applications</h1>
          <p className="mt-1 text-sm text-fg-muted">
            Add, edit and delete applications, and filter the report by company, status and date.
          </p>
        </div>

        <SummaryCards summary={summary} statusCounts={statusCounts} loading={summaryLoading && !summary} />

        <ApplicationToolbar
          companies={companies}
          filters={filters}
          onChange={setFilters}
          search={search}
          onSearchChange={setSearch}
          statusCounts={statusCounts}
          total={allApplications?.length ?? null}
          onAdd={openCreateForm}
          onManageCompanies={() => {
            setActionError("");
            setIsCompanyManagerOpen(true);
          }}
        />

        {(loadError || actionError) && (
          <div className="mb-3">
            <Notice tone="danger">{loadError || actionError}</Notice>
          </div>
        )}

        {!loading && !loadError && visibleApplications.length > 0 && (
          <p className="mb-2 text-xs text-fg-subtle">
            {hasActiveFilters
              ? `Showing ${visibleApplications.length} of ${allApplications?.length ?? applications.length}`
              : `${visibleApplications.length} application${visibleApplications.length === 1 ? "" : "s"}`}
          </p>
        )}

        <ApplicationsTable
          applications={visibleApplications}
          loading={loading}
          hasFilters={hasActiveFilters}
          deletingId={deletingId}
          onEdit={openEditForm}
          onDelete={handleDelete}
          onAdd={openCreateForm}
          onClearFilters={() => {
            setFilters({});
            setSearch("");
          }}
        />
      </main>

      {isFormOpen && (
        <ApplicationFormModal
          companies={companies}
          editingApplication={editingApplication}
          onClose={closeForm}
          onSaved={handleSaved}
        />
      )}

      {isCompanyManagerOpen && (
        <CompanyManagerModal
          companies={companies}
          onClose={() => setIsCompanyManagerOpen(false)}
          onDeleted={handleCompanyDeleted}
        />
      )}
    </div>
  );
}

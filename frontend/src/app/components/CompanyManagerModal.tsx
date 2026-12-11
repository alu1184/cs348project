"use client";

import { useState } from "react";
import { Company, deleteCompany } from "@/lib/api";

type CompanyManagerModalProps = {
  companies: Company[];
  onClose: () => void;
  // Called with the deleted company's id right after a successful
  // delete, so the parent can refresh its company list (and clear
  // that company out of any active filter) without a full reload.
  onDeleted: (deletedCompanyId: number) => void;
};

export default function CompanyManagerModal({
  companies,
  onClose,
  onDeleted,
}: CompanyManagerModalProps) {
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [error, setError] = useState("");

  async function handleDelete(company: Company) {
    const confirmed = window.confirm(
      `Delete "${company.name}"? This only succeeds if no applications reference this company.`
    );
    if (!confirmed) {
      return;
    }

    setError("");
    setDeletingId(company.id);
    try {
      await deleteCompany(company.id);
      onDeleted(company.id);
    } catch (err) {
      // The backend returns a 400 with a message like:
      // Cannot delete "Microsoft": 2 application(s) still reference it.
      setError(
        err instanceof Error ? err.message : "Failed to delete company."
      );
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-md rounded-2xl border border-line bg-surface p-6 shadow-pop">
        <h2 className="mb-4 text-lg font-semibold">Manage companies</h2>

        <p className="mb-3 text-sm text-fg-muted">
          Companies with existing applications can&apos;t be deleted here —
          delete or reassign their applications first.
        </p>

        {error && (
          <p className="mb-3 text-sm text-danger-fg" role="alert">
            {error}
          </p>
        )}

        {companies.length === 0 ? (
          <p className="text-sm text-fg-muted">No companies yet.</p>
        ) : (
          <ul className="max-h-80 space-y-2 overflow-y-auto">
            {companies.map((company) => (
              <li
                key={company.id}
                className="flex items-center justify-between rounded border border-line p-2"
              >
                <span className="text-sm">{company.name}</span>
                <button
                  type="button"
                  onClick={() => handleDelete(company)}
                  disabled={deletingId === company.id}
                  className="text-sm text-danger-fg hover:underline disabled:opacity-50"
                >
                  {deletingId === company.id ? "Deleting..." : "Delete"}
                </button>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-4 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-line-strong px-4 py-2 text-sm text-fg hover:bg-subtle"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

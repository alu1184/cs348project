"use client";

import { FormEvent, useMemo, useState } from "react";
import {
  Application,
  ApplicationInput,
  Company,
  STATUS_OPTIONS,
  createApplication,
  updateApplication,
} from "@/lib/api";

const NEW_COMPANY_VALUE = "__new__";

type ApplicationFormModalProps = {
  companies: Company[];
  editingApplication: Application | null;
  onClose: () => void;
  onSaved: () => void;
};

export default function ApplicationFormModal({
  companies,
  editingApplication,
  onClose,
  onSaved,
}: ApplicationFormModalProps) {
  const isEditMode = editingApplication !== null;

  const [companySelection, setCompanySelection] = useState<string>(
    editingApplication ? String(editingApplication.companyId) : ""
  );
  const [newCompanyName, setNewCompanyName] = useState("");
  const [position, setPosition] = useState(
    editingApplication?.position ?? ""
  );
  const [status, setStatus] = useState(
    editingApplication?.status ?? STATUS_OPTIONS[0]
  );
  const [appliedDate, setAppliedDate] = useState(
    editingApplication?.appliedDate ?? ""
  );
  const [jobUrl, setJobUrl] = useState(editingApplication?.jobUrl ?? "");

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");

  // Make sure a status that only exists on the record being edited
  // (e.g. imported later with a non-standard label) still shows up.
  const statusOptions = useMemo(() => {
    if (
      editingApplication &&
      !STATUS_OPTIONS.includes(editingApplication.status)
    ) {
      return [editingApplication.status, ...STATUS_OPTIONS];
    }
    return STATUS_OPTIONS;
  }, [editingApplication]);

  const isAddingNewCompany = companySelection === NEW_COMPANY_VALUE;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");

    const trimmedPosition = position.trim();
    const trimmedNewCompanyName = newCompanyName.trim();

    if (!trimmedPosition) {
      setFormError("Position is required.");
      return;
    }

    if (!companySelection) {
      setFormError("Select a company or add a new one.");
      return;
    }

    if (isAddingNewCompany && !trimmedNewCompanyName) {
      setFormError("Enter a name for the new company.");
      return;
    }

    if (!appliedDate) {
      setFormError("Application date is required.");
      return;
    }

    const input: ApplicationInput = {
      companyId: isAddingNewCompany ? null : Number(companySelection),
      companyName: isAddingNewCompany ? trimmedNewCompanyName : null,
      position: trimmedPosition,
      status,
      appliedDate,
      jobUrl: jobUrl.trim() || null,
    };

    setSubmitting(true);
    try {
      if (isEditMode) {
        await updateApplication(editingApplication!.id, input, editingApplication!.version);
      } else {
        await createApplication(input);
      }
      onSaved();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Failed to save application."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-md rounded-2xl border border-line bg-surface p-6 shadow-pop">
        <h2 className="mb-4 text-lg font-semibold">
          {isEditMode ? "Edit application" : "Add application"}
        </h2>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-fg">
              Company
            </label>
            <select
              className="w-full rounded border border-line-strong p-2 text-sm"
              value={companySelection}
              onChange={(e) => setCompanySelection(e.target.value)}
              disabled={submitting}
            >
              <option value="" disabled>
                Select a company...
              </option>
              {companies.map((company) => (
                <option key={company.id} value={String(company.id)}>
                  {company.name}
                </option>
              ))}
              <option value={NEW_COMPANY_VALUE}>+ Add new company</option>
            </select>

            {isAddingNewCompany && (
              <input
                type="text"
                className="mt-2 w-full rounded border border-line-strong p-2 text-sm"
                placeholder="New company name"
                value={newCompanyName}
                onChange={(e) => setNewCompanyName(e.target.value)}
                disabled={submitting}
              />
            )}
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-fg">
              Position
            </label>
            <input
              type="text"
              className="w-full rounded border border-line-strong p-2 text-sm"
              placeholder="e.g. Software Engineer Intern"
              value={position}
              onChange={(e) => setPosition(e.target.value)}
              disabled={submitting}
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-fg">
              Status
            </label>
            <select
              className="w-full rounded border border-line-strong p-2 text-sm"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              disabled={submitting}
            >
              {statusOptions.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-fg">
              Application Date
            </label>
            <input
              type="date"
              className="w-full rounded border border-line-strong p-2 text-sm"
              value={appliedDate}
              onChange={(e) => setAppliedDate(e.target.value)}
              disabled={submitting}
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-fg">
              Job URL <span className="text-fg-subtle">(optional)</span>
            </label>
            <input
              type="url"
              className="w-full rounded border border-line-strong p-2 text-sm"
              placeholder="https://..."
              value={jobUrl}
              onChange={(e) => setJobUrl(e.target.value)}
              disabled={submitting}
            />
          </div>

          {formError && (
            <p className="text-sm text-danger-fg" role="alert">
              {formError}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-lg border border-line-strong px-4 py-2 text-sm text-fg hover:bg-subtle disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent-hover disabled:opacity-50"
            >
              {submitting ? "Saving..." : "Save"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

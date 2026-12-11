// Thin client around the Spring Boot backend. Centralizing fetch calls
// here keeps the request/response shapes in one place.

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8080";

export type Company = {
  id: number;
  name: string;
};

export type Application = {
  id: number;
  companyId: number;
  companyName: string;
  position: string;
  status: string;
  appliedDate: string | null;
  jobUrl: string | null;
  // Optimistic-locking version; sent back with an update so the backend can
  // refuse it (409) if someone else saved the application in the meantime.
  version: number;
};

// companyId XOR companyName should be set: companyId when the user picked
// an existing company, companyName when they typed a brand-new one. The
// backend reuses an existing company by case-insensitive name match
// instead of creating a duplicate.
export type ApplicationInput = {
  companyId: number | null;
  companyName: string | null;
  position: string;
  status: string;
  appliedDate: string | null;
  jobUrl: string | null;
};

export const STATUS_OPTIONS = ["Applied", "OA", "Interview", "Offer", "Rejected", "Withdrawn"];

// Dashboard-wide counts (not affected by table filters).
export type ApplicationSummary = {
  totalApplications: number;
  interviews: number;
  offers: number;
};

// All fields are optional; omitted fields are left out of the query string
// entirely so the backend's JpaSpecificationExecutor only applies the
// predicates the user actually selected.
export type ApplicationFilters = {
  companyId?: number;
  status?: string;
  startDate?: string;
  endDate?: string;
};

async function handleResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const body = await response.json();
      if (body?.message) {
        message = body.message;
      }
    } catch {
      // Response had no JSON body; fall back to the generic message.
    }
    throw new Error(message);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

// Builds the query string from whichever filters are set and lets
// Spring Boot / PostgreSQL do the filtering (GET /applications supports
// companyId, status, startDate, endDate). The dataset is never fetched
// in full and filtered client-side.
export async function fetchFilteredApplications(
  filters: ApplicationFilters
): Promise<Application[]> {
  const params = new URLSearchParams();

  if (filters.companyId !== undefined) {
    params.set("companyId", String(filters.companyId));
  }

  if (filters.status) {
    params.set("status", filters.status);
  }

  if (filters.startDate) {
    params.set("startDate", filters.startDate);
  }

  if (filters.endDate) {
    params.set("endDate", filters.endDate);
  }

  const query = params.toString();
  const response = await fetch(
    `${API_BASE_URL}/applications${query ? `?${query}` : ""}`,
    { cache: "no-store" }
  );

  return handleResponse<Application[]>(response);
}

export async function fetchCompanies(): Promise<Company[]> {
  const response = await fetch(`${API_BASE_URL}/companies`, {
    cache: "no-store",
  });
  return handleResponse<Company[]>(response);
}

// Always reflects every application record, regardless of the table's
// current filters -- the three summary cards on the dashboard.
export async function fetchApplicationSummary(): Promise<ApplicationSummary> {
  const response = await fetch(`${API_BASE_URL}/applications/summary`, {
    cache: "no-store",
  });
  return handleResponse<ApplicationSummary>(response);
}

// Fails with a 400 + message (surfaced via handleResponse) if the
// company still has applications referencing it.
export async function deleteCompany(id: number): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/companies/${id}`, {
    method: "DELETE",
  });
  return handleResponse<void>(response);
}

export async function createApplication(
  input: ApplicationInput
): Promise<Application> {
  const response = await fetch(`${API_BASE_URL}/applications`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  return handleResponse<Application>(response);
}

// version is the application's version when the form was opened.
export async function updateApplication(
  id: number,
  input: ApplicationInput,
  version: number
): Promise<Application> {
  const response = await fetch(`${API_BASE_URL}/applications/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...input, version }),
  });
  return handleResponse<Application>(response);
}

export async function deleteApplication(id: number): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/applications/${id}`, {
    method: "DELETE",
  });
  return handleResponse<void>(response);
}

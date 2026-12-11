# CS348 Project: Recruiting Analytics

A small web app for tracking job applications, built for the CS348 semester project. You can add, edit and delete applications (Requirement 1) and filter them in a report by company, status and applied-date range (Requirement 2). The company drop-downs are filled from the database.

This repository contains only what the project requires. It was extracted from a larger personal project of mine, which also syncs Gmail and builds applications from recruiting emails; that code is intentionally left out here.

## Technology stack

| Layer    | Technology                                         |
| -------- | -------------------------------------------------- |
| Backend  | Java 21, Spring Boot 4.1.1, Spring Data JPA, Maven |
| Database | PostgreSQL 18                                      |
| Frontend | Next.js 16, React, TypeScript, Tailwind CSS        |

```
Browser (Next.js, :3000)  --REST/JSON-->  Spring Boot (:8080)  --JDBC-->  PostgreSQL (:5432)
```

## Database design

Defined in [`database/schema.sql`](database/schema.sql).

**`companies`**

| Column       | Type           | Notes                          |
| ------------ | -------------- | ------------------------------ |
| `company_id` | `bigint`       | **Primary key** (identity)     |
| `name`       | `varchar(255)` | `NOT NULL`, `UNIQUE`           |

**`applications`**

| Column           | Type            | Notes                                                        |
| ---------------- | --------------- | ------------------------------------------------------------ |
| `application_id` | `bigint`        | **Primary key** (identity)                                   |
| `company_id`     | `bigint`        | `NOT NULL`, **foreign key** → `companies(company_id)`        |
| `position`       | `varchar(255)`  | `NOT NULL`                                                   |
| `status`         | `varchar(50)`   | `NOT NULL`, default `'Applied'`                              |
| `applied_date`   | `date`          |                                                              |
| `job_url`        | `varchar(1000)` |                                                              |
| `version`        | `bigint`        | `NOT NULL`, default `0`; optimistic-locking version          |

Relationship: one company has many applications; every application belongs to exactly one company. A company cannot be deleted while applications still reference it (checked in `CompanyService.deleteCompany` and enforced by the foreign key).

## Requirements and where they are implemented

### Requirement 1: insert, update and delete applications

| Operation | Frontend                                       | REST endpoint                 | Backend                                     |
| --------- | ---------------------------------------------- | ----------------------------- | ------------------------------------------- |
| Insert    | `ApplicationFormModal` → `createApplication`   | `POST /applications`          | `ApplicationService.createApplication`      |
| Update    | `ApplicationFormModal` → `updateApplication`   | `PUT /applications/{id}`      | `ApplicationService.updateApplication`      |
| Delete    | `handleDelete` in `page.tsx`                   | `DELETE /applications/{id}`   | `ApplicationService.deleteApplication`      |

Typing a new company name in the form inserts a row into the supporting `companies` table in the same transaction. Companies can also be deleted from **Manage companies** (only when no application uses them).

### Requirement 2: filtered report

`GET /applications?companyId=&status=&startDate=&endDate=` returns the applications matching whichever filters are set. The query is built in `ApplicationSpecifications.filter` (JPA Criteria API); filters that are not set are left out of the `WHERE` clause. The dashboard table is the report, and it is reloaded after every insert, update and delete, so the same filter shows the data before and after a change. The summary cards (`GET /applications/summary`) show `COUNT(*)` totals computed in PostgreSQL.

### Interface built from the database

The **Company** drop-downs in the filter bar and in the application form are filled from `GET /companies` (`CompanyService.getAllCompanies`, `SELECT ... FROM companies ORDER BY name`). No company names are hard-coded in the frontend.

## Stage 3 topics

### SQL injection protection

No SQL is built by concatenating user input. Every query that uses a value from the user sends it as a bound parameter of a prepared statement (`?` placeholders, visible in the console because `spring.jpa.show-sql=true`):

- **Report filters:** `ApplicationSpecifications.filter` builds the `WHERE` clause with the JPA Criteria API (`cb.equal`, `cb.greaterThanOrEqualTo`, ...). Hibernate turns each value into a parameter, e.g. `where a.status = ? and a.applied_date >= ?`.
- **Derived queries:** `countByStatus`, `countByCompanyId`, `findByNameIgnoreCase` and `existsByNameIgnoreCase` are generated by Spring Data JPA as parameterized queries.
- **Inserts, updates, deletes:** `save`, `deleteById` and `findById` go through Hibernate, which always binds values.
- **Input validation:** the service layer trims input and rejects empty positions or company names, and Spring converts `companyId` and the dates to `Long` / `LocalDate` before they reach a query, so a malformed value fails with `400 Bad Request` instead of reaching the database.

[`SqlInjectionTest`](backend/src/test/java/lu1184/recruiting_analytics/SqlInjectionTest.java) demonstrates it: a company named `Robert'); DROP TABLE applications; --` is stored as plain text and the table is untouched, and filtering the report by status `Applied' OR '1'='1` returns no rows instead of every row.

### Indexes

All indexes are B-tree indexes (PostgreSQL's default), defined in [`database/schema.sql`](database/schema.sql):

| Index | Columns | Supports |
| ----- | ------- | -------- |
| `companies_pkey`, `applications_pkey` | primary keys | `findById`, update and delete by id |
| `companies_name_key` | `name` (unique) | the company drop-down (`ORDER BY name`) and preventing duplicate names |
| `idx_companies_name_upper` | `upper(name)` | case-insensitive company lookup when saving an application with a typed company name |
| `idx_applications_company_applied_date` | `(company_id, applied_date)` | report filtered by company, with or without a date range; the "can this company be deleted?" count |
| `idx_applications_status_applied_date` | `(status, applied_date)` | report filtered by status, with or without a date range; the Interviews / Offers summary counts |
| `idx_applications_applied_date` | `applied_date` | report filtered by date range only |

PostgreSQL does not index foreign keys automatically, which is why `company_id` has its own index. With only a few dozen rows the planner may still prefer a sequential scan; `SET enable_seqscan = off;` before `EXPLAIN` shows which index each query can use.

### Transactions and isolation levels

Every service method runs in one transaction (`@Transactional`), and each one states its isolation level explicitly:

| Method | Isolation | Why |
| ------ | --------- | --- |
| `ApplicationService.createApplication` | READ COMMITTED | Inserts the company (if a new name was typed) and the application atomically |
| `ApplicationService.updateApplication` | READ COMMITTED | Concurrent edits are caught by optimistic locking (below), not by the isolation level |
| `ApplicationService.deleteApplication` | READ COMMITTED | Single-row delete |
| `ApplicationService.searchApplications` (report) | READ COMMITTED | One `SELECT`, which always sees one consistent snapshot |
| `ApplicationService.getSummary` | **REPEATABLE READ** | Three separate `COUNT(*)` queries must agree with each other |
| `CompanyService.createCompany`, `deleteCompany` | READ COMMITTED | Races are caught by the `UNIQUE` and `FOREIGN KEY` constraints |

**Atomicity.** When a new company name is typed in the form, `createApplication` inserts the company and then the application in one transaction. If the application cannot be saved (for example, an empty position), the whole transaction rolls back and the new company is not kept either.

**READ COMMITTED** (PostgreSQL's default) means each statement sees only data committed before it began, so a transaction never reads another transaction's uncommitted changes (no dirty reads). It is enough for single-statement reads and for writes whose conflicts are caught another way.

**REPEATABLE READ for the summary.** The summary cards are three queries: total, Interview count and Offer count. Under READ COMMITTED each query takes a fresh snapshot, so an application saved between them could make the cards disagree with each other. Under REPEATABLE READ all three read the same snapshot. Because the transaction is read-only, it can never fail with a serialization error.

**Optimistic locking (lost updates).** Two people can open the same application and both press Save. Without protection, the second save would silently overwrite the first (a lost update), and no isolation level short of SERIALIZABLE would prevent it. The `applications.version` column (`@Version` on `Application`) prevents it in two layers:

1. The form sends back the version it was opened with. If the row has been saved since, `updateApplication` refuses with `409 Conflict` and asks the user to reopen it.
2. If two saves pass that check at the same moment, PostgreSQL decides. Hibernate writes `UPDATE applications SET ..., version = version + 1 WHERE application_id = ? AND version = ?`; the second update matches no row, fails and rolls back (also `409`).

Optimistic locking takes no locks while someone has the form open, which suits an app where simultaneous edits of the same row are rare.

**Constraints as the last guard.** `createCompany` checks that the name is free and then inserts; `deleteCompany` counts the company's applications and then deletes it. Under READ COMMITTED another transaction could act between the check and the write. The `UNIQUE (name)` and `FOREIGN KEY (company_id)` constraints catch that case: the second write fails, its transaction rolls back, and the API answers `409 Conflict` (`GlobalExceptionHandler`).

[`TransactionTest`](backend/src/test/java/lu1184/recruiting_analytics/TransactionTest.java) demonstrates the rollback, the refused stale update, and a real concurrent write: transaction A reads an application, transaction B updates and commits it on another thread, and A's update is then rejected by the version check, leaving B's change in place.

## Running it locally

### Prerequisites

- Java 21 (the Maven Wrapper downloads Maven automatically)
- PostgreSQL 18 running on `localhost:5432`
- Node.js and npm

### 1. Create the database

```powershell
psql -U postgres -c "CREATE DATABASE cs348project;"
psql -U postgres -d cs348project -f database/schema.sql
```

### 2. Set the database password

```powershell
Copy-Item backend/.env.example backend/.env
# then edit backend/.env and set DB_PASSWORD
```

`backend/.env` is ignored by Git. It is read from the current working directory, so start the backend from inside `backend/`.

### 3. Start the backend

```powershell
cd backend
.\mvnw.cmd spring-boot:run
```

The API runs at <http://localhost:8080>.

### 4. Run the tests

```powershell
cd backend
.\mvnw.cmd test
```

The tests use the local `cs348project` database. They roll back or delete everything they create.

### 5. Start the frontend

```powershell
cd frontend
npm install
npm run dev
```

Open <http://localhost:3000>.

## Cloud deployment (extra credit)

The app runs on Google Cloud:

- **Live app:** https://frontend-737591692898.us-central1.run.app
- **API:** https://backend-737591692898.us-central1.run.app (for example `/applications/summary`)

| Part | Google Cloud service |
| ---- | -------------------- |
| Database | Cloud SQL for PostgreSQL 18 (`cs348-db`, database `cs348project`), loaded from `database/schema.sql` |
| Backend | Cloud Run service `backend`, built from `backend/Dockerfile` |
| Frontend | Cloud Run service `frontend`, built from `frontend/Dockerfile` via `frontend/cloudbuild.yaml` |
| Database password | Secret Manager secret `db-password`, given to the backend as `DB_PASSWORD` |

The backend reaches Cloud SQL through the Cloud SQL connector (`postgres-socket-factory`), authorized by its service account's `Cloud SQL Client` role, so the database accepts no connections from the internet. The backend gets `DB_URL`, `DB_USERNAME`, `DB_PASSWORD` and `CORS_ALLOWED_ORIGINS` from the Cloud Run service; locally the same settings default to `localhost` and `backend/.env`.

## REST API

| Method | Path                     | Purpose                                                       |
| ------ | ------------------------ | ------------------------------------------------------------- |
| GET    | `/applications`          | Report; optional `companyId`, `status`, `startDate`, `endDate` |
| GET    | `/applications/summary`  | Total, Interview and Offer counts                             |
| GET    | `/applications/{id}`     | One application                                               |
| POST   | `/applications`          | Create (with `companyId`, or `companyName` for a new company) |
| PUT    | `/applications/{id}`     | Update; requires the `version` it was opened with (`409` if stale) |
| DELETE | `/applications/{id}`     | Delete                                                        |
| GET    | `/companies`             | All companies, by name (drop-downs)                           |
| POST   | `/companies`             | Create a company                                              |
| DELETE | `/companies/{id}`        | Delete a company with no applications                         |

## AI Usage

AI coding assistants were used while building this project:

- **Cursor (agent mode):** generated and modified backend code (REST endpoints, service logic, the JPA Specification behind the report filters, the summary endpoint, company deletion rules, exception handling and `.env` loading) and frontend code (API client, dashboard page, form, filter, summary and company-management components); prepared `.gitignore`, `.env.example`, `database/schema.sql` and documentation.
- **Claude Code:** checked the project against the Stage 2 and Stage 3 requirements, designed and added the indexes for the report and company lookup, extracted this repository from the larger project (removing the Gmail integration and keeping only the required features), added optimistic locking and the explicit isolation levels, and wrote the SQL injection and transaction tests.

Verification of AI-generated code:

- **Testing by hand in the UI:** I loaded the dashboard and checked it showed my existing applications. I filtered by Rejected when no application matched and confirmed the table was empty, then cleared the filter and confirmed everything came back. I added an application with status Offer and checked that the summary cards updated (total, interviews and offers), then deleted it and checked the counts went back to their previous values.
- **Testing the REST API directly:** I called the endpoints from PowerShell, without the frontend: `GET /applications`, `POST` to create an application, `PUT /applications/1` to change its status to Interview, `GET /applications/1` to confirm the change was saved in the database, and `DELETE` to remove it.
- **Automated tests:** I ran the backend tests (`mvnw test`) and read the SQL injection and transaction tests to make sure they check what they claim: injection strings are stored as plain text or match nothing, a failed insert rolls back the new company, and a stale or concurrent update is rejected instead of overwriting another change.
- **Security:** I ran `git check-ignore -v backend/.env` to confirm the file with my database password is ignored by Git and never committed.
- **Checking against official documentation:** I read the PostgreSQL documentation on transaction isolation to confirm what READ COMMITTED and REPEATABLE READ guarantee, which is why the summary cards use REPEATABLE READ, and the Hibernate/JPA documentation on `@Version` to confirm how optimistic locking detects a conflicting update.
- **Corrections and rejected suggestions:** an AI-suggested change to raise the Gmail API rate limit (15 requests per second) caused rate-limit errors when I ran it, so I reverted it. I also decided to leave the Gmail integration and email-matching logic out of this submission so that the repository only contains what the project requires.

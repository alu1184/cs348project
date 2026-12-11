-- CS348 project: job application tracker (PostgreSQL).
-- Creates every table, key, constraint and index the backend needs on an
-- empty database. The backend runs with spring.jpa.hibernate.ddl-auto=validate,
-- so these tables must exist before the Spring Boot application starts.
--
-- Usage:
--   createdb -U postgres cs348project
--   psql -U postgres -d cs348project -f database/schema.sql

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

-- A company you applied to. Filled into the company drop-downs.
CREATE TABLE public.companies (
    company_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name character varying(255) NOT NULL,
    CONSTRAINT companies_name_key UNIQUE (name)
);

-- One job application (Requirement 1: insert / update / delete;
-- Requirement 2: filtered report). Each application belongs to exactly one
-- company; a company cannot be deleted while applications reference it.
CREATE TABLE public.applications (
    application_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    company_id bigint NOT NULL,
    "position" character varying(255) NOT NULL,
    status character varying(50) DEFAULT 'Applied' NOT NULL,
    applied_date date,
    job_url character varying(1000),
    -- Optimistic locking: incremented on every update; an update that
    -- expects an older version is rejected (see Application.version).
    version bigint DEFAULT 0 NOT NULL,
    CONSTRAINT applications_company_id_fkey
        FOREIGN KEY (company_id) REFERENCES public.companies (company_id)
);

-- ---------------------------------------------------------------------------
-- Indexes (all B-tree, PostgreSQL's default)
-- ---------------------------------------------------------------------------
-- The report is GET /applications: the dashboard table and its Company /
-- Status / Start date / End date filters, built in
-- ApplicationSpecifications.filter.

-- Company filter, optionally with a date range:
--   WHERE company_id = ? [AND applied_date >= ? AND applied_date <= ?]
-- Also the "can this company be deleted?" check (countByCompanyId) and joins
-- from companies to applications. PostgreSQL does not index foreign keys on
-- its own.
CREATE INDEX idx_applications_company_applied_date
    ON public.applications (company_id, applied_date);

-- Status filter, optionally with a date range:
--   WHERE status = ? [AND applied_date >= ? AND applied_date <= ?]
-- Also the dashboard summary cards (countByStatus('Interview'/'Offer')).
CREATE INDEX idx_applications_status_applied_date
    ON public.applications (status, applied_date);

-- Date range on its own (Start date / End date with no company or status).
CREATE INDEX idx_applications_applied_date
    ON public.applications (applied_date);

-- Company lookup by name, ignoring case, when an application is saved with a
-- typed company name (findByNameIgnoreCase / existsByNameIgnoreCase, which
-- Spring Data runs as upper(name) = upper(?)). The UNIQUE (name) index above
-- cannot serve upper(name); it serves the drop-down query instead
-- (SELECT ... FROM companies ORDER BY name).
CREATE INDEX idx_companies_name_upper
    ON public.companies (upper(name));

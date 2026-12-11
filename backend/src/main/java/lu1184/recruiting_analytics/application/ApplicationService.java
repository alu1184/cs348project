package lu1184.recruiting_analytics.application;

import java.time.LocalDate;
import java.util.List;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import lu1184.recruiting_analytics.common.ConflictException;

import lu1184.recruiting_analytics.company.Company;
import lu1184.recruiting_analytics.company.CompanyRepository;
import lu1184.recruiting_analytics.application.response.ApplicationResponse;
import lu1184.recruiting_analytics.application.response.ApplicationSummaryResponse;

/**
 * Every method runs in one database transaction. The isolation level is
 * stated on each method: READ COMMITTED (PostgreSQL's default) everywhere,
 * except the summary, which needs one consistent snapshot for its three
 * counts and uses REPEATABLE READ. Concurrent edits of the same application
 * are handled with optimistic locking (Application.version).
 */
@Service
public class ApplicationService {

    private static final String DEFAULT_STATUS = "Applied";

    private final ApplicationRepository applicationRepository;
    private final CompanyRepository companyRepository;

    public ApplicationService(
            ApplicationRepository applicationRepository,
            CompanyRepository companyRepository) {

        this.applicationRepository = applicationRepository;
        this.companyRepository = companyRepository;
    }

    @Transactional(readOnly = true, isolation = Isolation.READ_COMMITTED)
    public List<ApplicationResponse> getAllApplications() {
        return applicationRepository.findAll()
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true, isolation = Isolation.READ_COMMITTED)
    public ApplicationResponse getApplicationById(Long id) {
        Application application = applicationRepository.findById(id)
                .orElseThrow(() ->
                    new IllegalArgumentException(
                        "Application not found: " + id));

        return toResponse(application);
    }

    /**
     * One transaction: when the user types a new company name, the company
     * row and the application row are inserted together. If anything after
     * the company insert fails (e.g. an empty position), the whole
     * transaction rolls back, so no orphan company is left behind.
     */
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public ApplicationResponse createApplication(
            Long companyId,
            String companyName,
            String position,
            String status,
            LocalDate appliedDate,
            String jobUrl) {

        Company company = resolveCompany(companyId, companyName);

        if (position == null || position.isBlank()) {
            throw new IllegalArgumentException(
                "Position cannot be empty");
        }

        Application application = new Application();
        application.setCompany(company);
        application.setPosition(position.trim());
        application.setStatus(normalizeStatus(status));
        application.setAppliedDate(appliedDate);
        application.setJobUrl(normalizeJobUrl(jobUrl));

        Application saved = applicationRepository.save(application);

        return toResponse(saved);
    }

    /**
     * Optimistic locking prevents lost updates when two people edit the same
     * application:
     * 1. The client sends the version it saw when it opened the form. If
     *    the row has been saved since, its version is higher and the update
     *    is refused (409 Conflict) instead of overwriting that change.
     * 2. Two updates that both pass step 1 at the same moment are caught by
     *    PostgreSQL: Hibernate writes
     *    UPDATE applications SET ..., version = version + 1
     *    WHERE application_id = ? AND version = ?
     *    and the second one matches no row, so it fails and rolls back
     *    (ObjectOptimisticLockingFailureException, also 409).
     * READ COMMITTED is enough here: the version check, not the isolation
     * level, is what detects the conflicting write.
     */
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public ApplicationResponse updateApplication(
            Long id,
            Long companyId,
            String companyName,
            String position,
            String status,
            LocalDate appliedDate,
            String jobUrl,
            Long expectedVersion) {

        Application application = applicationRepository.findById(id)
                .orElseThrow(() ->
                    new IllegalArgumentException(
                        "Application not found: " + id));

        if (expectedVersion == null) {
            throw new IllegalArgumentException("version is required to update an application");
        }

        if (!expectedVersion.equals(application.getVersion())) {
            throw new ConflictException(
                "This application was changed by someone else after you opened it. "
                    + "Close the form and open it again to see the latest version.");
        }

        if (position == null || position.isBlank()) {
            throw new IllegalArgumentException("Position cannot be empty");
        }

        if (status == null || status.isBlank()) {
            throw new IllegalArgumentException("Status cannot be empty");
        }

        boolean companyProvided = companyId != null
                || (companyName != null && !companyName.isBlank());

        if (companyProvided) {
            Company company = resolveCompany(companyId, companyName);
            application.setCompany(company);
        }

        application.setPosition(position.trim());
        application.setStatus(status.trim());
        application.setAppliedDate(appliedDate);
        application.setJobUrl(normalizeJobUrl(jobUrl));

        // Flush now so the versioned UPDATE runs inside this method and the
        // response carries the new version number.
        Application saved = applicationRepository.saveAndFlush(application);

        return toResponse(saved);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public void deleteApplication(Long id) {

        if (!applicationRepository.existsById(id)) {
            throw new IllegalArgumentException(
                "Application not found: " + id);
        }

        applicationRepository.deleteById(id);
    }

    // The report: one SELECT, so READ COMMITTED already gives it a
    // consistent view of committed data.
    @Transactional(readOnly = true, isolation = Isolation.READ_COMMITTED)
    public List<ApplicationResponse> searchApplications(
            Long companyId,
            String status,
            LocalDate startDate,
            LocalDate endDate) {

        if (startDate != null && endDate != null
                && startDate.isAfter(endDate)) {
            throw new IllegalArgumentException(
                "Start date cannot be after end date");
        }

        var specification = ApplicationSpecifications.filter(
            companyId, status, startDate, endDate
        );

        return applicationRepository.findAll(specification)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    // Used by the dashboard summary cards. Each count is its own
    // COUNT(*) query so PostgreSQL does the aggregation; this never
    // depends on the table's current filters, which is why it takes
    // no parameters.
    //
    // REPEATABLE READ: the three counts are three separate SELECTs. Under
    // READ COMMITTED each one would see the data committed when it starts,
    // so an application inserted or changed between them could make the
    // cards disagree (e.g. Interviews counted against a different total).
    // REPEATABLE READ runs all three against one snapshot taken at the
    // first query. It is read-only, so it can never fail with a
    // serialization error.
    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public ApplicationSummaryResponse getSummary() {
        long total = applicationRepository.count();
        long interviews = applicationRepository.countByStatus("Interview");
        long offers = applicationRepository.countByStatus("Offer");

        return new ApplicationSummaryResponse(total, interviews, offers);
    }

    /**
     * Resolves a company either by id (selecting an existing company)
     * or by name (free-text entry). When resolving by name, an existing
     * company with a case-insensitive matching name is reused instead of
     * creating a duplicate; a new company is created only if no match
     * exists. Centralizing this here keeps application records anchored
     * to a single company entity regardless of how they are created.
     */
    private Company resolveCompany(Long companyId, String companyName) {
        if (companyId != null) {
            return companyRepository.findById(companyId)
                    .orElseThrow(() ->
                        new IllegalArgumentException(
                            "Company not found: " + companyId));
        }

        if (companyName != null && !companyName.isBlank()) {
            String cleanName = companyName.trim();
            return companyRepository.findByNameIgnoreCase(cleanName)
                    .orElseGet(() ->
                        companyRepository.save(new Company(cleanName)));
        }

        throw new IllegalArgumentException(
            "Either companyId or companyName must be provided");
    }

    private String normalizeStatus(String status) {
        return (status == null || status.isBlank())
                ? DEFAULT_STATUS
                : status.trim();
    }

    private String normalizeJobUrl(String jobUrl) {
        return (jobUrl == null || jobUrl.isBlank())
                ? null
                : jobUrl.trim();
    }

    private ApplicationResponse toResponse(Application application) {
        return new ApplicationResponse(
            application.getId(),
            application.getCompany().getId(),
            application.getCompany().getName(),
            application.getPosition(),
            application.getStatus(),
            application.getAppliedDate(),
            application.getJobUrl(),
            application.getVersion()
        );
    }
}

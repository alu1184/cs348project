package lu1184.recruiting_analytics;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CompletableFuture;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.transaction.support.TransactionTemplate;

import lu1184.recruiting_analytics.application.Application;
import lu1184.recruiting_analytics.application.ApplicationRepository;
import lu1184.recruiting_analytics.application.ApplicationService;
import lu1184.recruiting_analytics.application.response.ApplicationResponse;
import lu1184.recruiting_analytics.common.ConflictException;
import lu1184.recruiting_analytics.company.CompanyRepository;

/**
 * Transactions and concurrent access. These tests need real commits (one
 * transaction must see what another committed), so they are not wrapped in
 * a rolled-back test transaction; everything they create uses a unique
 * "zz-tx-" company name and is deleted afterwards.
 */
@SpringBootTest
class TransactionTest {

    private static final LocalDate APPLIED = LocalDate.of(2026, 12, 1);

    @Autowired
    private ApplicationService applicationService;
    @Autowired
    private ApplicationRepository applicationRepository;
    @Autowired
    private CompanyRepository companyRepository;
    @Autowired
    private TransactionTemplate transactionTemplate;

    private final List<String> companiesToDelete = new ArrayList<>();

    @AfterEach
    void cleanUp() {
        for (String name : companiesToDelete) {
            companyRepository.findByNameIgnoreCase(name).ifPresent(company -> {
                applicationRepository.findAll().stream()
                    .filter(app -> app.getCompany().getId().equals(company.getId()))
                    .forEach(applicationRepository::delete);
                companyRepository.delete(company);
            });
        }
    }

    // --- Atomicity: all or nothing ----------------------------------------

    @Test
    void failedInsertRollsBackTheNewCompanyToo() {
        String company = uniqueCompany();

        // The company insert runs first, then the empty position is rejected.
        assertThatThrownBy(() -> applicationService.createApplication(null, company, "   ", "Applied", APPLIED, null))
            .isInstanceOf(IllegalArgumentException.class);

        // The whole transaction rolled back: the company was not kept either.
        assertThat(companyRepository.findByNameIgnoreCase(company)).isEmpty();
    }

    // --- Optimistic locking: no lost updates ------------------------------

    @Test
    void updateWithTheCurrentVersionSucceedsAndIncrementsIt() {
        ApplicationResponse created = create();
        assertThat(created.version()).isZero();

        ApplicationResponse updated = update(created, "Interview", created.version());

        assertThat(updated.status()).isEqualTo("Interview");
        assertThat(updated.version()).isEqualTo(1L);
    }

    @Test
    void updateFromAStaleFormIsRefused() {
        ApplicationResponse created = create();
        // Two people open the same application (both see version 0).
        long versionSeenByBoth = created.version();

        // The first one saves.
        update(created, "Interview", versionSeenByBoth);

        // The second one's save would overwrite that change, so it is refused.
        assertThatThrownBy(() -> update(created, "Rejected", versionSeenByBoth))
            .isInstanceOf(ConflictException.class);
        assertThat(applicationRepository.findById(created.id()).orElseThrow().getStatus()).isEqualTo("Interview");
    }

    @Test
    void concurrentWriteIsDetectedByTheVersionedUpdate() {
        ApplicationResponse created = create();

        // Transaction A reads the row (version 0) and changes it in memory...
        assertThatThrownBy(() -> transactionTemplate.executeWithoutResult(status -> {
            Application inA = applicationRepository.findById(created.id()).orElseThrow();
            inA.setStatus("Offer");

            // ...while transaction B, on another thread, updates and commits
            // the same row (version 0 -> 1).
            CompletableFuture.runAsync(() -> update(created, "Rejected", created.version())).join();

            // A's write is UPDATE ... WHERE application_id = ? AND version = 0,
            // which now matches no row, so it fails and A rolls back.
            applicationRepository.saveAndFlush(inA);
        })).isInstanceOf(ObjectOptimisticLockingFailureException.class);

        // B's change survived; A's was not silently written over it.
        Application stored = applicationRepository.findById(created.id()).orElseThrow();
        assertThat(stored.getStatus()).isEqualTo("Rejected");
        assertThat(stored.getVersion()).isEqualTo(1L);
    }

    // --- Helpers ------------------------------------------------------------

    private ApplicationResponse create() {
        return applicationService.createApplication(null, uniqueCompany(), "Engineer", "Applied", APPLIED, null);
    }

    private ApplicationResponse update(ApplicationResponse app, String status, Long version) {
        return applicationService.updateApplication(
            app.id(), app.companyId(), null, app.position(), status, app.appliedDate(), app.jobUrl(), version);
    }

    private String uniqueCompany() {
        String name = "zz-tx-" + System.nanoTime();
        companiesToDelete.add(name);
        return name;
    }
}

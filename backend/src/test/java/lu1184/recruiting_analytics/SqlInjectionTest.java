package lu1184.recruiting_analytics;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.transaction.annotation.Transactional;

import lu1184.recruiting_analytics.application.ApplicationRepository;
import lu1184.recruiting_analytics.application.ApplicationService;
import lu1184.recruiting_analytics.company.CompanyRepository;
import lu1184.recruiting_analytics.company.CompanyService;

/**
 * SQL injection attempts are treated as plain data. Every value reaches
 * PostgreSQL as a bound parameter of a prepared statement, never as part of
 * the SQL text, so quotes and SQL keywords in user input change nothing.
 *
 * Runs against the local database inside a transaction that is rolled back
 * after each test, so it leaves no data behind.
 */
@SpringBootTest
@Transactional
class SqlInjectionTest {

    private static final String DROP_TABLE = "Robert'); DROP TABLE applications; --";
    private static final String ALWAYS_TRUE = "Applied' OR '1'='1";

    @Autowired
    private ApplicationService applicationService;
    @Autowired
    private CompanyService companyService;
    @Autowired
    private ApplicationRepository applicationRepository;
    @Autowired
    private CompanyRepository companyRepository;

    @Test
    void companyNameWithSqlIsStoredAsTextAndRunsNothing() {
        long applicationsBefore = applicationRepository.count();

        companyService.createCompany(DROP_TABLE);

        // The name was saved exactly as typed...
        assertThat(companyRepository.findByNameIgnoreCase(DROP_TABLE)).isPresent();
        // ...and the DROP TABLE never ran: the table is still there, unchanged.
        assertThat(applicationRepository.count()).isEqualTo(applicationsBefore);
    }

    @Test
    void statusFilterWithSqlMatchesNothing() {
        String company = "zz-injection-" + System.nanoTime();
        applicationService.createApplication(null, company, "Engineer", "Applied", LocalDate.of(2026, 12, 1), null);

        // A real status finds the application.
        assertThat(applicationService.searchApplications(null, "Applied", null, null)).isNotEmpty();
        // If this were concatenated into the SQL it would become
        //   WHERE status = 'Applied' OR '1'='1'
        // and return every row. As a bound parameter it is compared as one
        // literal string, and no application has that status.
        assertThat(applicationService.searchApplications(null, ALWAYS_TRUE, null, null)).isEmpty();
    }

    @Test
    void companyLookupWithSqlFindsNothing() {
        companyService.createCompany("zz-lookup-" + System.nanoTime());

        assertThat(companyRepository.findByNameIgnoreCase("' OR '1'='1")).isEmpty();
        assertThat(companyRepository.existsByNameIgnoreCase("x' OR 1=1 --")).isFalse();
    }
}

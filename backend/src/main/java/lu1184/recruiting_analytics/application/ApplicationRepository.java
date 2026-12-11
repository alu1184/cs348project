package lu1184.recruiting_analytics.application;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

public interface ApplicationRepository extends
        JpaRepository<Application, Long>,
        JpaSpecificationExecutor<Application> {

    // Spring Data turns this into
    // SELECT COUNT(*) FROM applications WHERE status = ?
    // so the count happens in PostgreSQL, not by loading every row
    // into Java and counting them there.
    long countByStatus(String status);

    // Resolves the nested "company.id" path (Application -> Company)
    // into SELECT COUNT(*) FROM applications WHERE company_id = ?.
    // Used to check whether a company is safe to delete.
    long countByCompanyId(Long companyId);
}

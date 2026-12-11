package lu1184.recruiting_analytics.application;

import java.time.LocalDate;

import org.springframework.data.jpa.domain.Specification;

public class ApplicationSpecifications {

    public static Specification<Application> filter(
            Long companyId,
            String status,
            LocalDate startDate,
            LocalDate endDate) {

        return (root, query, cb) -> {

            var conditions = cb.conjunction();

            if (companyId != null) {
                conditions = cb.and(
                    conditions,
                    cb.equal(root.get("company").get("id"), companyId)
                );
            }

            if (status != null && !status.isBlank()) {
                conditions = cb.and(
                    conditions,
                    cb.equal(root.get("status"), status)
                );
            }

            if (startDate != null) {
                conditions = cb.and(
                    conditions,
                    cb.greaterThanOrEqualTo(
                        root.get("appliedDate"), startDate)
                );
            }

            if (endDate != null) {
                conditions = cb.and(
                    conditions,
                    cb.lessThanOrEqualTo(
                        root.get("appliedDate"), endDate)
                );
            }

            return conditions;
        };
    }
}

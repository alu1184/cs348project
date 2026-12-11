package lu1184.recruiting_analytics.application.response;

import java.time.LocalDate;

public record ApplicationResponse(
    Long id,
    Long companyId,
    String companyName,
    String position,
    String status,
    LocalDate appliedDate,
    String jobUrl,
    // Optimistic-locking version; sent back with an update.
    Long version
) {
}

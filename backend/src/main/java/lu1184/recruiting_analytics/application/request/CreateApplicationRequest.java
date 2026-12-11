package lu1184.recruiting_analytics.application.request;

import java.time.LocalDate;

/**
 * Either companyId (selecting an existing company) or companyName
 * (entering a new/unlisted company by name) must be provided.
 * When companyName is used, the backend reuses an existing company
 * with a case-insensitive matching name instead of creating a duplicate.
 */
public record CreateApplicationRequest(
    Long companyId,
    String companyName,
    String position,
    String status,
    LocalDate appliedDate,
    String jobUrl
) {
}

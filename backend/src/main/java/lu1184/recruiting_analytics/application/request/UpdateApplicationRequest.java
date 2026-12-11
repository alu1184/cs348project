package lu1184.recruiting_analytics.application.request;

import java.time.LocalDate;

/**
 * companyId / companyName are optional; when both are omitted the
 * application keeps its current company. Mirrors CreateApplicationRequest's
 * find-or-create behavior when a companyName is supplied.
 *
 * version is the application's version when the user opened it for
 * editing (from ApplicationResponse); the update is refused with 409
 * Conflict if the application has changed since.
 */
public record UpdateApplicationRequest(
    Long companyId,
    String companyName,
    String position,
    String status,
    LocalDate appliedDate,
    String jobUrl,
    Long version
) {
}

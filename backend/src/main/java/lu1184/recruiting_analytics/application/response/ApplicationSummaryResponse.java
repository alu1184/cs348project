package lu1184.recruiting_analytics.application.response;

/**
 * Dashboard-wide counts. Deliberately independent of any search/filter
 * parameters: this always reflects every application record in
 * PostgreSQL, matching the "Total Applications / Interviews / Offers"
 * summary cards regardless of what the user has filtered the table by.
 */
public record ApplicationSummaryResponse(
    long totalApplications,
    long interviews,
    long offers
) {
}

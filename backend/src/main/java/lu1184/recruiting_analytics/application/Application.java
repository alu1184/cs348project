package lu1184.recruiting_analytics.application;

import jakarta.persistence.*;
import java.time.LocalDate;
import lu1184.recruiting_analytics.company.Company;

/** One job application (table {@code applications}); each belongs to one company. */
@Entity
@Table(name = "applications")
public class Application {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "application_id")
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "company_id", nullable = false)
    private Company company;

    @Column(name = "position", nullable = false)
    private String position;

    @Column(name = "status", nullable = false)
    private String status = "Applied";

    @Column(name = "applied_date")
    private LocalDate appliedDate;

    @Column(name = "job_url", length = 1000)
    private String jobUrl;

    // Optimistic locking: Hibernate adds "AND version = ?" to every UPDATE
    // and DELETE of this row and increments the column. If another
    // transaction changed the row first, no row matches and the update
    // fails instead of silently overwriting the other change (lost update).
    @Version
    @Column(name = "version", nullable = false)
    private Long version;

    public Application() {
    }

    public Long getId() {
        return id;
    }

    public Company getCompany() {
        return company;
    }

    public void setCompany(Company company) {
        this.company = company;
    }

    public String getPosition() {
        return position;
    }

    public void setPosition(String position) {
        this.position = position;
    }

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public LocalDate getAppliedDate() {
        return appliedDate;
    }

    public void setAppliedDate(LocalDate appliedDate) {
        this.appliedDate = appliedDate;
    }

    public String getJobUrl() {
        return jobUrl;
    }

    public void setJobUrl(String jobUrl) {
        this.jobUrl = jobUrl;
    }

    public Long getVersion() {
        return version;
    }
}

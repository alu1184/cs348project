package lu1184.recruiting_analytics.company;

import java.util.List;

import org.springframework.data.domain.Sort;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import lu1184.recruiting_analytics.application.ApplicationRepository;
import lu1184.recruiting_analytics.company.response.CompanyResponse;

@Service
public class CompanyService {

    private final CompanyRepository companyRepository;
    private final ApplicationRepository applicationRepository;

    public CompanyService(
            CompanyRepository companyRepository,
            ApplicationRepository applicationRepository) {

        this.companyRepository = companyRepository;
        this.applicationRepository = applicationRepository;
    }

    @Transactional(readOnly = true, isolation = Isolation.READ_COMMITTED)
    public List<CompanyResponse> getAllCompanies() {
        // SELECT ... FROM companies ORDER BY name: fills the company
        // drop-downs, alphabetically.
        return companyRepository.findAll(Sort.by("name"))
                .stream()
                .map(this::toResponse)
                .toList();
    }

    // The exists check and the insert are not atomic under READ COMMITTED:
    // two requests could both see "not taken" and insert the same name. The
    // UNIQUE (name) constraint catches the second insert, which then fails
    // and rolls back (409 via GlobalExceptionHandler).
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public CompanyResponse createCompany(String name) {

        if (name == null || name.isBlank()) {
            throw new IllegalArgumentException(
                "Company name cannot be empty");
        }

        String cleanName = name.trim();

        if (companyRepository.existsByNameIgnoreCase(cleanName)) {
            throw new IllegalArgumentException(
                "Company already exists: " + cleanName);
        }

        Company company = new Company(cleanName);
        Company saved = companyRepository.save(company);

        return toResponse(saved);
    }

    /**
     * Deletes a company only if nothing references it. Applications
     * hold a required (non-null) foreign key to companies
     * ({@code applications.company_id}), so blindly deleting a company
     * that still has applications would either violate that foreign
     * key constraint at the database level or, with cascading delete,
     * silently destroy application history. Neither is acceptable:
     * this method checks first and fails with a clear message instead,
     * leaving it to the user to delete/reassign those applications
     * (or, later, to a merge feature for duplicate companies) before
     * the company itself can be removed.
     */
    // Same pattern: an application could be added to this company between
    // the count and the delete. The foreign key on applications.company_id
    // then makes the delete fail and roll back, so no application is ever
    // left pointing at a missing company.
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public void deleteCompany(Long id) {
        Company company = companyRepository.findById(id)
                .orElseThrow(() ->
                    new IllegalArgumentException(
                        "Company not found: " + id));

        long applicationCount = applicationRepository.countByCompanyId(id);

        if (applicationCount > 0) {
            throw new IllegalArgumentException(
                "Cannot delete \"" + company.getName() + "\": "
                    + applicationCount
                    + " application(s) still reference it. Delete or "
                    + "reassign those applications first.");
        }

        companyRepository.delete(company);
    }

    private CompanyResponse toResponse(Company company) {
        return new CompanyResponse(
            company.getId(),
            company.getName()
        );
    }
}

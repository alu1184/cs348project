package lu1184.recruiting_analytics.application;

import java.time.LocalDate;
import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import lu1184.recruiting_analytics.application.request.CreateApplicationRequest;
import lu1184.recruiting_analytics.application.request.UpdateApplicationRequest;
import lu1184.recruiting_analytics.application.response.ApplicationResponse;
import lu1184.recruiting_analytics.application.response.ApplicationSummaryResponse;

@CrossOrigin(origins = "${app.cors.allowed-origins}")
@RestController
@RequestMapping("/applications")
public class ApplicationController {

    private final ApplicationService applicationService;

    public ApplicationController(ApplicationService applicationService) {
        this.applicationService = applicationService;
    }

    @GetMapping
    public List<ApplicationResponse> getApplications(
            @RequestParam(required = false) Long companyId,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) LocalDate startDate,
            @RequestParam(required = false) LocalDate endDate) {

        return applicationService.searchApplications(
            companyId, status, startDate, endDate
        );
    }

    // Declared before "/{id}" so it reads naturally next to the other
    // collection-level endpoint; Spring Boot matches this literal path
    // ahead of the "{id}" variable regardless of declaration order, so
    // a request to /applications/summary never gets routed to
    // getApplicationById and fails trying to parse "summary" as a Long.
    @GetMapping("/summary")
    public ApplicationSummaryResponse getSummary() {
        return applicationService.getSummary();
    }

    @GetMapping("/{id}")
    public ApplicationResponse getApplicationById(@PathVariable Long id) {
        return applicationService.getApplicationById(id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ApplicationResponse createApplication(
            @RequestBody CreateApplicationRequest request) {

        return applicationService.createApplication(
            request.companyId(),
            request.companyName(),
            request.position(),
            request.status(),
            request.appliedDate(),
            request.jobUrl()
        );
    }

    @PutMapping("/{id}")
    public ApplicationResponse updateApplication(
            @PathVariable Long id,
            @RequestBody UpdateApplicationRequest request) {

        return applicationService.updateApplication(
            id,
            request.companyId(),
            request.companyName(),
            request.position(),
            request.status(),
            request.appliedDate(),
            request.jobUrl(),
            request.version()
        );
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteApplication(@PathVariable Long id) {
        applicationService.deleteApplication(id);
    }
}

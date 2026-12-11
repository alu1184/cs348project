package lu1184.recruiting_analytics.common;

import java.util.Map;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

/**
 * Turns failures into JSON responses with a plain message instead of
 * Spring's default opaque 500 response.
 */
@RestControllerAdvice
public class GlobalExceptionHandler {

    // Validation and lookup failures from the service layer.
    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<Map<String, String>> handleIllegalArgument(
            IllegalArgumentException exception) {

        return message(HttpStatus.BAD_REQUEST, exception.getMessage());
    }

    // The client sent a stale version (see ApplicationService.updateApplication).
    @ExceptionHandler(ConflictException.class)
    public ResponseEntity<Map<String, String>> handleConflict(ConflictException exception) {
        return message(HttpStatus.CONFLICT, exception.getMessage());
    }

    // Another transaction updated or deleted the row between this
    // transaction's read and its write: Hibernate's
    // "UPDATE ... WHERE application_id = ? AND version = ?" matched no row.
    @ExceptionHandler(ObjectOptimisticLockingFailureException.class)
    public ResponseEntity<Map<String, String>> handleOptimisticLock(
            ObjectOptimisticLockingFailureException exception) {

        return message(HttpStatus.CONFLICT,
            "This record was changed or deleted by someone else at the same time. Reload and try again.");
    }

    // A constraint in PostgreSQL rejected the change, e.g. two requests
    // creating the same company name at once (UNIQUE), or an application
    // added to a company while it was being deleted (FOREIGN KEY). The
    // transaction has been rolled back.
    @ExceptionHandler(DataIntegrityViolationException.class)
    public ResponseEntity<Map<String, String>> handleDataIntegrity(
            DataIntegrityViolationException exception) {

        return message(HttpStatus.CONFLICT,
            "The change conflicts with other data that was saved at the same time. Reload and try again.");
    }

    private static ResponseEntity<Map<String, String>> message(HttpStatus status, String message) {
        return ResponseEntity.status(status).body(Map.of("message", message));
    }
}

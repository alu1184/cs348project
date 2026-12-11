package lu1184.recruiting_analytics.common;

/**
 * The request conflicts with the current state of the data, e.g. the
 * application was changed by someone else since it was opened for editing.
 * Answered with 409 Conflict by GlobalExceptionHandler.
 */
public class ConflictException extends RuntimeException {

    public ConflictException(String message) {
        super(message);
    }
}

package com.agrirent.common;

import com.agrirent.common.exception.ForbiddenException;
import com.agrirent.common.exception.GlobalExceptionHandler;
import com.agrirent.common.exception.InvalidStateTransitionException;
import com.agrirent.common.exception.ResourceNotFoundException;
import com.agrirent.common.response.ApiError;
import org.junit.jupiter.api.Test;
import org.springframework.core.MethodParameter;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.validation.BeanPropertyBindingResult;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;

import java.lang.reflect.Method;

import static org.assertj.core.api.Assertions.assertThat;

class GlobalExceptionHandlerTest {

    private final GlobalExceptionHandler handler = new GlobalExceptionHandler();

    @SuppressWarnings("unused")
    private void dummyTarget(String value) {
        // Used only to construct MethodParameter for validation error test.
    }

    @Test
    void handlesResourceNotFoundWithStandardApiError() {
        ResponseEntity<ApiError> response = handler.handleApiException(
                new ResourceNotFoundException("Equipment", "eq-1"));

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
        ApiError body = response.getBody();
        assertThat(body).isNotNull();
        assertThat(body.isSuccess()).isFalse();
        assertThat(body.getData()).isNull();
        assertThat(body.getStatusCode()).isEqualTo(404);
        assertThat(body.getMessage()).contains("eq-1");
        assertThat(body.getErrors()).isEmpty();
    }

    @Test
    void handlesValidationErrorsAsMapOfFieldToMessage() throws NoSuchMethodException {
        BeanPropertyBindingResult bindingResult = new BeanPropertyBindingResult(new Object(), "request");
        bindingResult.addError(new FieldError("request", "email", "Email is required"));
        bindingResult.addError(new FieldError("request", "phone", "Invalid phone number"));

        Method method = getClass().getDeclaredMethod("dummyTarget", String.class);
        MethodParameter parameter = new MethodParameter(method, 0);
        MethodArgumentNotValidException ex = new MethodArgumentNotValidException(parameter, bindingResult);

        ResponseEntity<ApiError> response = handler.handleValidation(ex);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        ApiError body = response.getBody();
        assertThat(body).isNotNull();
        assertThat(body.isSuccess()).isFalse();
        assertThat(body.getData()).isNull();
        assertThat(body.getErrors())
                .containsEntry("email", "Email is required")
                .containsEntry("phone", "Invalid phone number");
    }

    @Test
    void handlesInvalidStateTransitionAndForbidden() {
        ResponseEntity<ApiError> conflict = handler.handleApiException(
                new InvalidStateTransitionException("Cannot approve a cancelled booking"));
        assertThat(conflict.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);

        ResponseEntity<ApiError> forbidden = handler.handleApiException(
                new ForbiddenException("Access denied"));
        assertThat(forbidden.getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);

        ResponseEntity<ApiError> springDenied = handler.handleAccessDenied(
                new AccessDeniedException("Denied"));
        assertThat(springDenied.getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);
    }

    @Test
    void masksInternalDetailsOnDataIntegrityAndUnexpectedErrors() {
        ResponseEntity<ApiError> integrity = handler.handleDataIntegrity(
                new DataIntegrityViolationException("duplicate key violates users_email_key"));
        assertThat(integrity.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
        assertThat(integrity.getBody()).isNotNull();
        assertThat(integrity.getBody().getMessage()).doesNotContain("users_email_key");

        ResponseEntity<ApiError> unexpected = handler.handleUnexpected(
                new RuntimeException("Sensitive internal DB failure"));
        assertThat(unexpected.getStatusCode()).isEqualTo(HttpStatus.INTERNAL_SERVER_ERROR);
        assertThat(unexpected.getBody()).isNotNull();
        assertThat(unexpected.getBody().getMessage()).doesNotContain("Sensitive internal DB failure");
    }
}

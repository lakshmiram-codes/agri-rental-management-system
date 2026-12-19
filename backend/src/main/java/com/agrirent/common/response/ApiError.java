package com.agrirent.common.response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Standard API error envelope matching frontend ApiError (errors as field -> message map).
 */
@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ApiError {

    @Builder.Default
    private boolean success = false;

    private String message;

    private Object data;

    private Integer statusCode;

    @Builder.Default
    private Map<String, String> errors = Collections.emptyMap();

    public static ApiError of(int statusCode, String message) {
        return ApiError.builder()
                .success(false)
                .statusCode(statusCode)
                .message(message)
                .data(null)
                .errors(Collections.emptyMap())
                .build();
    }

    public static ApiError of(int statusCode, String message, Map<String, String> errors) {
        Map<String, String> safeErrors = (errors == null || errors.isEmpty())
                ? Collections.emptyMap()
                : Collections.unmodifiableMap(new LinkedHashMap<>(errors));
        return ApiError.builder()
                .success(false)
                .statusCode(statusCode)
                .message(message)
                .data(null)
                .errors(safeErrors)
                .build();
    }
}

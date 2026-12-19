package com.agrirent.common.response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.springframework.data.domain.Page;

import java.util.List;
import java.util.function.Function;

/**
 * Standard paginated payload matching frontend PaginatedResponse<T>.
 */
@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PaginatedResponse<T> {

    private List<T> items;
    private long total;
    private int page;
    private int pageSize;
    private int totalPages;

    public static <E, T> PaginatedResponse<T> fromPage(Page<E> springPage, Function<E, T> mapper) {
        List<T> mappedItems = springPage.getContent().stream().map(mapper).toList();
        return PaginatedResponse.<T>builder()
                .items(mappedItems)
                .total(springPage.getTotalElements())
                .page(springPage.getNumber())
                .pageSize(springPage.getSize())
                .totalPages(springPage.getTotalPages())
                .build();
    }

    public static <T> PaginatedResponse<T> fromPage(Page<T> springPage) {
        return PaginatedResponse.<T>builder()
                .items(springPage.getContent())
                .total(springPage.getTotalElements())
                .page(springPage.getNumber())
                .pageSize(springPage.getSize())
                .totalPages(springPage.getTotalPages())
                .build();
    }
}

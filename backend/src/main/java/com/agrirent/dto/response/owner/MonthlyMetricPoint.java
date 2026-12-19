package com.agrirent.dto.response.owner;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class MonthlyMetricPoint {
    private String label;
    private BigDecimal value;
    private BigDecimal secondaryValue;
}

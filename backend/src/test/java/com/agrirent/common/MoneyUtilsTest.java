package com.agrirent.common;

import com.agrirent.common.util.MoneyUtils;
import com.agrirent.common.util.ReferenceCodeGenerator;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;

import static org.assertj.core.api.Assertions.assertThat;

class MoneyUtilsTest {

    @Test
    void normalizesAndRoundsUsingHalfUp() {
        assertThat(MoneyUtils.normalize(null)).isEqualByComparingTo("0.00");
        assertThat(MoneyUtils.normalize(new BigDecimal("12.345"))).isEqualTo(new BigDecimal("12.35"));
        assertThat(MoneyUtils.add(new BigDecimal("100.10"), new BigDecimal("25.255")))
                .isEqualTo(new BigDecimal("125.36"));
        assertThat(MoneyUtils.subtract(new BigDecimal("100.00"), new BigDecimal("35.50")))
                .isEqualTo(new BigDecimal("64.50"));
        assertThat(MoneyUtils.multiply(new BigDecimal("450.50"), new BigDecimal("3.5")))
                .isEqualTo(new BigDecimal("1576.75"));
    }

    @Test
    void generatesPrefixedReferenceCodes() {
        String code = ReferenceCodeGenerator.generate("BK");
        assertThat(code).matches("^BK-\\d{8}-[0-9A-HJ-NP-Z]{6}$");
    }
}

package com.agrirent;

import com.agrirent.common.enums.BookingStatus;
import com.agrirent.config.CorsConfig;
import com.agrirent.config.OpenApiConfig;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.security.SecurityScheme;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.config.YamlPropertiesFactoryBean;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.core.io.ClassPathResource;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;

import java.util.Properties;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest
@ActiveProfiles("test")
class AgriRentApplicationTests {

    @Autowired
    private CorsConfig corsConfig;

    @Autowired
    private CorsConfigurationSource corsConfigurationSource;

    @Autowired
    private OpenAPI agriRentOpenApi;

    @Test
    void contextLoadsUnderTestProfile() {
        assertThat(corsConfig).isNotNull();
        assertThat(corsConfigurationSource).isNotNull();
        assertThat(agriRentOpenApi).isNotNull();
    }

    @Test
    void corsAllowsConfiguredFrontendOriginWithoutWildcard() {
        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/api/bookings");
        CorsConfiguration config = corsConfigurationSource.getCorsConfiguration(request);

        assertThat(config).isNotNull();
        assertThat(config.getAllowedOrigins()).containsExactly("http://localhost:5173");
        assertThat(config.getAllowedOrigins()).doesNotContain("*");
        assertThat(config.getAllowCredentials()).isTrue();
        assertThat(config.getAllowedMethods()).contains("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS");
        assertThat(config.getExposedHeaders()).contains("Authorization");
    }

    @Test
    void openApiConfiguresJwtBearerScheme() {
        assertThat(agriRentOpenApi.getInfo().getTitle()).isEqualTo("AgriRent API");
        SecurityScheme scheme = agriRentOpenApi.getComponents()
                .getSecuritySchemes()
                .get(OpenApiConfig.BEARER_SCHEME_NAME);

        assertThat(scheme).isNotNull();
        assertThat(scheme.getType()).isEqualTo(SecurityScheme.Type.HTTP);
        assertThat(scheme.getScheme()).isEqualTo("bearer");
        assertThat(scheme.getBearerFormat()).isEqualTo("JWT");
    }

    @Test
    void bookingStatusIncludesAssignedAndVerified() {
        assertThat(BookingStatus.values())
                .contains(BookingStatus.ASSIGNED, BookingStatus.VERIFIED);
    }

    @Test
    void mainApplicationYmlEnablesFlywayAndValidateDdl() {
        YamlPropertiesFactoryBean yaml = new YamlPropertiesFactoryBean();
        yaml.setResources(new ClassPathResource("application.yml"));
        Properties props = yaml.getObject();

        assertThat(props).isNotNull();
        assertThat(props.getProperty("spring.flyway.enabled")).isEqualTo("true");
        assertThat(props.getProperty("spring.flyway.locations")).isEqualTo("classpath:db/migration");
        assertThat(props.getProperty("spring.flyway.validate-on-migrate")).isEqualTo("true");
        assertThat(props.getProperty("spring.flyway.baseline-on-migrate")).isEqualTo("false");
        assertThat(props.getProperty("spring.jpa.hibernate.ddl-auto")).isEqualTo("validate");
        assertThat(props.getProperty("spring.jpa.show-sql")).isEqualTo("false");
        assertThat(props.getProperty("server.error.include-stacktrace")).isEqualTo("never");
        assertThat(new ClassPathResource("db/migration").exists()).isTrue();
    }
}

package co.vsa.backend.products;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import co.vsa.backend.config.SupabaseDataClient;
import tools.jackson.databind.ObjectMapper;
import jakarta.validation.Validation;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.security.oauth2.jwt.Jwt;

@ExtendWith(MockitoExtension.class)
class ProductControllerTest {
    @Mock
    private SupabaseDataClient dataClient;
    @Mock
    private ProductImageService imageService;

    private ProductController controller;
    private Jwt jwt;

    @BeforeEach
    void setUp() {
        controller = new ProductController(dataClient, imageService);
        jwt = Jwt.withTokenValue("token-seguro")
                .header("alg", "RS256")
                .subject(UUID.randomUUID().toString())
                .issuedAt(Instant.now())
                .expiresAt(Instant.now().plusSeconds(300))
                .build();
    }

    @Test
    void deactivatePerformsLogicalDelete() throws Exception {
        UUID productId = UUID.randomUUID();
        when(dataClient.patch(eq("products"), eq(Map.of("id", "eq." + productId)),
                eq(Map.of("is_active", false)), eq(jwt)))
                .thenReturn(new ObjectMapper().readTree("[{\"is_active\":false}]"));

        var response = controller.deactivate(productId, jwt);

        assertEquals(HttpStatus.NO_CONTENT, response.getStatusCode());
        verify(dataClient).patch(eq("products"), eq(Map.of("id", "eq." + productId)),
                eq(Map.of("is_active", false)), eq(jwt));
    }

    @Test
    void allowsAnOptionalBlankBarcodeButRejectsMalformedCodes() {
        try (var factory = Validation.buildDefaultValidatorFactory()) {
            var validator = factory.getValidator();
            var base = new ProductRequest(
                    "", "Producto", null, UUID.randomUUID(), BigDecimal.ONE, "unidad", null, null, null);
            var malformed = new ProductRequest(
                    "123456789012", "Producto", null, UUID.randomUUID(), BigDecimal.ONE, "unidad", null, null, null);

            assertTrue(validator.validate(base).isEmpty());
            assertFalse(validator.validate(malformed).isEmpty());
        }
    }
}

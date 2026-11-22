package co.vsa.backend.reports;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import co.vsa.backend.config.SupabaseDataClient;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.oauth2.jwt.Jwt;

@ExtendWith(MockitoExtension.class)
class ReportControllerTest {
    @Mock
    private SupabaseDataClient dataClient;

    private ReportController controller;
    private Jwt jwt;

    @BeforeEach
    void setUp() {
        controller = new ReportController(dataClient);
        jwt = Jwt.withTokenValue("token-seguro")
                .header("alg", "RS256")
                .subject(UUID.randomUUID().toString())
                .issuedAt(Instant.now())
                .expiresAt(Instant.now().plusSeconds(300))
                .build();
    }

    @Test
    void salesDetailsAppliesDateAndDimensionFilters() throws Exception {
        UUID categoryId = UUID.randomUUID();
        UUID productId = UUID.randomUUID();
        JsonNode expected = new ObjectMapper().readTree("[]");
        when(dataClient.get(eq("sales_line_report"), anyMap(), eq(jwt))).thenReturn(expected);

        JsonNode result = controller.salesDetails(
                LocalDate.parse("2026-11-01"),
                LocalDate.parse("2026-11-30"),
                categoryId,
                productId,
                "cash",
                300,
                jwt);

        assertEquals(expected, result);
        @SuppressWarnings("unchecked")
        ArgumentCaptor<Map<String, String>> filters = ArgumentCaptor.forClass(Map.class);
        verify(dataClient).get(eq("sales_line_report"), filters.capture(), eq(jwt));
        assertTrue(filters.getValue().get("created_at").startsWith("gte.2026-11-01T00:00-05:00"));
        assertTrue(filters.getValue().get("and").contains("category_id.eq." + categoryId));
        assertTrue(filters.getValue().get("and").contains("product_id.eq." + productId));
        assertTrue(filters.getValue().get("and").contains("payment_method.eq.cash"));
        assertEquals("300", filters.getValue().get("limit"));
    }

    @Test
    void abcCalculationReturnsExistingMonthWithoutDuplicatingRows() throws Exception {
        JsonNode existing = new ObjectMapper().readTree("[{\"classification\":\"A\"}]");
        when(dataClient.get(eq("product_abc_classifications"), anyMap(), eq(jwt))).thenReturn(existing);

        AbcClassificationResponse response = controller.calculateAbcClassifications("2026-11", jwt);

        assertEquals(1, response.productosClasificados());
        assertTrue(response.yaCalculada());
        assertEquals(existing, response.clasificaciones());
        verify(dataClient, never()).rpc(eq("calculate_abc_classification"), any(), eq(jwt));
    }

    @Test
    void abcCalculationPassesMonthlyDateBoundsToDatabase() throws Exception {
        JsonNode noExisting = new ObjectMapper().readTree("[]");
        JsonNode resultCount = new ObjectMapper().readTree("2");
        JsonNode calculated = new ObjectMapper().readTree("[{\"classification\":\"A\"},{\"classification\":\"B\"}]");
        when(dataClient.get(eq("product_abc_classifications"), anyMap(), eq(jwt)))
                .thenReturn(noExisting, calculated);
        when(dataClient.rpc(eq("calculate_abc_classification"), anyMap(), eq(jwt))).thenReturn(resultCount);

        AbcClassificationResponse response = controller.calculateAbcClassifications("2026-11", jwt);

        assertEquals(2, response.productosClasificados());
        assertFalse(response.yaCalculada());
        assertEquals(calculated, response.clasificaciones());
        verify(dataClient).rpc(eq("calculate_abc_classification"),
                eq(Map.of("p_period_start", LocalDate.parse("2026-11-01"),
                        "p_period_end", LocalDate.parse("2026-11-30"))), eq(jwt));
    }
}

package co.vsa.backend.sales;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import co.vsa.backend.config.SupabaseDataClient;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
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
class SalesControllerTest {
    @Mock
    private SupabaseDataClient dataClient;

    private SalesController controller;
    private Jwt jwt;

    @BeforeEach
    void setUp() {
        controller = new SalesController(dataClient);
        jwt = Jwt.withTokenValue("token-seguro")
                .header("alg", "RS256")
                .subject(UUID.randomUUID().toString())
                .issuedAt(Instant.now())
                .expiresAt(Instant.now().plusSeconds(300))
                .build();
    }

    @Test
    void createSaleSendsClientIdempotencyKeyAndItemsToTransactionalRpc() throws Exception {
        UUID key = UUID.randomUUID();
        UUID productId = UUID.randomUUID();
        var request = new CreateSaleRequest(
                key, "cash", List.of(new SaleLineRequest(productId, new BigDecimal("2"))),
                "caja-01", Instant.now());
        JsonNode expected = new ObjectMapper().readTree("\"venta-creada\"");
        when(dataClient.rpc(eq("create_sale"), any(), eq(jwt))).thenReturn(expected);

        JsonNode result = controller.create(request, jwt);

        assertEquals(expected, result);
        @SuppressWarnings("unchecked")
        ArgumentCaptor<Map<String, Object>> arguments = ArgumentCaptor.forClass(Map.class);
        verify(dataClient).rpc(eq("create_sale"), arguments.capture(), eq(jwt));
        assertEquals(key, arguments.getValue().get("p_client_idempotency_key"));
        assertEquals("online", arguments.getValue().get("p_source"));
        assertEquals(List.of(Map.of("product_id", productId, "quantity", new BigDecimal("2"))),
                arguments.getValue().get("p_items"));
    }

    @Test
    void offlineSyncUsesIdempotentSyncRpc() throws Exception {
        UUID key = UUID.randomUUID();
        UUID productId = UUID.randomUUID();
        var request = new CreateSaleRequest(
                key, "cash", List.of(new SaleLineRequest(productId, BigDecimal.ONE)),
                "movil-01", Instant.now());
        JsonNode expected = new ObjectMapper().readTree("{\"status\":\"accepted\"}");
        when(dataClient.rpc(eq("sync_offline_sale"), any(), eq(jwt))).thenReturn(expected);

        JsonNode result = controller.syncOffline(request, jwt);

        assertEquals(expected, result);
        @SuppressWarnings("unchecked")
        ArgumentCaptor<Map<String, Object>> arguments = ArgumentCaptor.forClass(Map.class);
        verify(dataClient).rpc(eq("sync_offline_sale"), arguments.capture(), eq(jwt));
        assertEquals(key, arguments.getValue().get("p_client_idempotency_key"));
        assertEquals("movil-01", arguments.getValue().get("p_device_id"));
        assertEquals(Instant.parse(request.clientCreatedAt().toString()), arguments.getValue().get("p_client_created_at"));
    }
}

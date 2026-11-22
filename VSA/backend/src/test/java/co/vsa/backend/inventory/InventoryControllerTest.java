package co.vsa.backend.inventory;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import co.vsa.backend.config.SupabaseDataClient;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import java.time.Instant;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.oauth2.jwt.Jwt;

@ExtendWith(MockitoExtension.class)
class InventoryControllerTest {
    @Mock
    private SupabaseDataClient dataClient;

    private InventoryController controller;
    private Jwt jwt;

    @BeforeEach
    void setUp() {
        controller = new InventoryController(dataClient);
        jwt = Jwt.withTokenValue("token-seguro")
                .header("alg", "RS256")
                .subject(UUID.randomUUID().toString())
                .issuedAt(Instant.now())
                .expiresAt(Instant.now().plusSeconds(300))
                .build();
    }

    @Test
    void returnsDatabaseGeneratedReplenishmentSuggestions() throws Exception {
        JsonNode expected = new ObjectMapper().readTree("[{\"suggested_quantity\":5}]");
        when(dataClient.get(eq("replenishment_suggestions"), anyMap(), eq(jwt))).thenReturn(expected);

        JsonNode result = controller.replenishmentSuggestions(jwt);

        assertEquals(expected, result);
        verify(dataClient).get(eq("replenishment_suggestions"),
                eq(Map.of("order", "suggested_quantity.desc,product_name.asc")), eq(jwt));
    }
}

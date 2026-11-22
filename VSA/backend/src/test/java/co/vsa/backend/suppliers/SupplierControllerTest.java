package co.vsa.backend.suppliers;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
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
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.oauth2.jwt.Jwt;

@ExtendWith(MockitoExtension.class)
class SupplierControllerTest {
    @Mock
    private SupabaseDataClient dataClient;

    private SupplierController controller;
    private Jwt jwt;

    @BeforeEach
    void setUp() {
        controller = new SupplierController(dataClient);
        jwt = Jwt.withTokenValue("token-seguro")
                .header("alg", "RS256")
                .subject(UUID.randomUUID().toString())
                .issuedAt(Instant.now())
                .expiresAt(Instant.now().plusSeconds(300))
                .build();
    }

    @Test
    void addsProductToSupplierWithPreferredFlag() throws Exception {
        UUID supplierId = UUID.randomUUID();
        UUID productId = UUID.randomUUID();
        JsonNode expected = new ObjectMapper().readTree("[{\"is_preferred\":true}]");
        when(dataClient.post(eq("supplier_products"), anyMap(), eq(jwt))).thenReturn(expected);

        JsonNode result = controller.addProduct(supplierId,
                new SupplierProductRequest(productId, "SKU-01", true), jwt);

        assertEquals(expected, result);
        @SuppressWarnings("unchecked")
        ArgumentCaptor<Map<String, Object>> link = ArgumentCaptor.forClass(Map.class);
        verify(dataClient).post(eq("supplier_products"), link.capture(), eq(jwt));
        assertEquals(supplierId, link.getValue().get("supplier_id"));
        assertEquals(productId, link.getValue().get("product_id"));
        assertEquals("SKU-01", link.getValue().get("supplier_sku"));
        assertEquals(true, link.getValue().get("is_preferred"));
    }

    @Test
    void retainsRequestParameterNamesForSpringMvcBinding() throws NoSuchMethodException {
        var parameter = SupplierController.class
                .getMethod("list", boolean.class, Jwt.class)
                .getParameters()[0];

        assertTrue(parameter.isNamePresent());
        assertEquals("activos", parameter.getName());
    }
}

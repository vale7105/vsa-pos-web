package co.vsa.backend.products;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.eq;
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
class CategoryControllerTest {
    @Mock
    private SupabaseDataClient dataClient;

    private CategoryController controller;
    private Jwt jwt;

    @BeforeEach
    void setUp() {
        controller = new CategoryController(dataClient);
        jwt = Jwt.withTokenValue("token-seguro")
                .header("alg", "RS256")
                .subject(UUID.randomUUID().toString())
                .issuedAt(Instant.now())
                .expiresAt(Instant.now().plusSeconds(300))
                .build();
    }

    @Test
    void listsActiveCategoriesForAuthenticatedUser() throws Exception {
        JsonNode expected = new ObjectMapper().readTree("[{\"id\":\"category-id\",\"name\":\"Cuidado personal\"}]");
        when(dataClient.get(eq("categories"), eq(Map.of(
                "select", "id,name,description",
                "is_active", "eq.true",
                "order", "name.asc")), eq(jwt))).thenReturn(expected);

        JsonNode result = controller.list(jwt);

        assertEquals(expected, result);
    }
}

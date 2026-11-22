package co.vsa.backend.products;

import co.vsa.backend.config.SupabaseDataClient;
import tools.jackson.databind.JsonNode;
import java.util.Map;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/categorias")
public class CategoryController {
    private final SupabaseDataClient dataClient;

    public CategoryController(SupabaseDataClient dataClient) {
        this.dataClient = dataClient;
    }

    @GetMapping
    public JsonNode list(@AuthenticationPrincipal Jwt jwt) {
        return dataClient.get("categories", Map.of(
                "select", "id,name,description",
                "is_active", "eq.true",
                "order", "name.asc"), jwt);
    }
}

package co.vsa.backend.sales;

import co.vsa.backend.config.SupabaseDataClient;
import tools.jackson.databind.JsonNode;
import jakarta.validation.Valid;
import java.util.LinkedHashMap;
import java.util.ArrayList;
import java.util.Map;
import java.util.UUID;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/v1/ventas")
public class SalesController {
    private final SupabaseDataClient dataClient;

    public SalesController(SupabaseDataClient dataClient) {
        this.dataClient = dataClient;
    }

    @PostMapping
    @CacheEvict(cacheNames = "existencias", allEntries = true)
    public JsonNode create(
            @Valid @RequestBody CreateSaleRequest request,
            @AuthenticationPrincipal Jwt jwt) {
        return dataClient.rpc("create_sale", saleArguments(request, "online"), jwt);
    }

    @PostMapping("/sincronizar")
    @CacheEvict(cacheNames = "existencias", allEntries = true)
    public JsonNode syncOffline(
            @Valid @RequestBody CreateSaleRequest request,
            @AuthenticationPrincipal Jwt jwt) {
        if (request.deviceId() == null || request.deviceId().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Se requiere el identificador del dispositivo para sincronizar la venta.");
        }
        var arguments = saleArguments(request, "offline");
        arguments.remove("p_source");
        arguments.remove("p_device_id");
        var syncArguments = new LinkedHashMap<String, Object>();
        syncArguments.put("p_client_idempotency_key", request.idempotencyKey());
        syncArguments.put("p_payment_method", request.paymentMethod());
        syncArguments.put("p_items", arguments.get("p_items"));
        syncArguments.put("p_device_id", request.deviceId());
        syncArguments.put("p_client_created_at", request.clientCreatedAt());
        return dataClient.rpc("sync_offline_sale", syncArguments, jwt);
    }

    @GetMapping("/{id}/comprobante")
    public JsonNode receipt(@PathVariable("id") UUID id, @AuthenticationPrincipal Jwt jwt) {
        return dataClient.rpc("get_sale_receipt", Map.of("p_sale_id", id), jwt);
    }

    @PostMapping("/{id}/anulacion")
    @CacheEvict(cacheNames = "existencias", allEntries = true)
    public JsonNode voidSale(
            @PathVariable("id") UUID id,
            @Valid @RequestBody VoidSaleRequest request,
            @AuthenticationPrincipal Jwt jwt) {
        JsonNode result = dataClient.rpc("void_sale", Map.of(
                "p_sale_id", id,
                "p_reason", request.reason().trim()), jwt);
        return result == null ? tools.jackson.databind.node.NullNode.instance : result;
    }

    private Map<String, Object> saleArguments(CreateSaleRequest request, String source) {
        var items = new ArrayList<>(request.items().stream()
                .map(item -> Map.of("product_id", item.productId(), "quantity", item.quantity()))
                .toList());
        var arguments = new LinkedHashMap<String, Object>();
        arguments.put("p_client_idempotency_key", request.idempotencyKey());
        arguments.put("p_payment_method", request.paymentMethod());
        arguments.put("p_items", items);
        arguments.put("p_source", source);
        arguments.put("p_device_id", request.deviceId());
        arguments.put("p_client_created_at", request.clientCreatedAt());
        return arguments;
    }
}

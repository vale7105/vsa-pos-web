package co.vsa.backend.inventory;

import co.vsa.backend.config.SupabaseDataClient;
import tools.jackson.databind.JsonNode;
import jakarta.validation.Valid;
import java.util.Map;
import java.util.UUID;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/inventario")
public class InventoryController {
    private final SupabaseDataClient dataClient;

    public InventoryController(SupabaseDataClient dataClient) {
        this.dataClient = dataClient;
    }

    @GetMapping("/existencias")
    @Cacheable(cacheNames = "existencias", key = "#jwt.subject")
    public JsonNode stock(@AuthenticationPrincipal Jwt jwt) {
        return dataClient.get("stock_by_product", Map.of("order", "product_name.asc"), jwt);
    }

    @GetMapping("/lotes")
    public JsonNode lots(
            @RequestParam(name = "productoId", required = false) UUID productoId,
            @AuthenticationPrincipal Jwt jwt) {
        var parameters = new java.util.LinkedHashMap<String, String>();
        parameters.put("select", "id,product_id,supplier_id,lot_code,expiration_date,quantity_on_hand,status,received_at");
        parameters.put("order", "expiration_date.asc");
        if (productoId != null) {
            parameters.put("product_id", "eq." + productoId);
        }
        return dataClient.get("inventory_lots", parameters, jwt);
    }

    @GetMapping("/alertas-vencimiento")
    public JsonNode expiryAlerts(@AuthenticationPrincipal Jwt jwt) {
        return dataClient.get("expiry_alerts", Map.of("order", "expiration_date.asc"), jwt);
    }

    @GetMapping("/alertas-reabastecimiento")
    public JsonNode reorderAlerts(@AuthenticationPrincipal Jwt jwt) {
        return dataClient.get("reorder_alerts", Map.of("order", "product_name.asc"), jwt);
    }

    @GetMapping("/sugerencias-reabastecimiento")
    public JsonNode replenishmentSuggestions(@AuthenticationPrincipal Jwt jwt) {
        return dataClient.get("replenishment_suggestions", Map.of(
                "order", "suggested_quantity.desc,product_name.asc"), jwt);
    }

    @PostMapping("/recepciones")
    @CacheEvict(cacheNames = "existencias", allEntries = true)
    public JsonNode receiveGoods(
            @Valid @RequestBody GoodsReceiptRequest request,
            @AuthenticationPrincipal Jwt jwt) {
        var items = request.items().stream().map(item -> Map.of(
                "product_id", item.productId(),
                "lot_code", item.lotCode().trim(),
                "expiration_date", item.expirationDate(),
                "quantity", item.quantity(),
                "unit_cost", item.unitCost())).toList();
        return dataClient.rpc("receive_goods", Map.of(
                "p_supplier_id", request.supplierId(),
                "p_supplier_reference", request.supplierReference() == null ? "" : request.supplierReference().trim(),
                "p_notes", request.notes() == null ? "" : request.notes().trim(),
                "p_items", items), jwt);
    }

    @PostMapping("/ajustes")
    @CacheEvict(cacheNames = "existencias", allEntries = true)
    public JsonNode adjust(
            @Valid @RequestBody InventoryAdjustmentRequest request,
            @AuthenticationPrincipal Jwt jwt) {
        return dataClient.rpc("adjust_inventory", Map.of(
                "p_lot_id", request.lotId(),
                "p_quantity_delta", request.quantityDelta(),
                "p_reason_code", request.reasonCode(),
                "p_notes", request.notes().trim()), jwt);
    }
}

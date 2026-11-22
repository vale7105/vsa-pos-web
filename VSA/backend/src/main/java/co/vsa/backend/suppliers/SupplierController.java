package co.vsa.backend.suppliers;

import co.vsa.backend.config.SupabaseDataClient;
import tools.jackson.databind.JsonNode;
import jakarta.validation.Valid;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/v1/proveedores")
public class SupplierController {
    private final SupabaseDataClient dataClient;

    public SupplierController(SupabaseDataClient dataClient) {
        this.dataClient = dataClient;
    }

    @GetMapping
    public JsonNode list(
            @RequestParam(name = "activos", defaultValue = "true") boolean activos,
            @AuthenticationPrincipal Jwt jwt) {
        return dataClient.get("suppliers", Map.of(
                "select", "id,name,tax_id,contact_name,email,phone,address,lead_time_days,notes,is_active,created_at",
                "is_active", "eq." + activos,
                "order", "name.asc"), jwt);
    }

    @GetMapping("/{id}/productos")
    public JsonNode products(
            @PathVariable("id") UUID supplierId,
            @AuthenticationPrincipal Jwt jwt) {
        return dataClient.get("supplier_products", Map.of(
                "select", "supplier_id,product_id,supplier_sku,is_preferred,products(id,name,barcode,is_active)",
                "supplier_id", "eq." + supplierId,
                "order", "is_preferred.desc,product_id.asc"), jwt);
    }

    @PostMapping
    public JsonNode create(@Valid @RequestBody SupplierRequest request, @AuthenticationPrincipal Jwt jwt) {
        return dataClient.post("suppliers", toDatabase(request), jwt);
    }

    @PostMapping("/{id}/productos")
    public JsonNode addProduct(
            @PathVariable("id") UUID supplierId,
            @Valid @RequestBody SupplierProductRequest request,
            @AuthenticationPrincipal Jwt jwt) {
        var link = new LinkedHashMap<String, Object>();
        link.put("supplier_id", supplierId);
        link.put("product_id", request.productId());
        link.put("supplier_sku", request.supplierSku());
        link.put("is_preferred", request.preferred());
        return dataClient.post("supplier_products", link, jwt);
    }

    @PutMapping("/{id}")
    public JsonNode update(
            @PathVariable("id") UUID id,
            @Valid @RequestBody SupplierRequest request,
            @AuthenticationPrincipal Jwt jwt) {
        JsonNode updated = dataClient.patch("suppliers", Map.of("id", "eq." + id), toDatabase(request), jwt);
        if (updated == null || !updated.isArray() || updated.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Proveedor no encontrado o sin permisos.");
        }
        return updated;
    }

    @PutMapping("/{id}/productos/{productId}")
    public JsonNode updateProduct(
            @PathVariable("id") UUID supplierId,
            @PathVariable("productId") UUID productId,
            @Valid @RequestBody SupplierProductUpdateRequest request,
            @AuthenticationPrincipal Jwt jwt) {
        var link = new LinkedHashMap<String, Object>();
        link.put("supplier_sku", request.supplierSku());
        link.put("is_preferred", request.preferred());
        JsonNode updated = dataClient.patch("supplier_products", Map.of(
                "supplier_id", "eq." + supplierId,
                "product_id", "eq." + productId), link, jwt);
        if (updated == null || !updated.isArray() || updated.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND,
                    "La relación proveedor-producto no existe o no tienes permiso para modificarla.");
        }
        return updated;
    }

    private Map<String, Object> toDatabase(SupplierRequest request) {
        var supplier = new LinkedHashMap<String, Object>();
        supplier.put("name", request.name().trim());
        supplier.put("tax_id", request.taxId());
        supplier.put("contact_name", request.contactName());
        supplier.put("email", request.email());
        supplier.put("phone", request.phone());
        supplier.put("address", request.address());
        supplier.put("lead_time_days", request.leadTimeDays() == null ? 0 : request.leadTimeDays());
        supplier.put("notes", request.notes());
        return supplier;
    }
}

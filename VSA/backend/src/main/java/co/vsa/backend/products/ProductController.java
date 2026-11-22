package co.vsa.backend.products;

import co.vsa.backend.config.SupabaseDataClient;
import tools.jackson.databind.JsonNode;
import jakarta.validation.Valid;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/v1/productos")
public class ProductController {
    private static final String PRODUCT_COLUMNS =
            "id,barcode,name,description,image_path,category_id,sale_price,unit_of_measure,minimum_stock,reorder_point,is_active,created_at,updated_at";
    private final SupabaseDataClient dataClient;
    private final ProductImageService imageService;

    public ProductController(SupabaseDataClient dataClient, ProductImageService imageService) {
        this.dataClient = dataClient;
        this.imageService = imageService;
    }

    @GetMapping
    public JsonNode list(
            @RequestParam(name = "buscar", required = false) String buscar,
            @RequestParam(name = "limite", defaultValue = "100") int limite,
            @AuthenticationPrincipal Jwt jwt) {
        if (limite < 1 || limite > 200) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "El límite debe estar entre 1 y 200.");
        }
        var filters = new java.util.LinkedHashMap<String, String>();
        filters.put("select", PRODUCT_COLUMNS);
        filters.put("is_active", "eq.true");
        filters.put("order", "name.asc");
        filters.put("limit", Integer.toString(limite));
        if (buscar != null && !buscar.isBlank()) {
            String query = buscar.trim();
            if (query.matches("[0-9]{13}")) {
                filters.put("barcode", "eq." + query);
            } else {
                if (!query.matches("[\\p{L}\\p{N}\\s._-]{1,100}")) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                            "La búsqueda solo puede contener letras, números, espacios, punto, guion y guion bajo.");
                }
                filters.put("name", "ilike.*" + query + "*");
            }
        }
        return dataClient.get("products", filters, jwt);
    }

    @PostMapping
    public JsonNode create(@Valid @RequestBody ProductRequest request, @AuthenticationPrincipal Jwt jwt) {
        return dataClient.post("products", toDatabase(request), jwt);
    }

    @PutMapping("/{id}")
    public JsonNode update(
            @PathVariable("id") UUID id,
            @Valid @RequestBody ProductRequest request,
            @AuthenticationPrincipal Jwt jwt) {
        JsonNode updated = dataClient.patch("products", Map.of("id", "eq." + id), toDatabase(request), jwt);
        if (updated == null || !updated.isArray() || updated.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Producto no encontrado o sin permisos.");
        }
        return updated;
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deactivate(
            @PathVariable("id") UUID id,
            @AuthenticationPrincipal Jwt jwt) {
        JsonNode updated = dataClient.patch("products", Map.of("id", "eq." + id),
                Map.of("is_active", false), jwt);
        if (updated == null || !updated.isArray() || updated.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Producto no encontrado o sin permisos.");
        }
        return ResponseEntity.noContent().build();
    }

    @PostMapping(value = "/{id}/fotografia", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public JsonNode uploadImage(
            @PathVariable("id") UUID id,
            @RequestPart("fotografia") MultipartFile fotografia,
            @AuthenticationPrincipal Jwt jwt) {
        return imageService.upload(id, fotografia, jwt);
    }

    @PostMapping("/{id}/fotografia/url-firmada")
    public JsonNode signedImageUrl(@PathVariable("id") UUID id, @AuthenticationPrincipal Jwt jwt) {
        return imageService.createSignedUrl(id, jwt);
    }

    private Map<String, Object> toDatabase(ProductRequest request) {
        var product = new java.util.LinkedHashMap<String, Object>();
        product.put("barcode", request.barcode() == null || request.barcode().isBlank() ? null : request.barcode());
        product.put("name", request.name().trim());
        product.put("description", request.description());
        product.put("image_path", request.imagePath());
        product.put("category_id", request.categoryId());
        product.put("sale_price", request.salePrice());
        product.put("unit_of_measure", request.unitOfMeasure().trim());
        product.put("minimum_stock", request.minimumStock() == null ? 0 : request.minimumStock());
        product.put("reorder_point", request.reorderPoint() == null ? 0 : request.reorderPoint());
        return product;
    }
}

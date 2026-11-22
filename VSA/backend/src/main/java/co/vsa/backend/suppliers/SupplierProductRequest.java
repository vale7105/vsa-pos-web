package co.vsa.backend.suppliers;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.UUID;

public record SupplierProductRequest(
        @NotNull UUID productId,
        @Size(max = 100) String supplierSku,
        boolean preferred) {
}

package co.vsa.backend.suppliers;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record SupplierProductUpdateRequest(
        @Size(max = 100) String supplierSku,
        @NotNull Boolean preferred) {
}

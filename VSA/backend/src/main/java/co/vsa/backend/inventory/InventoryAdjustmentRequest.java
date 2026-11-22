package co.vsa.backend.inventory;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.util.UUID;

public record InventoryAdjustmentRequest(
        @NotNull UUID lotId,
        @NotNull BigDecimal quantityDelta,
        @NotBlank @Pattern(regexp = "expiry|damage|count_difference|other") String reasonCode,
        @NotBlank @Size(max = 1000) String notes) {
}

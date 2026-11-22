package co.vsa.backend.sales;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import io.swagger.v3.oas.annotations.media.ArraySchema;
import io.swagger.v3.oas.annotations.media.Schema;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record CreateSaleRequest(
        @NotNull UUID idempotencyKey,
        @NotBlank @Pattern(regexp = "cash|debit_card|credit_card|bank_transfer|other") String paymentMethod,
        @NotEmpty
        @Size(min = 1, max = 100)
        @ArraySchema(minItems = 1, maxItems = 100, schema = @Schema(implementation = SaleLineRequest.class))
        List<@Valid SaleLineRequest> items,
        @Pattern(regexp = ".{1,120}") String deviceId,
        Instant clientCreatedAt) {
}

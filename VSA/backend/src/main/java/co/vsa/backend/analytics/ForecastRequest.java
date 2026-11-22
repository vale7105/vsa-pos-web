package co.vsa.backend.analytics;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import io.swagger.v3.oas.annotations.media.Schema;
import java.util.UUID;

public record ForecastRequest(
        @NotNull UUID productId,
        @NotNull @Min(1) @Max(90)
        @Schema(minimum = "1", maximum = "90", requiredMode = Schema.RequiredMode.REQUIRED)
        Integer horizonDays) {
}

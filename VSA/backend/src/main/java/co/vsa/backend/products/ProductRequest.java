package co.vsa.backend.products;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.util.UUID;

public record ProductRequest(
        @Pattern(regexp = "(?:[0-9]{13}|\\s*)", message = "El código de barras debe tener 13 dígitos.")
        @Size(max = 200) String barcode,
        @NotBlank @Size(max = 200) String name,
        @Size(max = 2000) String description,
        @NotNull UUID categoryId,
        @NotNull @DecimalMin("0.00") BigDecimal salePrice,
        @NotBlank @Size(max = 40) String unitOfMeasure,
        @DecimalMin("0.000") BigDecimal minimumStock,
        @DecimalMin("0.000") BigDecimal reorderPoint,
        @Pattern(regexp = "products/[0-9a-fA-F-]{36}/[0-9a-fA-F-]{36}\\.(jpg|png|webp)",
                message = "La ruta de imagen no tiene un formato permitido.")
        @Size(max = 500) String imagePath) {
}

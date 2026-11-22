package co.vsa.backend.inventory;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;

public record GoodsReceiptRequest(
        @NotNull UUID supplierId,
        @Size(max = 150) String supplierReference,
        @Size(max = 1000) String notes,
        @NotEmpty @Size(max = 200) List<@Valid ReceiptItemRequest> items) {
}

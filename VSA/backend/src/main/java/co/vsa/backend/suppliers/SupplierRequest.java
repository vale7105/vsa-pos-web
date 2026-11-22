package co.vsa.backend.suppliers;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record SupplierRequest(
        @NotBlank @Size(max = 200) String name,
        @Size(max = 40) String taxId,
        @Size(max = 200) String contactName,
        @Email @Size(max = 254) String email,
        @Size(max = 40) String phone,
        @Size(max = 500) String address,
        @Min(0) Integer leadTimeDays,
        @Size(max = 2000) String notes) {
}

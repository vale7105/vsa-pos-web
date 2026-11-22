package co.vsa.backend.products;

import co.vsa.backend.config.SupabaseDataClient;
import tools.jackson.databind.JsonNode;
import java.util.Map;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

@Service
public class ProductImageService {
    private static final long MAX_BYTES = 5 * 1024 * 1024;
    private final SupabaseDataClient dataClient;
    private final String bucket;

    public ProductImageService(
            SupabaseDataClient dataClient,
            @Value("${vsa.supabase.storage-bucket}") String bucket) {
        this.dataClient = dataClient;
        this.bucket = bucket;
    }

    public JsonNode upload(UUID productId, MultipartFile image, Jwt jwt) {
        if (image == null || image.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Selecciona una fotografía.");
        }
        if (image.getSize() > MAX_BYTES) {
            throw new ResponseStatusException(HttpStatus.CONTENT_TOO_LARGE,
                    "La fotografía no puede superar los 5 MB.");
        }
        String declaredContentType = image.getContentType();
        MediaType contentType = MediaType.parseMediaType(
                declaredContentType == null ? "application/octet-stream" : declaredContentType);
        String extension = switch (contentType.toString()) {
            case "image/jpeg" -> "jpg";
            case "image/png" -> "png";
            case "image/webp" -> "webp";
            default -> throw new ResponseStatusException(HttpStatus.UNSUPPORTED_MEDIA_TYPE,
                    "Solo se permiten fotografías JPEG, PNG o WebP.");
        };
        String path = "products/" + productId + "/" + UUID.randomUUID() + "." + extension;
        boolean uploaded = false;
        try {
            byte[] content = image.getBytes();
            if (!matchesImageSignature(content, extension)) {
                throw new ResponseStatusException(HttpStatus.UNSUPPORTED_MEDIA_TYPE,
                        "El contenido del archivo no coincide con su formato declarado.");
            }
            dataClient.storagePost("object/" + bucket + "/" + path, content, contentType, jwt);
            uploaded = true;
            JsonNode updated = dataClient.patch(
                    "products",
                    Map.of("id", "eq." + productId),
                    Map.of("image_path", path),
                    jwt);
            if (updated == null || !updated.isArray() || updated.isEmpty()) {
                throw new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Producto no encontrado o no tienes permiso para modificarlo.");
            }
            return updated;
        } catch (java.io.IOException exception) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "No se pudo leer la fotografía.", exception);
        } catch (RuntimeException exception) {
            if (uploaded) {
                try {
                    dataClient.storageDelete("object/" + bucket + "/" + path, jwt);
                } catch (RuntimeException cleanupException) {
                    exception.addSuppressed(cleanupException);
                }
            }
            throw exception;
        }
    }

    public JsonNode createSignedUrl(UUID productId, Jwt jwt) {
        JsonNode products = dataClient.get("products", Map.of(
                "select", "image_path",
                "id", "eq." + productId,
                "limit", "1"), jwt);
        if (products == null || !products.isArray() || products.isEmpty()
                || products.get(0).path("image_path").isNull()
                || products.get(0).path("image_path").asString("").isBlank()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "El producto no tiene fotografía.");
        }
        String path = products.get(0).path("image_path").asString("");
        return dataClient.storageSignedUrl(
                "object/sign/" + bucket + "/" + path,
                Map.of("expiresIn", 3600),
                jwt);
    }

    private boolean matchesImageSignature(byte[] bytes, String extension) {
        return switch (extension) {
            case "jpg" -> bytes.length >= 3
                    && (bytes[0] & 0xff) == 0xff
                    && (bytes[1] & 0xff) == 0xd8
                    && (bytes[2] & 0xff) == 0xff;
            case "png" -> bytes.length >= 8
                    && (bytes[0] & 0xff) == 0x89
                    && bytes[1] == 0x50
                    && bytes[2] == 0x4e
                    && bytes[3] == 0x47
                    && bytes[4] == 0x0d
                    && bytes[5] == 0x0a
                    && bytes[6] == 0x1a
                    && bytes[7] == 0x0a;
            case "webp" -> bytes.length >= 12
                    && bytes[0] == 0x52 && bytes[1] == 0x49 && bytes[2] == 0x46 && bytes[3] == 0x46
                    && bytes[8] == 0x57 && bytes[9] == 0x45 && bytes[10] == 0x42 && bytes[11] == 0x50;
            default -> false;
        };
    }
}

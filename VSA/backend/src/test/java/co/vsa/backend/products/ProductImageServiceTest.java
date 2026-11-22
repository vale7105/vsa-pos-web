package co.vsa.backend.products;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.verifyNoInteractions;

import co.vsa.backend.config.SupabaseDataClient;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.server.ResponseStatusException;

@ExtendWith(MockitoExtension.class)
class ProductImageServiceTest {
    @Mock
    private SupabaseDataClient dataClient;

    private ProductImageService service;
    private Jwt jwt;

    @BeforeEach
    void setUp() {
        service = new ProductImageService(dataClient, "product-images");
        jwt = Jwt.withTokenValue("token-seguro").header("alg", "RS256").subject(UUID.randomUUID().toString()).build();
    }

    @Test
    void rejectsSpoofedImageContentBeforeUploading() {
        var image = new MockMultipartFile(
                "fotografia", "producto.png", "image/png", new byte[] {(byte) 0xff, (byte) 0xd8, (byte) 0xff});

        ResponseStatusException exception = assertThrows(ResponseStatusException.class,
                () -> service.upload(UUID.randomUUID(), image, jwt));

        assertEquals(HttpStatus.UNSUPPORTED_MEDIA_TYPE, exception.getStatusCode());
        verifyNoInteractions(dataClient);
    }

    @Test
    void rejectsOversizedImageBeforeUploading() {
        var image = new MockMultipartFile(
                "fotografia", "producto.jpg", "image/jpeg", new byte[5 * 1024 * 1024 + 1]);

        ResponseStatusException exception = assertThrows(ResponseStatusException.class,
                () -> service.upload(UUID.randomUUID(), image, jwt));

        assertEquals(HttpStatus.CONTENT_TOO_LARGE, exception.getStatusCode());
        verifyNoInteractions(dataClient);
    }
}

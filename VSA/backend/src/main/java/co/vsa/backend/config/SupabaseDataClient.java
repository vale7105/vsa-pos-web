package co.vsa.backend.config;

import tools.jackson.databind.JsonNode;
import java.util.Map;
import java.util.Objects;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.util.UriComponentsBuilder;

@Component
public class SupabaseDataClient {
    private final RestClient client;
    private final String publishableKey;

    public SupabaseDataClient(
            @Qualifier("supabaseRestClient") RestClient supabaseRestClient,
            @Value("${vsa.supabase.publishable-key}") String publishableKey) {
        this.client = supabaseRestClient;
        this.publishableKey = publishableKey;
    }

    public JsonNode get(String resource, Map<String, String> parameters, Jwt jwt) {
        var uriBuilder = UriComponentsBuilder.fromPath("/rest/v1/" + resource);
        parameters.forEach(uriBuilder::queryParam);
        var uri = uriBuilder.encode().build().toUri();
        return authorized(jwt, HttpMethod.GET).uri(uri).retrieve().body(JsonNode.class);
    }

    public JsonNode post(String resource, Object body, Jwt jwt) {
        return authorized(jwt, HttpMethod.POST)
                .uri("/rest/v1/" + resource)
                .header("Prefer", "return=representation")
                .body(Objects.requireNonNull(body, "body"))
                .retrieve()
                .body(JsonNode.class);
    }

    public JsonNode patch(String resource, Map<String, String> parameters, Object body, Jwt jwt) {
        var uriBuilder = UriComponentsBuilder.fromPath("/rest/v1/" + resource);
        parameters.forEach(uriBuilder::queryParam);
        var uri = uriBuilder.encode().build().toUri();
        return authorized(jwt, HttpMethod.PATCH)
                .uri(uri)
                .header("Prefer", "return=representation")
                .body(Objects.requireNonNull(body, "body"))
                .retrieve()
                .body(JsonNode.class);
    }

    public JsonNode rpc(String function, Object body, Jwt jwt) {
        return authorized(jwt, HttpMethod.POST)
                .uri("/rest/v1/rpc/" + function)
                .body(Objects.requireNonNull(body, "body"))
                .retrieve()
                .body(JsonNode.class);
    }

    public JsonNode storagePost(String path, byte[] body, MediaType contentType, Jwt jwt) {
        return authorized(jwt, HttpMethod.POST)
                .uri("/storage/v1/" + path)
                .contentType(Objects.requireNonNull(contentType, "contentType"))
                .body(Objects.requireNonNull(body, "body"))
                .retrieve()
                .body(JsonNode.class);
    }

    public JsonNode storagePostJson(String path, Object body, Jwt jwt) {
        return authorized(jwt, HttpMethod.POST)
                .uri("/storage/v1/" + path)
                .contentType(Objects.requireNonNull(MediaType.APPLICATION_JSON))
                .body(Objects.requireNonNull(body, "body"))
                .retrieve()
                .body(JsonNode.class);
    }

    public void storageDelete(String path, Jwt jwt) {
        authorized(jwt, HttpMethod.DELETE).uri("/storage/v1/" + path).retrieve().toBodilessEntity();
    }

    public JsonNode storageSignedUrl(String path, Object body, Jwt jwt) {
        return storagePostJson(path, body, jwt);
    }

    private RestClient.RequestBodyUriSpec authorized(Jwt jwt, HttpMethod method) {
        if (jwt == null || jwt.getTokenValue().isBlank()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Se requiere una sesión válida.");
        }
        if (publishableKey == null || publishableKey.isBlank()) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                    "Configura SUPABASE_PUBLISHABLE_KEY para habilitar el acceso a los datos.");
        }
        RestClient.RequestBodyUriSpec request = client.method(Objects.requireNonNull(method, "method"));
        request.headers(headers -> addAuthorization(headers, jwt));
        return request;
    }

    private void addAuthorization(HttpHeaders headers, Jwt jwt) {
        headers.setBearerAuth(Objects.requireNonNull(jwt.getTokenValue(), "tokenValue"));
        headers.set("apikey", publishableKey);
        headers.setAccept(Objects.requireNonNull(java.util.List.of(MediaType.APPLICATION_JSON)));
    }
}

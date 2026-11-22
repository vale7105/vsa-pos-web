package co.vsa.backend.analytics;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import co.vsa.backend.config.SupabaseDataClient;
import java.time.Instant;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;
import tools.jackson.databind.json.JsonMapper;

@ExtendWith(MockitoExtension.class)
class ForecastServiceTest {
    @Mock
    private SupabaseDataClient dataClient;

    @Test
    void forwardsSharedApiKeyToAnalyticsService() throws Exception {
        UUID productId = UUID.randomUUID();
        Jwt jwt = Jwt.withTokenValue("token-seguro")
                .header("alg", "RS256")
                .subject(UUID.randomUUID().toString())
                .issuedAt(Instant.now())
                .expiresAt(Instant.now().plusSeconds(300))
                .build();
        var objectMapper = JsonMapper.builder().build();
        when(dataClient.get(eq("sale_items"), anyMap(), eq(jwt))).thenReturn(objectMapper.readTree("[]"));

        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        RestClient analyticsClient = builder.baseUrl("http://analytics.test").build();
        String forecast = """
                {
                  "product_id": "%s",
                  "model_name": "prophet",
                  "generated_at": "2026-11-21T00:00:00Z",
                  "forecasts": [
                    {
                      "date": "2026-11-22",
                      "predicted_quantity": 1.0,
                      "lower_bound": 0.0,
                      "upper_bound": 2.0
                    }
                  ]
                }
                """.formatted(productId);
        server.expect(requestTo("http://analytics.test/v1/pronosticos"))
                .andExpect(method(HttpMethod.POST))
                .andExpect(header("X-Analytics-API-Key", "test-analytics-key"))
                .andRespond(withSuccess(forecast, MediaType.APPLICATION_JSON));

        ForecastService service = new ForecastService(dataClient, analyticsClient, "test-analytics-key");
        var response = service.forecast(new ForecastRequest(productId, 7), jwt);

        assertEquals("prophet", response.path("model_name").asString());
        server.verify();
    }
}

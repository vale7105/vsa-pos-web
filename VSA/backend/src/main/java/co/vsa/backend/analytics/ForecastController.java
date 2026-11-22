package co.vsa.backend.analytics;

import co.vsa.backend.config.SupabaseDataClient;
import com.fasterxml.jackson.annotation.JsonProperty;
import tools.jackson.databind.JsonNode;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.client.RestClient;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/v1/analitica")
public class ForecastController {
    private final ForecastService forecastService;

    public ForecastController(ForecastService forecastService) {
        this.forecastService = forecastService;
    }

    @PostMapping("/pronosticos")
    public JsonNode forecast(
            @jakarta.validation.Valid @RequestBody ForecastRequest request,
            @AuthenticationPrincipal Jwt jwt) {
        return forecastService.forecast(request, jwt);
    }
}

@Service
class ForecastService {
    private static final ZoneId BUSINESS_ZONE = ZoneId.of("America/Bogota");
    private final SupabaseDataClient dataClient;
    private final RestClient analyticsClient;
    private final String analyticsApiKey;

    public ForecastService(
            SupabaseDataClient dataClient,
            @Qualifier("analyticsRestClient") RestClient analyticsRestClient,
            @Value("${vsa.analitica.api-key}") String analyticsApiKey) {
        this.dataClient = dataClient;
        this.analyticsClient = analyticsRestClient;
        this.analyticsApiKey = analyticsApiKey;
    }

    public JsonNode forecast(ForecastRequest request, Jwt jwt) {
        LocalDate today = LocalDate.now(BUSINESS_ZONE);
        LocalDate from = today.minusDays(179);
        var filters = new LinkedHashMap<String, String>();
        filters.put("select", "quantity,sales!inner(created_at,status)");
        filters.put("product_id", "eq." + request.productId());
        filters.put("sales.status", "eq.completed");
        filters.put("sales.created_at", "gte." + from.atStartOfDay(BUSINESS_ZONE).toInstant());

        JsonNode rows = dataClient.get("sale_items", filters, jwt);
        var quantities = new java.util.TreeMap<LocalDate, BigDecimal>();
        for (JsonNode row : rows) {
            LocalDate saleDate = java.time.Instant.parse(row.path("sales").path("created_at").asString(""))
                    .atZone(BUSINESS_ZONE).toLocalDate();
            BigDecimal quantity = row.path("quantity").decimalValue();
            BigDecimal previousQuantity = quantities.get(saleDate);
            quantities.put(saleDate, previousQuantity == null ? quantity : previousQuantity.add(quantity));
        }

        List<ForecastHistoryEntry> history = new ArrayList<>();
        for (LocalDate day = from; !day.isAfter(today); day = day.plusDays(1)) {
            history.add(new ForecastHistoryEntry(day, quantities.getOrDefault(day, BigDecimal.ZERO)));
        }

        JsonNode prediction = analyticsClient.post()
                .uri("/v1/pronosticos")
                .header("X-Analytics-API-Key", analyticsApiKey)
                .body(new ForecastPayload(request.productId(), request.horizonDays(), history))
                .retrieve()
                .body(JsonNode.class);
        if (prediction == null || !prediction.path("forecasts").isArray()) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY,
                    "El servicio de analítica devolvió una respuesta inválida.");
        }

        var forecastRows = new ArrayList<Map<String, Object>>();
        for (JsonNode item : prediction.path("forecasts")) {
            forecastRows.add(Map.of(
                    "product_id", request.productId(),
                    "forecast_date", item.path("date").asString(""),
                    "model_name", prediction.path("model_name").asString(""),
                    "predicted_quantity", item.path("predicted_quantity").decimalValue(),
                    "lower_bound", item.path("lower_bound").decimalValue(),
                    "upper_bound", item.path("upper_bound").decimalValue()));
        }

        dataClient.rpc("save_demand_forecasts", Map.of("p_forecasts", forecastRows), jwt);
        return prediction;
    }

    private record ForecastPayload(
            @JsonProperty("product_id") UUID productId,
            @JsonProperty("horizon_days") int horizonDays,
            List<ForecastHistoryEntry> history) {
    }

    private record ForecastHistoryEntry(LocalDate date, BigDecimal quantity) {
    }
}

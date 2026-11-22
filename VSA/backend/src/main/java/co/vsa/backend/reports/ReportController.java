package co.vsa.backend.reports;

import co.vsa.backend.config.SupabaseDataClient;
import tools.jackson.databind.JsonNode;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/v1/reportes")
public class ReportController {
    private static final ZoneId BUSINESS_ZONE = ZoneId.of("America/Bogota");
    private static final Set<String> PAYMENT_METHODS =
            Set.of("cash", "debit_card", "credit_card", "bank_transfer", "other");

    private final SupabaseDataClient dataClient;

    public ReportController(SupabaseDataClient dataClient) {
        this.dataClient = dataClient;
    }

    @GetMapping("/ventas")
    public JsonNode sales(
            @RequestParam(name = "desde") @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate desde,
            @RequestParam(name = "hasta") @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate hasta,
            @RequestParam(name = "formaPago", required = false) String formaPago,
            @AuthenticationPrincipal Jwt jwt) {
        validateRange(desde, hasta);
        validatePaymentMethod(formaPago);
        var filters = new LinkedHashMap<String, String>();
        filters.put("select", "sale_date,payment_method,sale_count,total_amount");
        filters.put("sale_date", "gte." + desde);
        filters.put("and", "(sale_date.lte." + hasta
                + (formaPago == null || formaPago.isBlank() ? "" : ",payment_method.eq." + formaPago)
                + ")");
        filters.put("order", "sale_date.asc");
        return dataClient.get("sales_summary", filters, jwt);
    }

    @GetMapping("/ventas/detalle")
    public JsonNode salesDetails(
            @RequestParam(name = "desde") @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate desde,
            @RequestParam(name = "hasta") @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate hasta,
            @RequestParam(name = "categoriaId", required = false) UUID categoriaId,
            @RequestParam(name = "productoId", required = false) UUID productoId,
            @RequestParam(name = "formaPago", required = false) String formaPago,
            @RequestParam(name = "limite", defaultValue = "500") int limite,
            @AuthenticationPrincipal Jwt jwt) {
        validateRange(desde, hasta);
        validatePaymentMethod(formaPago);
        if (limite < 1 || limite > 1000) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "El límite debe estar entre 1 y 1000.");
        }

        var filters = new LinkedHashMap<String, String>();
        filters.put("select", "sale_id,created_at,payment_method,product_id,category_id,product_name,category_name,quantity,unit_price,line_total");
        filters.put("created_at", "gte." + atStartOfDay(desde));
        var conditions = new ArrayList<String>();
        conditions.add("created_at.lt." + atStartOfDay(hasta.plusDays(1)));
        if (categoriaId != null) {
            conditions.add("category_id.eq." + categoriaId);
        }
        if (productoId != null) {
            conditions.add("product_id.eq." + productoId);
        }
        if (formaPago != null && !formaPago.isBlank()) {
            conditions.add("payment_method.eq." + formaPago);
        }
        filters.put("and", "(" + String.join(",", conditions) + ")");
        filters.put("order", "created_at.desc,sale_id.desc");
        filters.put("limit", Integer.toString(limite));
        return dataClient.get("sales_line_report", filters, jwt);
    }

    @GetMapping("/clasificacion-abc")
    public JsonNode abcClassifications(
            @RequestParam(name = "mes") String mes,
            @AuthenticationPrincipal Jwt jwt) {
        YearMonth period = parseMonth(mes);
        return loadAbcClassifications(period, jwt);
    }

    @PostMapping("/clasificacion-abc")
    public AbcClassificationResponse calculateAbcClassifications(
            @RequestParam(name = "mes") String mes,
            @AuthenticationPrincipal Jwt jwt) {
        YearMonth period = parseMonth(mes);
        JsonNode existing = loadAbcClassifications(period, jwt);
        if (existing != null && existing.isArray() && !existing.isEmpty()) {
            return new AbcClassificationResponse(mes, existing.size(), true, existing);
        }

        JsonNode result = dataClient.rpc("calculate_abc_classification", Map.of(
                "p_period_start", period.atDay(1),
                "p_period_end", period.atEndOfMonth()), jwt);
        if (result == null || !result.isNumber() || result.asInt(-1) < 0) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY,
                    "La base de datos devolvió un resultado inválido al calcular la clasificación ABC.");
        }
        JsonNode classifications = loadAbcClassifications(period, jwt);
        return new AbcClassificationResponse(mes, result.asInt(), false, classifications);
    }

    @GetMapping("/movimientos-inventario")
    public JsonNode inventoryMovements(
            @RequestParam(name = "desde") @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate desde,
            @RequestParam(name = "hasta") @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate hasta,
            @RequestParam(name = "limite", defaultValue = "200") int limite,
            @AuthenticationPrincipal Jwt jwt) {
        validateRange(desde, hasta);
        if (limite < 1 || limite > 1000) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "El límite debe estar entre 1 y 1000.");
        }
        return dataClient.get("inventory_movements", Map.of(
                "select", "id,product_id,lot_id,movement_type,quantity_delta,reference_type,reference_id,reason,actor_id,created_at",
                "created_at", "gte." + atStartOfDay(desde),
                "and", "(created_at.lt." + atStartOfDay(hasta.plusDays(1)) + ")",
                "order", "created_at.desc",
                "limit", Integer.toString(limite)), jwt);
    }

    @GetMapping("/perdidas")
    public JsonNode inventoryLosses(
            @RequestParam(name = "desde") @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate desde,
            @RequestParam(name = "hasta") @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate hasta,
            @AuthenticationPrincipal Jwt jwt) {
        validateRange(desde, hasta);
        return dataClient.get("inventory_loss_report", Map.of(
                "select", "movement_id,created_at,product_id,product_name,lot_id,lot_code,movement_type,quantity_delta,reason,reason_code,unit_cost,total_cost",
                "created_at", "gte." + atStartOfDay(desde),
                "and", "(created_at.lt." + atStartOfDay(hasta.plusDays(1)) + ")",
                "order", "created_at.desc"), jwt);
    }

    private JsonNode loadAbcClassifications(YearMonth period, Jwt jwt) {
        return dataClient.get("product_abc_classifications", Map.of(
                "select", "product_id,period_start,period_end,classification,revenue,computed_at",
                "period_start", "eq." + period.atDay(1),
                "period_end", "eq." + period.atEndOfMonth(),
                "order", "classification.asc,revenue.desc,product_id.asc"), jwt);
    }

    private YearMonth parseMonth(String mes) {
        try {
            YearMonth period = YearMonth.parse(mes);
            if (period.isAfter(YearMonth.now(BUSINESS_ZONE))) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "No se puede calcular una clasificación ABC para un mes futuro.");
            }
            return period;
        } catch (java.time.DateTimeException exception) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "El mes debe tener el formato AAAA-MM.", exception);
        }
    }

    private String atStartOfDay(LocalDate date) {
        return date.atStartOfDay(BUSINESS_ZONE).toOffsetDateTime().toString();
    }

    private void validatePaymentMethod(String formaPago) {
        if (formaPago != null && !formaPago.isBlank() && !PAYMENT_METHODS.contains(formaPago)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "La forma de pago no es válida.");
        }
    }

    private void validateRange(LocalDate desde, LocalDate hasta) {
        if (desde == null || hasta == null || hasta.isBefore(desde)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "El rango de fechas es inválido: 'hasta' debe ser igual o posterior a 'desde'.");
        }
        if (desde.plusYears(2).isBefore(hasta)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "El rango de consulta no puede superar 2 años.");
        }
    }
}

package co.vsa.backend.reports;

import tools.jackson.databind.JsonNode;

public record AbcClassificationResponse(
        String mes,
        int productosClasificados,
        boolean yaCalculada,
        JsonNode clasificaciones) {
}

package co.vsa.backend.config;

import static org.junit.jupiter.api.Assertions.assertEquals;

import org.junit.jupiter.api.Test;

class HttpClientConfigTest {
    @Test
    void prefixesRenderPrivateHostPortWithHttp() {
        assertEquals("http://analytics.internal:10000",
                HttpClientConfig.analyticsBaseUrl("analytics.internal:10000"));
    }

    @Test
    void preservesExplicitHttpsAnalyticsUrl() {
        assertEquals("https://analytics.example",
                HttpClientConfig.analyticsBaseUrl("https://analytics.example"));
    }
}

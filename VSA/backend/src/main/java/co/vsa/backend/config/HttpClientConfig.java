package co.vsa.backend.config;

import java.time.Duration;
import java.net.http.HttpClient;
import java.util.Objects;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.web.client.RestClient;

@Configuration
public class HttpClientConfig {
    @Bean
    RestClient.Builder restClientBuilder() {
        return RestClient.builder();
    }

    @Bean
    RestClient supabaseRestClient(
            RestClient.Builder builder,
            @Value("${vsa.supabase.url}") String supabaseUrl) {
        return builder
                .requestFactory(Objects.requireNonNull(requestFactory(Duration.ofSeconds(3), Duration.ofSeconds(10))))
                .baseUrl(Objects.requireNonNull(supabaseUrl, "supabaseUrl"))
                .build();
    }

    @Bean
    RestClient analyticsRestClient(
            RestClient.Builder builder,
            @Value("${vsa.analitica.url}") String analyticsUrl) {
        return builder
                .requestFactory(Objects.requireNonNull(requestFactory(Duration.ofSeconds(2), Duration.ofSeconds(10))))
                .baseUrl(analyticsBaseUrl(analyticsUrl))
                .build();
    }

    static String analyticsBaseUrl(String analyticsUrl) {
        Objects.requireNonNull(analyticsUrl, "analyticsUrl");
        return analyticsUrl.startsWith("http://") || analyticsUrl.startsWith("https://")
                ? analyticsUrl
                : "http://" + analyticsUrl;
    }

    private JdkClientHttpRequestFactory requestFactory(Duration connectTimeout, Duration readTimeout) {
        var factory = new JdkClientHttpRequestFactory(Objects.requireNonNull(HttpClient.newBuilder()
                .connectTimeout(Objects.requireNonNull(connectTimeout, "connectTimeout"))
                .build()));
        factory.setReadTimeout(Objects.requireNonNull(readTimeout, "readTimeout"));
        return factory;
    }
}

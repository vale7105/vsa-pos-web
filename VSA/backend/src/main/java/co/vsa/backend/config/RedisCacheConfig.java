package co.vsa.backend.config;

import java.time.Duration;
import java.util.Objects;
import org.springframework.data.redis.cache.RedisCacheConfiguration;
import org.springframework.data.redis.cache.RedisCacheManager;
import org.springframework.data.redis.connection.RedisConnectionFactory;
import org.springframework.data.redis.serializer.JacksonJsonRedisSerializer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.redis.serializer.RedisSerializationContext;
import tools.jackson.databind.JsonNode;

@Configuration
public class RedisCacheConfig {
    @Bean
    RedisCacheManager redisCacheManager(RedisConnectionFactory connectionFactory) {
        var serializationPair = RedisSerializationContext.SerializationPair
                .fromSerializer(new JacksonJsonRedisSerializer<>(JsonNode.class));
        RedisCacheConfiguration cacheConfiguration = RedisCacheConfiguration
                .defaultCacheConfig()
                .entryTtl(Objects.requireNonNull(Duration.ofSeconds(30)))
                .serializeValuesWith(serializationPair)
                .disableCachingNullValues();
        return RedisCacheManager.builder(connectionFactory)
                .cacheDefaults(cacheConfiguration)
                .build();
    }
}

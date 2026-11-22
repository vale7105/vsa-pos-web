package co.vsa.backend.config;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.mock;

import org.junit.jupiter.api.Test;
import org.springframework.data.redis.cache.RedisCache;
import org.springframework.data.redis.cache.RedisCacheManager;
import org.springframework.data.redis.connection.RedisConnectionFactory;
import tools.jackson.databind.json.JsonMapper;

class RedisCacheConfigTest {
    @Test
    void cacheSerializerRoundTripsJsonNodes() {
        RedisCacheManager cacheManager = new RedisCacheConfig()
                .redisCacheManager(mock(RedisConnectionFactory.class));
        RedisCache cache = (RedisCache) cacheManager.getCache("existencias");
        var original = JsonMapper.builder().build().readTree("{\"product_name\":\"Medicamento\"}");
        var serializationPair = cache.getCacheConfiguration().getValueSerializationPair();

        var restored = serializationPair.read(serializationPair.write(original));

        assertEquals(original, restored);
    }
}

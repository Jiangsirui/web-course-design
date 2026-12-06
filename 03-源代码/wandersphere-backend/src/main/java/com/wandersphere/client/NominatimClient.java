package com.wandersphere.client;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

@Component
public class NominatimClient {
    private static final Logger log = LoggerFactory.getLogger(NominatimClient.class);

    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofMillis(2500))
            .build();
    private final ObjectMapper objectMapper;

    public NominatimClient(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
    }

    public record ReverseGeoResult(String placeName, String countryLabel) {}

    public ReverseGeoResult reverseGeocode(double lat, double lng) {
        try {
            String url = String.format(
                    Locale.ROOT,
                    "https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=%.4f&lon=%.4f&accept-language=zh-CN,en&zoom=10",
                    lat, lng
            );
            HttpRequest req = HttpRequest.newBuilder(URI.create(url))
                    .header("User-Agent", "WanderSphere/1.0 (CourseDesign)")
                    .timeout(Duration.ofMillis(3500))
                    .GET()
                    .build();
            HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() != 200) return null;
            JsonNode root = objectMapper.readTree(resp.body());
            if (root.has("error")) return null;

            JsonNode addr = root.path("address");
            String placeName = firstNonBlank(
                    addr.path("city").asText(""),
                    addr.path("town").asText(""),
                    addr.path("county").asText(""),
                    addr.path("village").asText(""),
                    addr.path("state").asText(""),
                    addr.path("region").asText(""),
                    root.path("name").asText("")
            );
            if (placeName.isBlank()) {
                String display = root.path("display_name").asText("");
                if (!display.isBlank()) {
                    placeName = display.split(",")[0].trim();
                }
            }
            if (placeName.isBlank()) return null;

            List<String> parts = new ArrayList<>();
            String country = addr.path("country").asText("");
            String state = addr.path("state").asText("");
            if (!country.isBlank()) parts.add(country);
            if (!state.isBlank() && !state.equals(country)) parts.add(state);
            String countryLabel = String.join(" · ", parts);
            return new ReverseGeoResult(placeName, countryLabel.isBlank() ? "地球探索区" : countryLabel);
        } catch (Exception ex) {
            log.debug("Nominatim reverse geocode timeout/fallback: {}", ex.getMessage());
            return null;
        }
    }

    private String firstNonBlank(String... values) {
        for (String v : values) {
            if (v != null && !v.isBlank()) return v.trim();
        }
        return "";
    }
}

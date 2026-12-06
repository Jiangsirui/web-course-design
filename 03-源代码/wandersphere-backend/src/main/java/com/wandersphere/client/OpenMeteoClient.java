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
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.CompletableFuture;

@Component
public class OpenMeteoClient {
    private static final Logger log = LoggerFactory.getLogger(OpenMeteoClient.class);

    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofMillis(2800))
            .build();
    private final ObjectMapper objectMapper;

    public OpenMeteoClient(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
    }

    public record WeatherSnapshot(Integer temp, String text, String icon, Integer windSpeed, Integer elevation, String localTime) {}

    public record BatchWeatherItem(
            int temp,
            String text,
            String icon,
            String weatherGroup,
            int windSpeed,
            int isDay,
            String localTime,
            int utcOffsetSeconds,
            boolean live
    ) {}

    public WeatherSnapshot fetchCurrentWeather(double lat, double lng) {
        try {
            String url = String.format(
                    Locale.ROOT,
                    "https://api.open-meteo.com/v1/forecast?latitude=%.4f&longitude=%.4f&current=temperature_2m,weather_code,wind_speed_10m&timezone=auto",
                    lat, lng
            );
            HttpRequest req = HttpRequest.newBuilder(URI.create(url))
                    .timeout(Duration.ofMillis(3500))
                    .GET()
                    .build();
            HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() != 200) return fallbackWeather(lat, lng);

            JsonNode root = objectMapper.readTree(resp.body());
            Integer elev = root.has("elevation") && root.get("elevation").isNumber()
                    ? (int) Math.round(root.get("elevation").asDouble()) : null;
            JsonNode cur = root.path("current");
            Integer temp = cur.has("temperature_2m") && cur.get("temperature_2m").isNumber()
                    ? (int) Math.round(cur.get("temperature_2m").asDouble()) : null;
            Integer wind = cur.has("wind_speed_10m") && cur.get("wind_speed_10m").isNumber()
                    ? (int) Math.round(cur.get("wind_speed_10m").asDouble()) : 9;
            int code = cur.path("weather_code").asInt(1);
            String[] mapped = mapWmoCode(code);
            String localTime = formatLocalTime(root.path("timezone").asText(""), lng);
            return new WeatherSnapshot(temp, mapped[0], mapped[1], wind, elev, localTime);
        } catch (Exception ex) {
            log.debug("Open-Meteo weather fallback: {}", ex.getMessage());
            return fallbackWeather(lat, lng);
        }
    }

    public WeatherSnapshot fallbackWeather(double lat, double lng) {
        int estTemp = (int) Math.round(Math.max(-10, 26 - Math.abs(lat) * 0.48));
        return new WeatherSnapshot(estTemp, "晴间微云", "partly", 9, null, approxSolarTime(lng));
    }

    private String formatLocalTime(String tz, double lng) {
        if (tz != null && !tz.isBlank()) {
            try {
                return ZonedDateTime.now(ZoneId.of(tz)).format(DateTimeFormatter.ofPattern("HH:mm"));
            } catch (Exception ignored) {
            }
        }
        return approxSolarTime(lng);
    }

    private String approxSolarTime(double lng) {
        ZonedDateTime utc = ZonedDateTime.now(ZoneId.of("UTC"));
        int totalMin = utc.getHour() * 60 + utc.getMinute() + (int) Math.round((lng / 15.0) * 60);
        int norm = ((totalMin % 1440) + 1440) % 1440;
        return String.format("%02d:%02d", norm / 60, norm % 60);
    }

    public BatchWeatherItem fetchRichCurrentWeather(double lat, double lng) {
        List<BatchWeatherItem> batch = fetchBatchCurrentWeather(List.of(new double[]{lat, lng}));
        if (!batch.isEmpty() && batch.get(0) != null) {
            return batch.get(0);
        }
        WeatherSnapshot fb = fallbackWeather(lat, lng);
        int approxOffset = (int) Math.round(lng / 15.0) * 3600;
        return new BatchWeatherItem(
                fb.temp() != null ? fb.temp() : 18,
                fb.text(),
                fb.icon(),
                mapWeatherGroup(1),
                fb.windSpeed() != null ? fb.windSpeed() : 9,
                1,
                fb.localTime(),
                approxOffset,
                false
        );
    }

    /**
     * 批量并发拉取 Open-Meteo 全球实时气象（每批最多 50 个坐标，显著降低 RTT），
     * 返回与输入坐标等长的列表；失败或超时的项返回 null，交由上层平滑回退至气候模型。
     */
    public List<BatchWeatherItem> fetchBatchCurrentWeather(List<double[]> coords) {
        if (coords == null || coords.isEmpty()) return List.of();
        final int chunkSize = 50;
        List<CompletableFuture<List<BatchWeatherItem>>> futures = new ArrayList<>();

        for (int start = 0; start < coords.size(); start += chunkSize) {
            int end = Math.min(coords.size(), start + chunkSize);
            List<double[]> sub = coords.subList(start, end);
            futures.add(CompletableFuture.supplyAsync(() -> fetchChunk(sub)));
        }

        List<BatchWeatherItem> merged = new ArrayList<>(coords.size());
        for (CompletableFuture<List<BatchWeatherItem>> f : futures) {
            try {
                merged.addAll(f.join());
            } catch (Exception ex) {
                log.debug("Open-Meteo batch chunk join failed: {}", ex.getMessage());
            }
        }
        while (merged.size() < coords.size()) {
            merged.add(null);
        }
        return merged;
    }

    private List<BatchWeatherItem> fetchChunk(List<double[]> chunk) {
        try {
            StringBuilder lats = new StringBuilder();
            StringBuilder lngs = new StringBuilder();
            for (int i = 0; i < chunk.size(); i++) {
                if (i > 0) {
                    lats.append(',');
                    lngs.append(',');
                }
                lats.append(String.format(Locale.ROOT, "%.4f", chunk.get(i)[0]));
                lngs.append(String.format(Locale.ROOT, "%.4f", chunk.get(i)[1]));
            }
            String url = "https://api.open-meteo.com/v1/forecast?latitude=" + lats
                    + "&longitude=" + lngs
                    + "&current=temperature_2m,weather_code,wind_speed_10m,is_day&timezone=auto";

            HttpRequest req = HttpRequest.newBuilder(URI.create(url))
                    .timeout(Duration.ofMillis(4500))
                    .GET()
                    .build();
            HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() != 200) {
                return Collections.nCopies(chunk.size(), null);
            }

            JsonNode root = objectMapper.readTree(resp.body());
            List<BatchWeatherItem> out = new ArrayList<>(chunk.size());
            if (root.isArray()) {
                for (int i = 0; i < chunk.size(); i++) {
                    if (i < root.size()) {
                        out.add(parseBatchNode(root.get(i), chunk.get(i)[1]));
                    } else {
                        out.add(null);
                    }
                }
            } else if (root.isObject() && chunk.size() == 1) {
                out.add(parseBatchNode(root, chunk.get(0)[1]));
            } else {
                return Collections.nCopies(chunk.size(), null);
            }
            return out;
        } catch (Exception ex) {
            log.debug("Open-Meteo batch chunk fallback: {}", ex.getMessage());
            return Collections.nCopies(chunk.size(), null);
        }
    }

    private BatchWeatherItem parseBatchNode(JsonNode node, double lng) {
        if (node == null || node.isMissingNode()) return null;
        JsonNode cur = node.path("current");
        if (!cur.has("temperature_2m") || !cur.get("temperature_2m").isNumber()) return null;
        int temp = (int) Math.round(cur.get("temperature_2m").asDouble());
        int wind = cur.has("wind_speed_10m") && cur.get("wind_speed_10m").isNumber()
                ? (int) Math.round(cur.get("wind_speed_10m").asDouble()) : 9;
        int code = cur.path("weather_code").asInt(1);
        int isDay = cur.path("is_day").asInt(1);
        int offsetSec = node.has("utc_offset_seconds") && node.get("utc_offset_seconds").isNumber()
                ? node.get("utc_offset_seconds").asInt()
                : (int) Math.round(lng / 15.0) * 3600;
        String[] mapped = mapWmoCode(code);
        String localTime = formatLocalTime(node.path("timezone").asText(""), lng);
        return new BatchWeatherItem(temp, mapped[0], mapped[1], mapWeatherGroup(code), wind, isDay, localTime, offsetSec, true);
    }

    public String mapWeatherGroup(int code) {
        if (code == 0) return "sun";
        if (code <= 2) return "partly";
        if (code == 3 || code == 45 || code == 48) return "cloud";
        if (code >= 71 && code <= 77) return "snow";
        if ((code >= 51 && code <= 67) || (code >= 80 && code <= 99)) return "rain";
        return "partly";
    }

    private String[] mapWmoCode(int code) {
        if (code == 0) return new String[]{"晴朗澄澈", "sun"};
        if (code <= 2) return new String[]{"晴间多云", "partly"};
        if (code == 3) return new String[]{"轻云薄阴", "cloud"};
        if (code == 45 || code == 48) return new String[]{"轻雾弥漫", "mist"};
        if (code >= 51 && code <= 67) return new String[]{"微风细雨", "rain"};
        if (code >= 71 && code <= 77) return new String[]{"静谧飘雪", "snow"};
        if (code >= 80 && code <= 82) return new String[]{"阵雨清风", "rain"};
        if (code >= 95) return new String[]{"海上雷雨", "rain"};
        return new String[]{"微风舒适", "partly"};
    }
}

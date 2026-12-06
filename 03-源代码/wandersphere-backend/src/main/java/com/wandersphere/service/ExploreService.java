package com.wandersphere.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.wandersphere.client.NominatimClient;
import com.wandersphere.client.OpenMeteoClient;
import com.wandersphere.common.CacheService;
import com.wandersphere.common.GeoUtil;
import com.wandersphere.mapper.WsPlaceNodeMapper;
import com.wandersphere.model.entity.WsPlaceNode;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ThreadLocalRandom;

@Service
public class ExploreService {

    private final WsPlaceNodeMapper placeMapper;
    private final CacheService cacheService;
    private final NominatimClient nominatimClient;
    private final OpenMeteoClient openMeteoClient;
    private final ObjectMapper objectMapper;

    public ExploreService(
            WsPlaceNodeMapper placeMapper,
            CacheService cacheService,
            NominatimClient nominatimClient,
            OpenMeteoClient openMeteoClient,
            ObjectMapper objectMapper
    ) {
        this.placeMapper = placeMapper;
        this.cacheService = cacheService;
        this.nominatimClient = nominatimClient;
        this.openMeteoClient = openMeteoClient;
        this.objectMapper = objectMapper;
    }

    public List<Map<String, Object>> listLandmarks(String keyword, String continent, String biome) {
        LambdaQueryWrapper<WsPlaceNode> qw = new LambdaQueryWrapper<WsPlaceNode>()
                .eq(WsPlaceNode::getIsFlagship, 1)
                .orderByAsc(WsPlaceNode::getId);
        if (continent != null && !continent.isBlank() && !"全部".equals(continent)) {
            qw.eq(WsPlaceNode::getContinent, continent.trim());
        }
        if (biome != null && !biome.isBlank() && !"all".equalsIgnoreCase(biome)) {
            qw.eq(WsPlaceNode::getBiome, biome.trim());
        }
        List<WsPlaceNode> nodes = placeMapper.selectList(qw);
        String kw = keyword == null ? "" : keyword.trim().toLowerCase(Locale.ROOT);
        List<Map<String, Object>> out = new ArrayList<>();
        for (WsPlaceNode n : nodes) {
            if (!kw.isEmpty()) {
                String hay = (n.getName() + " " + n.getEnName() + " " + n.getCountry() + " " + n.getContinent() + " " + (n.getTagsJson() == null ? "" : n.getTagsJson()))
                        .toLowerCase(Locale.ROOT);
                if (!hay.contains(kw)) continue;
            }
            out.add(toPlaceDto(n, null));
        }
        return out;
    }

    public Map<String, Object> randomLandmark(Long excludeId) {
        List<WsPlaceNode> all = placeMapper.selectList(
                new LambdaQueryWrapper<WsPlaceNode>().eq(WsPlaceNode::getIsFlagship, 1)
        );
        if (all.isEmpty()) return Collections.emptyMap();
        List<WsPlaceNode> pool = all.stream()
                .filter(n -> excludeId == null || !excludeId.equals(n.getId()))
                .toList();
        WsPlaceNode pick = pool.isEmpty()
                ? all.get(0)
                : pool.get(ThreadLocalRandom.current().nextInt(pool.size()));
        return resolveCoordinate(pick.getLat().doubleValue(), pick.getLng().doubleValue(), pick.getLandmarkCode());
    }

    public Map<String, Object> resolveCoordinate(double lat, double lng, String landmarkCode) {
        WsPlaceNode node = null;

        // 1. 优先匹配指定 landmarkCode 或 55km 内的预置精选地标
        if (landmarkCode != null && !landmarkCode.isBlank()) {
            node = placeMapper.selectOne(new LambdaQueryWrapper<WsPlaceNode>().eq(WsPlaceNode::getLandmarkCode, landmarkCode.trim()));
        }
        if (node == null) {
            node = findNearestFlagship(lat, lng, 55.0);
        }

        double targetLat = node != null ? node.getLat().doubleValue() : round4(lat);
        double targetLng = node != null ? node.getLng().doubleValue() : round4(lng);
        String gridKey = node != null ? node.getGridKey() : GeoUtil.gridKey(targetLat, targetLng);

        // 2. 查 Redis / 本地 24h 地理档案缓存 + MySQL
        if (node == null) {
            String cachedNodeJson = cacheService.get("ws:geo:node:" + gridKey);
            if (cachedNodeJson != null) {
                try {
                    node = objectMapper.readValue(cachedNodeJson, WsPlaceNode.class);
                } catch (Exception ignored) {
                }
            }
        }
        if (node == null) {
            node = placeMapper.selectOne(new LambdaQueryWrapper<WsPlaceNode>().eq(WsPlaceNode::getGridKey, gridKey));
        }

        // 3. 实时天气 20 分钟缓存 + 必要时并发调用 Nominatim 与 Open-Meteo
        OpenMeteoClient.WeatherSnapshot weather = loadCachedWeather(gridKey);
        boolean needWeather = weather == null;
        boolean needGeo = node == null;

        if (needGeo || needWeather) {
            CompletableFuture<OpenMeteoClient.WeatherSnapshot> meteoFuture = needWeather
                    ? CompletableFuture.supplyAsync(() -> openMeteoClient.fetchCurrentWeather(targetLat, targetLng))
                    : CompletableFuture.completedFuture(weather);
            CompletableFuture<NominatimClient.ReverseGeoResult> nomFuture = needGeo
                    ? CompletableFuture.supplyAsync(() -> nominatimClient.reverseGeocode(targetLat, targetLng))
                    : CompletableFuture.completedFuture(null);

            weather = meteoFuture.join();
            NominatimClient.ReverseGeoResult geoRes = nomFuture.join();

            if (weather != null) {
                cacheWeather(gridKey, weather);
            }

            if (needGeo) {
                node = createAndPersistDynamicNode(gridKey, targetLat, targetLng, geoRes, weather);
            }
        }

        if (node != null) {
            cachePlaceNode(gridKey, node);
        }

        return toPlaceDto(node, weather);
    }

    public WsPlaceNode findByIdOrCode(Long placeId, String landmarkCode) {
        if (placeId != null) {
            WsPlaceNode n = placeMapper.selectById(placeId);
            if (n != null) return n;
        }
        if (landmarkCode != null && !landmarkCode.isBlank()) {
            return placeMapper.selectOne(new LambdaQueryWrapper<WsPlaceNode>().eq(WsPlaceNode::getLandmarkCode, landmarkCode.trim()));
        }
        return null;
    }

    /**
     * 长按穿地心 · 对跖点虫洞：同时解析出发点与精确对跖点 (-lat, lng ± 180°)，
     * 返回双端气象、昼夜、季节与穿心直距（12,742 km）对比档案。
     */
    public Map<String, Object> resolveAntipode(double lat, double lng, String originCode) {
        double antiLat = round4(-lat);
        double antiLng = round4(lng >= 0 ? lng - 180.0 : lng + 180.0);

        CompletableFuture<Map<String, Object>> originFuture =
                CompletableFuture.supplyAsync(() -> resolveCoordinate(lat, lng, originCode));
        CompletableFuture<Map<String, Object>> antiFuture =
                CompletableFuture.supplyAsync(() -> resolveCoordinate(antiLat, antiLng, null));

        Map<String, Object> origin = originFuture.join();
        Map<String, Object> antipode = antiFuture.join();

        int month = java.time.LocalDate.now().getMonthValue();
        double utcHour = currentUtcHour();
        double originElev = solarElevationDeg(lat, lng, utcHour);
        double antiElev = solarElevationDeg(antiLat, antiLng, utcHour);

        int originTemp = extractTemp(origin);
        int antiTemp = extractTemp(antipode);

        Map<String, Object> contrast = new LinkedHashMap<>();
        contrast.put("throughEarthKm", 12742);
        contrast.put("surfaceArcKm", 20015);
        contrast.put("tempDelta", antiTemp - originTemp);
        contrast.put("originSeason", seasonLabel(lat, month));
        contrast.put("antipodeSeason", seasonLabel(antiLat, month));
        contrast.put("originSolarPhase", classifySolarPhase(originElev, isSunSetting(lat, lng, utcHour)));
        contrast.put("antipodeSolarPhase", classifySolarPhase(antiElev, isSunSetting(antiLat, antiLng, utcHour)));
        contrast.put("originSolarTime", formatLocalSolarTime(lng, utcHour));
        contrast.put("antipodeSolarTime", formatLocalSolarTime(antiLng, utcHour));
        contrast.put("isAntipodeOcean", "OCEAN".equals(antipode.get("geoType")) || "ocean".equals(antipode.get("biome")));

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("origin", origin);
        res.put("antipode", antipode);
        res.put("contrast", contrast);
        return res;
    }

    /**
     * 心境瞬移 · 实时太阳高度角 + 气候 + 地貌语义匹配：
     * 支持自然语言情绪、气候条件（下雪 / 22℃微风 / 此刻日落 / 失眠阳光）与地名混合检索。
     */
    public Map<String, Object> matchMoodTeleport(String rawQuery, Double utcHourParam) {
        String q = rawQuery == null ? "" : rawQuery.trim();
        String ql = q.toLowerCase(Locale.ROOT);
        double utcHour = utcHourParam != null ? normalizeHour(utcHourParam) : currentUtcHour();
        int month = java.time.LocalDate.now().getMonthValue();

        List<WsPlaceNode> all = placeMapper.selectList(
                new LambdaQueryWrapper<WsPlaceNode>().eq(WsPlaceNode::getIsFlagship, 1)
        );

        String mode = detectMoodMode(ql);
        record Scored(WsPlaceNode node, double score, double elev, boolean setting, int estTemp, String phase, String reason) {}
        List<Scored> scored = new ArrayList<>();

        for (WsPlaceNode n : all) {
            double lat = n.getLat().doubleValue();
            double lng = n.getLng().doubleValue();
            double elev = solarElevationDeg(lat, lng, utcHour);
            boolean setting = isSunSetting(lat, lng, utcHour);
            String phase = classifySolarPhase(elev, setting);
            int estTemp = estimateMonthTemp(n, month, elev);
            String biome = n.getBiome() == null ? "forest" : n.getBiome();

            double s = 0.0;
            String reason = n.getTagline();

            switch (mode) {
                case "SUNSET" -> {
                    if ("GOLDEN_SUNSET".equals(phase)) {
                        s = 120.0 - Math.abs(elev - 4.0) * 6.0;
                        reason = String.format(Locale.ROOT, "此刻太阳正悬于地平线上 %.1f°，整座城正沉入蜂蜜色日落暮光", Math.max(0.2, elev));
                    } else if (setting && elev >= -8.0 && elev <= 20.0) {
                        s = 70.0 - Math.abs(elev - 5.0) * 2.5;
                        reason = "余晖将近，正步入今天最温柔的黄金时刻";
                    } else {
                        s = 10.0 - Math.abs(elev - 4.0) * 0.2;
                    }
                    if ("coast".equals(biome) || "island".equals(biome) || "mountain".equals(biome)) s += 10.0;
                }
                case "DAWN" -> {
                    if ("GOLDEN_DAWN".equals(phase)) {
                        s = 120.0 - Math.abs(elev - 4.0) * 6.0;
                        reason = String.format(Locale.ROOT, "第一束晨光正以 %.1f° 倾角拂过天际，万物刚从微凉中醒来", Math.max(0.2, elev));
                    } else if (!setting && elev >= -8.0 && elev <= 20.0) {
                        s = 70.0 - Math.abs(elev - 5.0) * 2.5;
                        reason = "破晓将至，东方海平线正泛起银蓝晨曦";
                    } else {
                        s = 10.0 - Math.abs(elev - 4.0) * 0.2;
                    }
                }
                case "SNOW" -> {
                    if ("polar".equals(biome) || "glacier".equals(biome)) s += 75.0;
                    if ("mountain".equals(biome)) s += 35.0;
                    s += Math.max(0.0, 28.0 - estTemp * 2.2);
                    reason = String.format(Locale.ROOT, "约 %d°C 的清冽高纬空气，冰原与初雪正替你隔绝城市喧嚣", estTemp);
                }
                case "BREEZE_22" -> {
                    double diff = Math.abs(estTemp - 21.5);
                    s = 110.0 - diff * 7.5;
                    if ("DAY".equals(phase) || "GOLDEN_SUNSET".equals(phase)) s += 15.0;
                    if ("coast".equals(biome) || "town".equals(biome) || "valley".equals(biome)) s += 10.0;
                    reason = String.format(Locale.ROOT, "此刻大约 %d°C，不冷不热的微风刚好适合推开窗慢慢散步", estTemp);
                }
                case "INSOMNIA_WARM" -> {
                    if ("DAY".equals(phase)) s += 70.0;
                    else if ("GOLDEN_DAWN".equals(phase) || "GOLDEN_SUNSET".equals(phase)) s += 45.0;
                    s += Math.max(0.0, 35.0 - Math.abs(estTemp - 24.0) * 2.8);
                    if ("coast".equals(biome) || "island".equals(biome)) s += 18.0;
                    reason = String.format(Locale.ROOT, "地球另一端此时正是白昼，%d°C 的暖阳正安静晒在屋檐与海面上", estTemp);
                }
                case "NIGHT_STARS" -> {
                    if ("NIGHT".equals(phase)) s += 85.0;
                    else if ("TWILIGHT".equals(phase)) s += 55.0;
                    if ("desert".equals(biome) || "polar".equals(biome) || "mountain".equals(biome)) s += 25.0;
                    reason = "当地正值静谧深夜，远离光害的穹顶下繁星清晰可见";
                }
                case "OCEAN" -> {
                    if ("coast".equals(biome) || "island".equals(biome) || "ocean".equals(biome)) s += 90.0;
                    if ("GOLDEN_SUNSET".equals(phase) || "DAY".equals(phase)) s += 14.0;
                    reason = String.format(Locale.ROOT, "海风与潮汐正以约 %d°C 的体感温度拍打着这片蔚蓝海岸", estTemp);
                }
                case "QUIET_RAIN" -> {
                    if ("forest".equals(biome) || "town".equals(biome) || "valley".equals(biome) || "water".equals(biome)) s += 82.0;
                    reason = "古木、溪流与低垂云层构成的慢节奏角落，适合静静听一会儿雨声";
                }
                case "REMOTE" -> {
                    if ("polar".equals(biome) || "desert".equals(biome) || "glacier".equals(biome) || "canyon".equals(biome)) s += 88.0;
                    if ("SSR".equals(n.getRarity())) s += 14.0;
                    reason = "远离航线与人潮的世界边缘，只剩下风声与地质纪年的回响";
                }
                default -> {
                    String hay = (n.getName() + " " + n.getEnName() + " " + n.getCountry() + " " + n.getContinent()
                            + " " + n.getTagline() + " " + (n.getTagsJson() == null ? "" : n.getTagsJson()))
                            .toLowerCase(Locale.ROOT);
                    if (!ql.isEmpty()) {
                        if (n.getName().toLowerCase(Locale.ROOT).contains(ql)) s += 140.0;
                        else if (hay.contains(ql)) s += 95.0;
                        else {
                            // 按单字/分词软匹配
                            int hits = 0;
                            for (int i = 0; i < ql.length(); i++) {
                                char c = ql.charAt(i);
                                if (!Character.isWhitespace(c) && hay.indexOf(c) >= 0) hits++;
                            }
                            s += hits * 12.0;
                        }
                    } else {
                        // 空查询优先呈现此刻处于黄金暮光或奇观的精选地点
                        s += "GOLDEN_SUNSET".equals(phase) ? 85.0 : "GOLDEN_DAWN".equals(phase) ? 75.0 : 40.0;
                        if ("SSR".equals(n.getRarity())) s += 15.0;
                    }
                    reason = "GOLDEN_SUNSET".equals(phase)
                            ? "此刻刚好撞见当地黄金日落 · " + n.getTagline()
                            : n.getTagline();
                }
            }

            if (s > 0.0) {
                // 加入极微小确定性扰动防止同分顺序呆板
                double tieBreaker = (n.getId() % 7) * 0.15;
                scored.add(new Scored(n, s + tieBreaker, elev, setting, estTemp, phase, reason));
            }
        }

        scored.sort((a, b) -> Double.compare(b.score(), a.score()));
        List<Map<String, Object>> results = new ArrayList<>();
        for (int i = 0; i < Math.min(6, scored.size()); i++) {
            Scored item = scored.get(i);
            Map<String, Object> dto = toPlaceDto(item.node(), null);
            dto.put("solarPhase", item.phase());
            dto.put("solarElevation", Math.round(item.elev() * 10.0) / 10.0);
            dto.put("localSolarTime", formatLocalSolarTime(item.node().getLng().doubleValue(), utcHour));
            dto.put("estTemp", item.estTemp());
            dto.put("matchReason", item.reason());
            results.add(dto);
        }

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("query", q);
        out.put("mode", mode);
        out.put("utcHour", Math.round(utcHour * 100.0) / 100.0);
        out.put("items", results);
        return out;
    }

    /**
     * 此刻逃离雷达：批量拉取全球精选地标的实时气象（15 分钟缓存），并相对出发城市计算
     * 温差、飞行时长、时差、实时太阳阶段、地貌分类与当季舒适度，支撑前端 60fps 零延迟筛选与对比。
     */
    public Map<String, Object> buildEscapeRadarSnapshot(
            double originLat,
            double originLng,
            String originName,
            Double requestedUtcHour
    ) {
        double utcHour = requestedUtcHour != null ? normalizeHour(requestedUtcHour) : currentUtcHour();
        int month = java.time.LocalDate.now(java.time.ZoneOffset.UTC).getMonthValue();

        List<WsPlaceNode> all = placeMapper.selectList(
                new LambdaQueryWrapper<WsPlaceNode>()
                        .eq(WsPlaceNode::getIsFlagship, 1)
                        .orderByAsc(WsPlaceNode::getId)
        );

        // 1. 并发获取出发地实时天气 + 全球地标 15 分钟批量实时天气缓存
        String originGridKey = GeoUtil.gridKey(originLat, originLng);
        CompletableFuture<OpenMeteoClient.BatchWeatherItem> originFuture = CompletableFuture.supplyAsync(() -> {
            String cached = cacheService.get("ws:escape:origin:" + originGridKey);
            if (cached != null) {
                try {
                    return objectMapper.readValue(cached, OpenMeteoClient.BatchWeatherItem.class);
                } catch (Exception ignored) {
                }
            }
            OpenMeteoClient.BatchWeatherItem fetched = openMeteoClient.fetchRichCurrentWeather(originLat, originLng);
            cacheService.set("ws:escape:origin:" + originGridKey, writeJson(fetched), Duration.ofMinutes(15));
            return fetched;
        });

        CompletableFuture<Map<String, OpenMeteoClient.BatchWeatherItem>> batchFuture = CompletableFuture.supplyAsync(() -> {
            String cached = cacheService.get("ws:escape:batch:v1");
            if (cached != null) {
                try {
                    Map<String, OpenMeteoClient.BatchWeatherItem> parsed = objectMapper.readValue(
                            cached, new TypeReference<>() {}
                    );
                    if (parsed != null && !parsed.isEmpty()) return parsed;
                } catch (Exception ignored) {
                }
            }
            List<double[]> coords = new ArrayList<>(all.size());
            for (WsPlaceNode n : all) {
                coords.add(new double[]{n.getLat().doubleValue(), n.getLng().doubleValue()});
            }
            List<OpenMeteoClient.BatchWeatherItem> fetchedList = openMeteoClient.fetchBatchCurrentWeather(coords);
            Map<String, OpenMeteoClient.BatchWeatherItem> byCode = new LinkedHashMap<>();
            int liveHits = 0;
            for (int i = 0; i < all.size(); i++) {
                String key = all.get(i).getLandmarkCode() != null ? all.get(i).getLandmarkCode() : String.valueOf(all.get(i).getId());
                OpenMeteoClient.BatchWeatherItem item = i < fetchedList.size() ? fetchedList.get(i) : null;
                if (item != null) {
                    byCode.put(key, item);
                    if (item.live()) liveHits++;
                }
            }
            if (liveHits > 0) {
                cacheService.set("ws:escape:batch:v1", writeJson(byCode), Duration.ofMinutes(15));
            }
            return byCode;
        });

        OpenMeteoClient.BatchWeatherItem originWeather = originFuture.join();
        Map<String, OpenMeteoClient.BatchWeatherItem> batchWeather = batchFuture.join();

        int originTemp = originWeather != null ? originWeather.temp() : (int) Math.round(24 - Math.abs(originLat) * 0.42);
        int originOffsetSec = originWeather != null ? originWeather.utcOffsetSeconds() : (int) Math.round(originLng / 15.0) * 3600;

        List<Map<String, Object>> items = new ArrayList<>(all.size());
        int liveCount = 0;

        for (WsPlaceNode n : all) {
            double lat = n.getLat().doubleValue();
            double lng = n.getLng().doubleValue();
            String codeKey = n.getLandmarkCode() != null ? n.getLandmarkCode() : String.valueOf(n.getId());
            OpenMeteoClient.BatchWeatherItem bw = batchWeather.get(codeKey);

            double elev = solarElevationDeg(lat, lng, utcHour);
            boolean setting = isSunSetting(lat, lng, utcHour);
            String phase = classifySolarPhase(elev, setting);

            int temp;
            String weatherText;
            String weatherIcon;
            String weatherGroup;
            int windSpeed;
            int isDay;
            String localTime;
            int offsetSec;
            boolean isLive;

            if (bw != null) {
                temp = bw.temp();
                weatherText = bw.text();
                weatherIcon = bw.icon();
                weatherGroup = bw.weatherGroup();
                windSpeed = bw.windSpeed();
                isDay = bw.isDay();
                localTime = bw.localTime();
                offsetSec = bw.utcOffsetSeconds();
                isLive = bw.live();
                if (isLive) liveCount++;
            } else {
                temp = estimateMonthTemp(n, month, elev);
                String[] estW = estimateFallbackWeatherByClimate(n, month, temp);
                weatherText = estW[0];
                weatherIcon = estW[1];
                weatherGroup = estW[2];
                windSpeed = 10;
                isDay = elev > -2.0 ? 1 : 0;
                localTime = formatLocalSolarTime(lng, utcHour);
                offsetSec = (int) Math.round(lng / 15.0) * 3600;
                isLive = false;
            }

            double distKm = GeoUtil.haversineKm(originLat, originLng, lat, lng);
            double flightHours = distKm < 120.0
                    ? Math.round((distKm / 120.0 + 0.3) * 10.0) / 10.0
                    : distKm < 420.0
                        ? Math.round((distKm / 300.0 + 0.5) * 10.0) / 10.0
                        : Math.round((distKm / 820.0 + 0.75) * 10.0) / 10.0;
            double timeDiffHours = Math.round(((offsetSec - originOffsetSec) / 3600.0) * 2.0) / 2.0;

            String landscapeGroup = classifyLandscapeGroup(n);
            int seasonScore = evaluateSeasonComfortScore(n.getBestMonths(), month);
            String seasonComfort = seasonScore >= 95 ? "当季极佳" : seasonScore >= 70 ? "舒适宜游" : "淡季清幽";

            Map<String, Object> dto = toPlaceDto(n, null);
            dto.put("liveTemp", temp);
            dto.put("tempDelta", temp - originTemp);
            dto.put("weatherText", weatherText);
            dto.put("weatherIcon", weatherIcon);
            dto.put("weatherGroup", weatherGroup);
            dto.put("windSpeed", windSpeed);
            dto.put("isDay", isDay == 1);
            dto.put("localTime", localTime);
            dto.put("utcOffsetSeconds", offsetSec);
            dto.put("timeDiffHours", timeDiffHours);
            dto.put("solarPhase", phase);
            dto.put("solarElevation", Math.round(elev * 10.0) / 10.0);
            dto.put("distanceKm", (int) Math.round(distKm));
            dto.put("flightHours", flightHours);
            dto.put("landscapeGroup", landscapeGroup);
            dto.put("seasonScore", seasonScore);
            dto.put("seasonComfort", seasonComfort);
            dto.put("isLiveWeather", isLive);
            items.add(dto);
        }

        Map<String, Object> originDto = new LinkedHashMap<>();
        originDto.put("name", (originName == null || originName.isBlank()) ? "上海" : originName.trim());
        originDto.put("lat", round4(originLat));
        originDto.put("lng", round4(originLng));
        originDto.put("temp", originTemp);
        originDto.put("weatherText", originWeather != null ? originWeather.text() : "晴间微云");
        originDto.put("weatherIcon", originWeather != null ? originWeather.icon() : "partly");
        originDto.put("weatherGroup", originWeather != null ? originWeather.weatherGroup() : "partly");
        originDto.put("localTime", originWeather != null ? originWeather.localTime() : formatLocalSolarTime(originLng, utcHour));
        originDto.put("utcOffsetSeconds", originOffsetSec);
        originDto.put("isLive", originWeather != null && originWeather.live());

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("liveSource", liveCount > 0 ? "open-meteo" : "climate-model");
        out.put("liveCount", liveCount);
        out.put("totalCount", items.size());
        out.put("currentMonth", month);
        out.put("updatedAt", java.time.ZonedDateTime.now(java.time.ZoneOffset.UTC).toString());
        out.put("origin", originDto);
        out.put("items", items);
        return out;
    }

    private String[] estimateFallbackWeatherByClimate(WsPlaceNode n, int month, int temp) {
        if (temp <= 0) return new String[]{"静谧飘雪", "snow", "snow"};
        try {
            Map<String, Object> climate = readJson(n.getClimateJson(), new TypeReference<>() {}, null);
            if (climate != null && climate.get("rain") instanceof List<?> rains && rains.size() >= 12) {
                Object val = rains.get(Math.max(0, Math.min(11, month - 1)));
                if (val instanceof Number num) {
                    double mm = num.doubleValue();
                    if (mm >= 145) return new String[]{"微风细雨", "rain", "rain"};
                    if (mm <= 48) return new String[]{"晴朗澄澈", "sun", "sun"};
                }
            }
        } catch (Exception ignored) {
        }
        return new String[]{"晴间多云", "partly", "partly"};
    }

    private String classifyLandscapeGroup(WsPlaceNode n) {
        String biome = n.getBiome() == null ? "" : n.getBiome().toLowerCase(Locale.ROOT);
        String hay = (n.getName() + " " + (n.getTagsJson() == null ? "" : n.getTagsJson()) + " " + n.getTagline()).toLowerCase(Locale.ROOT);
        if ("coast".equals(biome) || "island".equals(biome) || "ocean".equals(biome)
                || hay.contains("海") || hay.contains("岛") || hay.contains("湾") || hay.contains("滩") || hay.contains("礁")) {
            return "coast";
        }
        if ("mountain".equals(biome) || "valley".equals(biome) || "glacier".equals(biome) || "forest".equals(biome) || "lake".equals(biome)
                || hay.contains("山") || hay.contains("雪") || hay.contains("峡") || hay.contains("谷") || hay.contains("湖") || hay.contains("冰川")) {
            return "mountain";
        }
        if ("town".equals(biome) || "heritage".equals(biome) || "city".equals(biome)
                || hay.contains("古镇") || hay.contains("古城") || hay.contains("老城") || hay.contains("宫") || hay.contains("寺") || hay.contains("建筑")) {
            return "town";
        }
        return "wild";
    }

    private int evaluateSeasonComfortScore(String bestMonths, int currentMonth) {
        if (bestMonths == null || bestMonths.isBlank()) return 75;
        if (bestMonths.contains("全年") || bestMonths.contains("四季")) return 96;
        // 提取形如 "4月—6月" / "11月—次年3月" / "10月" 的月份数字区间
        java.util.regex.Matcher rangeMatcher = java.util.regex.Pattern.compile("(\\d{1,2})月\\s*[—\\-~至]\\s*(?:次年)?(\\d{1,2})月").matcher(bestMonths);
        boolean matchedAny = false;
        while (rangeMatcher.find()) {
            matchedAny = true;
            int s = Integer.parseInt(rangeMatcher.group(1));
            int e = Integer.parseInt(rangeMatcher.group(2));
            if (s <= e) {
                if (currentMonth >= s && currentMonth <= e) return 100;
            } else {
                if (currentMonth >= s || currentMonth <= e) return 100;
            }
        }
        java.util.regex.Matcher singleMatcher = java.util.regex.Pattern.compile("(\\d{1,2})月").matcher(bestMonths);
        while (singleMatcher.find()) {
            matchedAny = true;
            int m = Integer.parseInt(singleMatcher.group(1));
            if (m == currentMonth) return 100;
            int diff = Math.min(Math.abs(m - currentMonth), 12 - Math.abs(m - currentMonth));
            if (diff == 1) return 78;
        }
        return matchedAny ? 52 : 76;
    }

    private String detectMoodMode(String ql) {
        if (ql.isEmpty()) return "SEARCH";
        if (ql.contains("日落") || ql.contains("夕阳") || ql.contains("黄昏") || ql.contains("暮光") || ql.contains("sunset") || ql.contains("golden")) return "SUNSET";
        if (ql.contains("日出") || ql.contains("黎明") || ql.contains("晨光") || ql.contains("sunrise") || ql.contains("dawn")) return "DAWN";
        if (ql.contains("下雪") || ql.contains("雪") || ql.contains("极光") || ql.contains("极寒") || ql.contains("冰") || ql.contains("snow") || ql.contains("aurora")) return "SNOW";
        if (ql.contains("22") || ql.contains("20") || ql.contains("微风") || ql.contains("舒适") || ql.contains("刚刚好") || ql.contains("breeze")) return "BREEZE_22";
        if (ql.contains("失眠") || ql.contains("最暖") || ql.contains("温暖") || ql.contains("晒太阳") || ql.contains("阳光") || ql.contains("insomnia") || ql.contains("warm")) return "INSOMNIA_WARM";
        if (ql.contains("星河") || ql.contains("星空") || ql.contains("夜色") || ql.contains("深夜") || ql.contains("stars") || ql.contains("night")) return "NIGHT_STARS";
        if (ql.contains("看海") || ql.contains("海浪") || ql.contains("海边") || ql.contains("海岛") || ql.contains("ocean") || ql.contains("sea")) return "OCEAN";
        if (ql.contains("下雨") || ql.contains("雨声") || ql.contains("安静") || ql.contains("森林") || ql.contains("治愈") || ql.contains("rain")) return "QUIET_RAIN";
        if (ql.contains("无人") || ql.contains("秘境") || ql.contains("逃离") || ql.contains("荒野") || ql.contains("尽头") || ql.contains("remote")) return "REMOTE";
        return "SEARCH";
    }

    private double currentUtcHour() {
        java.time.ZonedDateTime now = java.time.ZonedDateTime.now(java.time.ZoneOffset.UTC);
        return now.getHour() + now.getMinute() / 60.0 + now.getSecond() / 3600.0;
    }

    private double normalizeHour(double h) {
        double m = h % 24.0;
        return m < 0 ? m + 24.0 : m;
    }

    private double solarDeclinationRad() {
        int dayOfYear = java.time.LocalDate.now(java.time.ZoneOffset.UTC).getDayOfYear();
        return Math.toRadians(-23.44 * Math.cos(Math.toRadians(360.0 / 365.0 * (dayOfYear + 10))));
    }

    private double solarElevationDeg(double latDeg, double lngDeg, double utcHour) {
        double decl = solarDeclinationRad();
        double subLng = (12.0 - utcHour) * 15.0;
        double hourAngle = Math.toRadians(lngDeg - subLng);
        double lat = Math.toRadians(latDeg);
        double sinElev = Math.sin(lat) * Math.sin(decl) + Math.cos(lat) * Math.cos(decl) * Math.cos(hourAngle);
        return Math.toDegrees(Math.asin(Math.max(-1.0, Math.min(1.0, sinElev))));
    }

    private boolean isSunSetting(double latDeg, double lngDeg, double utcHour) {
        double now = solarElevationDeg(latDeg, lngDeg, utcHour);
        double later = solarElevationDeg(latDeg, lngDeg, normalizeHour(utcHour + 0.15));
        return later < now;
    }

    private String classifySolarPhase(double elev, boolean setting) {
        if (elev >= -3.0 && elev <= 13.0) {
            return setting ? "GOLDEN_SUNSET" : "GOLDEN_DAWN";
        }
        if (elev > 13.0) return "DAY";
        if (elev >= -12.0) return "TWILIGHT";
        return "NIGHT";
    }

    private String formatLocalSolarTime(double lngDeg, double utcHour) {
        double local = normalizeHour(utcHour + lngDeg / 15.0);
        int hh = (int) Math.floor(local);
        int mm = (int) Math.floor((local - hh) * 60.0);
        return String.format(Locale.ROOT, "%02d:%02d", hh, mm);
    }

    private String seasonLabel(double lat, int month) {
        if (Math.abs(lat) < 16.0) return "热带常夏";
        boolean north = lat >= 0;
        int m = north ? month : ((month + 5) % 12) + 1;
        if (m >= 3 && m <= 5) return (north ? "北半球" : "南半球") + "春季";
        if (m >= 6 && m <= 8) return (north ? "北半球" : "南半球") + "盛夏";
        if (m >= 9 && m <= 11) return (north ? "北半球" : "南半球") + "秋意";
        return (north ? "北半球" : "南半球") + "隆冬";
    }

    private int extractTemp(Map<String, Object> placeDto) {
        Object t = placeDto.get("liveTemp");
        if (t instanceof Number n) return (int) Math.round(n.doubleValue());
        double lat = placeDto.get("lat") instanceof Number n ? n.doubleValue() : 25.0;
        return (int) Math.round(28.0 - Math.abs(lat) * 0.45);
    }

    @SuppressWarnings("unchecked")
    private int estimateMonthTemp(WsPlaceNode node, int month, double solarElev) {
        try {
            Map<String, Object> climate = readJson(node.getClimateJson(), new TypeReference<>() {}, null);
            if (climate != null && climate.get("temp") instanceof List<?> temps && temps.size() >= 12) {
                Object val = temps.get(Math.max(0, Math.min(11, month - 1)));
                if (val instanceof Number n) {
                    double diurnal = solarElev > 0 ? Math.min(4.0, solarElev * 0.08) : -3.5;
                    return (int) Math.round(n.doubleValue() + diurnal);
                }
            }
        } catch (Exception ignored) {
        }
        double base = 27.0 - Math.abs(node.getLat().doubleValue()) * 0.46 - (node.getElevation() != null ? node.getElevation() * 0.005 : 0);
        return (int) Math.round(base);
    }

    private WsPlaceNode findNearestFlagship(double lat, double lng, double maxKm) {
        List<WsPlaceNode> flagships = placeMapper.selectList(
                new LambdaQueryWrapper<WsPlaceNode>().eq(WsPlaceNode::getIsFlagship, 1)
        );
        WsPlaceNode closest = null;
        double minD = Double.MAX_VALUE;
        for (WsPlaceNode lm : flagships) {
            double d = GeoUtil.haversineKm(lat, lng, lm.getLat().doubleValue(), lm.getLng().doubleValue());
            if (d < minD) {
                minD = d;
                closest = lm;
            }
        }
        return minD <= maxKm ? closest : null;
    }

    private WsPlaceNode createAndPersistDynamicNode(
            String gridKey,
            double lat,
            double lng,
            NominatimClient.ReverseGeoResult geoRes,
            OpenMeteoClient.WeatherSnapshot weather
    ) {
        String name;
        String country;
        String continent;
        String geoType;
        String biome;
        int elevation = weather != null && weather.elevation() != null ? weather.elevation() : 160;

        if (geoRes == null) {
            GeoUtil.OceanRegionInfo fallback = GeoUtil.classifyOceanOrRegion(lat, lng);
            name = fallback.name();
            country = fallback.country();
            continent = fallback.continent();
            geoType = fallback.geoType();
            biome = fallback.biome();
            if ("ocean".equals(biome)) elevation = 0;
        } else {
            name = geoRes.placeName();
            country = geoRes.countryLabel();
            continent = GeoUtil.inferContinent(lat, lng);
            biome = GeoUtil.inferBiome(lat, elevation, name, country);
            geoType = "polar".equals(biome) ? "POLAR" : "desert".equals(biome) ? "DESERT" : "LAND";
        }

        String artwork = GeoUtil.mapBiomeFallbackArtwork(biome);
        Map<String, String> artworks = Map.of("watercolor", artwork, "diorama", artwork, "film", artwork);
        Map<String, Object> climate = GeoUtil.estimateClimateByLat(lat);
        Map<String, String> lore = GeoUtil.buildBiomeFallbackLore(biome);
        List<String> tags = List.of(
                "ocean".equals(biome) ? "大洋洋流" : "polar".equals(biome) ? "极地冰原" : "desert".equals(biome) ? "风成沙海" : "山川秘境",
                continent,
                "实时地理探索"
        );

        WsPlaceNode node = new WsPlaceNode();
        node.setGridKey(gridKey);
        node.setLandmarkCode(null);
        node.setName(name);
        node.setEnName(String.format(Locale.ROOT, "%.2f°%s, %.2f°%s",
                Math.abs(lat), lat >= 0 ? "N" : "S", Math.abs(lng), lng >= 0 ? "E" : "W"));
        node.setCountry(country);
        node.setContinent(continent);
        node.setLat(BigDecimal.valueOf(lat).setScale(6, RoundingMode.HALF_UP));
        node.setLng(BigDecimal.valueOf(lng).setScale(6, RoundingMode.HALF_UP));
        node.setElevation(elevation);
        node.setGeoType(geoType);
        node.setBiome(biome);
        node.setAudioType(GeoUtil.mapBiomeAudio(biome));
        node.setRarity("OCEAN".equals(geoType) || "POLAR".equals(geoType) ? "SR" : "R");
        node.setBestMonths(Math.abs(lat) > 45 ? "6月—9月" : "4月—6月 · 9月—10月");
        node.setTagline(country + " · " + name);
        node.setIsFlagship(0);
        node.setArtworksJson(writeJson(artworks));
        node.setClimateJson(writeJson(climate));
        node.setLoreJson(writeJson(lore));
        node.setTagsJson(writeJson(tags));
        node.setCreatedAt(LocalDateTime.now());

        try {
            placeMapper.insert(node);
        } catch (Exception ex) {
            // 并发插入同 gridKey 时回查已存在记录
            WsPlaceNode existing = placeMapper.selectOne(new LambdaQueryWrapper<WsPlaceNode>().eq(WsPlaceNode::getGridKey, gridKey));
            if (existing != null) return existing;
        }
        return node;
    }

    public Map<String, Object> toPlaceDto(WsPlaceNode node, OpenMeteoClient.WeatherSnapshot weather) {
        Map<String, Object> dto = new LinkedHashMap<>();
        dto.put("placeId", node.getId());
        dto.put("id", node.getLandmarkCode() != null ? node.getLandmarkCode() : "place_" + node.getId());
        dto.put("landmarkCode", node.getLandmarkCode());
        dto.put("gridKey", node.getGridKey());
        dto.put("name", node.getName());
        dto.put("enName", node.getEnName());
        dto.put("country", node.getCountry());
        dto.put("continent", node.getContinent());
        dto.put("lat", node.getLat().doubleValue());
        dto.put("lng", node.getLng().doubleValue());
        dto.put("elevation", weather != null && weather.elevation() != null ? weather.elevation() : node.getElevation());
        dto.put("geoType", node.getGeoType());
        dto.put("biome", node.getBiome());
        dto.put("audioType", node.getAudioType());
        dto.put("rarity", node.getRarity());
        dto.put("bestMonths", node.getBestMonths());
        dto.put("tagline", node.getTagline());
        dto.put("isFlagship", node.getIsFlagship() != null && node.getIsFlagship() == 1);

        Map<String, String> artworks = readJson(node.getArtworksJson(), new TypeReference<>() {}, Map.of());
        Map<String, Object> climate = readJson(node.getClimateJson(), new TypeReference<>() {}, GeoUtil.estimateClimateByLat(node.getLat().doubleValue()));
        Map<String, String> lore = readJson(node.getLoreJson(), new TypeReference<>() {}, GeoUtil.buildBiomeFallbackLore(node.getBiome()));
        List<String> tags = readJson(node.getTagsJson(), new TypeReference<>() {}, List.of());

        boolean hasMultiStyle = artworks.size() >= 3
                && artworks.get("diorama") != null
                && !artworks.get("diorama").equals(artworks.get("watercolor"));

        dto.put("hasMultiStyle", hasMultiStyle);
        dto.put("artworks", artworks);
        dto.put("climate", climate);
        dto.put("lore", lore);
        dto.put("tags", tags);

        if (weather != null) {
            Map<String, Object> w = new LinkedHashMap<>();
            w.put("temp", weather.temp() != null ? weather.temp() : 18);
            w.put("text", weather.text());
            w.put("icon", weather.icon());
            w.put("windSpeed", weather.windSpeed() != null ? weather.windSpeed() : 9);
            w.put("localTime", weather.localTime());
            dto.put("weather", w);
            dto.put("liveTemp", w.get("temp"));
            dto.put("weatherText", w.get("text"));
            dto.put("windSpeed", w.get("windSpeed"));
            dto.put("localTime", w.get("localTime"));
        }
        return dto;
    }

    private OpenMeteoClient.WeatherSnapshot loadCachedWeather(String gridKey) {
        String raw = cacheService.get("ws:geo:weather:" + gridKey);
        if (raw == null) return null;
        try {
            return objectMapper.readValue(raw, OpenMeteoClient.WeatherSnapshot.class);
        } catch (Exception ex) {
            return null;
        }
    }

    private void cacheWeather(String gridKey, OpenMeteoClient.WeatherSnapshot w) {
        cacheService.set("ws:geo:weather:" + gridKey, writeJson(w), Duration.ofMinutes(20));
    }

    private void cachePlaceNode(String gridKey, WsPlaceNode node) {
        cacheService.set("ws:geo:node:" + gridKey, writeJson(node), Duration.ofHours(24));
    }

    private String writeJson(Object obj) {
        try {
            return objectMapper.writeValueAsString(obj);
        } catch (Exception ex) {
            return "{}";
        }
    }

    private <T> T readJson(String raw, TypeReference<T> type, T fallback) {
        if (raw == null || raw.isBlank()) return fallback;
        try {
            return objectMapper.readValue(raw, type);
        } catch (Exception ex) {
            return fallback;
        }
    }

    private double round4(double v) {
        return Math.round(v * 10000.0) / 10000.0;
    }
}

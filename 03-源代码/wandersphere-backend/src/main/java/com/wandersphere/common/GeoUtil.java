package com.wandersphere.common;

import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

public final class GeoUtil {

    private static final double EARTH_RADIUS_KM = 6371.0;

    private GeoUtil() {}

    /**
     * 0.05° 空间网格编码（赤道约 5.5km），保证相近坐标高效复用缓存
     */
    public static String gridKey(double lat, double lng) {
        double gLat = Math.round(lat * 20.0) / 20.0;
        double gLng = Math.round(lng * 20.0) / 20.0;
        return String.format(Locale.ROOT, "%.2f,%.2f", gLat, gLng);
    }

    /**
     * 球面大圆 Haversine 距离（km）
     */
    public static double haversineKm(double lat1, double lng1, double lat2, double lng2) {
        double dLat = Math.toRadians(lat2 - lat1);
        double dLng = Math.toRadians(lng2 - lng1);
        double a = Math.sin(dLat / 2) * Math.sin(dLat / 2)
                + Math.cos(Math.toRadians(lat1)) * Math.cos(Math.toRadians(lat2))
                * Math.sin(dLng / 2) * Math.sin(dLng / 2);
        return 2.0 * EARTH_RADIUS_KM * Math.asin(Math.min(1.0, Math.sqrt(a)));
    }

    public record GeoStopInput(Long placeId, String name, String country, double lat, double lng, Integer stayDays) {}

    public record OptimizedStop(
            Long placeId,
            String name,
            String country,
            double lat,
            double lng,
            int stopOrder,
            int stayDays,
            int segmentKm,
            String crossContinentTip
    ) {}

    public record OptimizedRouteResult(int totalKm, List<OptimizedStop> stops) {}

    /**
     * 球面顺路优化：最近邻构造初始路径 + 2-Opt 消除交叉绕路
     */
    public static OptimizedRouteResult optimizeStops(List<GeoStopInput> input) {
        if (input == null || input.isEmpty()) {
            return new OptimizedRouteResult(0, List.of());
        }
        if (input.size() <= 2) {
            return annotateStops(input);
        }

        List<GeoStopInput> remaining = new ArrayList<>(input);
        List<GeoStopInput> ordered = new ArrayList<>();
        ordered.add(remaining.remove(0));

        while (!remaining.isEmpty()) {
            GeoStopInput last = ordered.get(ordered.size() - 1);
            int bestIdx = 0;
            double bestDist = Double.MAX_VALUE;
            for (int i = 0; i < remaining.size(); i++) {
                double d = haversineKm(last.lat(), last.lng(), remaining.get(i).lat(), remaining.get(i).lng());
                if (d < bestDist) {
                    bestDist = d;
                    bestIdx = i;
                }
            }
            ordered.add(remaining.remove(bestIdx));
        }

        boolean improved = true;
        int guard = 0;
        while (improved && guard < 30) {
            improved = false;
            guard++;
            for (int i = 1; i < ordered.size() - 2; i++) {
                for (int j = i + 1; j < ordered.size() - 1; j++) {
                    double before = haversineKm(ordered.get(i - 1).lat(), ordered.get(i - 1).lng(), ordered.get(i).lat(), ordered.get(i).lng())
                            + haversineKm(ordered.get(j).lat(), ordered.get(j).lng(), ordered.get(j + 1).lat(), ordered.get(j + 1).lng());
                    double after = haversineKm(ordered.get(i - 1).lat(), ordered.get(i - 1).lng(), ordered.get(j).lat(), ordered.get(j).lng())
                            + haversineKm(ordered.get(i).lat(), ordered.get(i).lng(), ordered.get(j + 1).lat(), ordered.get(j + 1).lng());
                    if (after + 1e-3 < before) {
                        Collections.reverse(ordered.subList(i, j + 1));
                        improved = true;
                    }
                }
            }
        }
        return annotateStops(ordered);
    }

    public static OptimizedRouteResult annotateStops(List<GeoStopInput> ordered) {
        int total = 0;
        List<OptimizedStop> out = new ArrayList<>();
        for (int i = 0; i < ordered.size(); i++) {
            GeoStopInput cur = ordered.get(i);
            int seg = 0;
            String tip = "";
            if (i > 0) {
                GeoStopInput prev = ordered.get(i - 1);
                seg = (int) Math.round(haversineKm(prev.lat(), prev.lng(), cur.lat(), cur.lng()));
                total += seg;
                if (seg >= 5500) {
                    tip = "跨洲长途航段，建议预留时差调整与中转时间";
                } else if (seg >= 2500) {
                    tip = "中长途飞行航段，建议规划直飞航班";
                }
            }
            out.add(new OptimizedStop(
                    cur.placeId(),
                    cur.name() == null ? "" : cur.name(),
                    cur.country() == null ? "" : cur.country(),
                    cur.lat(),
                    cur.lng(),
                    i + 1,
                    cur.stayDays() == null || cur.stayDays() < 1 ? 2 : cur.stayDays(),
                    seg,
                    tip
            ));
        }
        return new OptimizedRouteResult(total, out);
    }

    public record OceanRegionInfo(String name, String country, String continent, String geoType, String biome) {}

    /**
     * 公海/极地/无人区自然地理兜底识别
     */
    public static OceanRegionInfo classifyOceanOrRegion(double lat, double lng) {
        if (Math.abs(lat) >= 64.0) {
            if (lat > 0) {
                return new OceanRegionInfo("北冰洋极地冰域", "北极圈 · 高纬冰域", "北极域", "POLAR", "polar");
            }
            return new OceanRegionInfo("南极洲冰原海域", "南极圈 · 极地冰原", "南极洲", "POLAR", "polar");
        }
        String oceanName;
        if (lng >= -70 && lng <= 20 && lat > -60 && lat < 65) {
            oceanName = lat >= 0 ? "北大西洋暖流海域" : "南大西洋深海海域";
        } else if (lng >= 20 && lng <= 120 && lat <= 30 && lat > -60) {
            oceanName = "印度洋季风海域";
        } else {
            oceanName = lat >= 0 ? "北太平洋环流海域" : "南太平洋珊瑚海盆";
        }
        return new OceanRegionInfo(oceanName, "国际公海 · 自然洋流区", "全球海域", "OCEAN", "ocean");
    }

    public static String inferBiome(double lat, int elevation, String name, String country) {
        String text = ((name == null ? "" : name) + " " + (country == null ? "" : country)).toLowerCase(Locale.ROOT);
        if (Math.abs(lat) >= 62 || text.matches(".*(arctic|antarct|glacier|冰岛|格陵兰|极地|阿拉斯加).*")) {
            return "polar";
        }
        if (text.matches(".*(desert|sahara|gobi|dune|沙|戈壁|敦煌|迪拜|阿塔卡马).*")) {
            return "desert";
        }
        if (text.matches(".*(island|bay|beach|port|coast|harbor|岛|湾|港|海滩|礁|冲绳|马尔代夫|巴厘).*")) {
            return "coast";
        }
        if (elevation > 650 || text.matches(".*(mountain|valley|forest|peak|alps|山|林|谷|高原).*")) {
            return "forest";
        }
        if (Math.abs(lat) >= 15 && Math.abs(lat) <= 32 && elevation > 200 && elevation < 900) {
            return "desert";
        }
        return "forest";
    }

    public static String inferContinent(double lat, double lng) {
        if (lat < -60) return "南极洲";
        if (lng >= -170 && lng <= -52) return lat >= 12 ? "北美洲" : "南美洲";
        if (lng >= -25 && lng <= 60) {
            if (lat >= 35) return "欧洲";
            return "非洲";
        }
        if (lng > 110 && lat < -10) return "大洋洲";
        return "亚洲";
    }

    public static Map<String, Object> estimateClimateByLat(double lat) {
        double absLat = Math.abs(lat);
        boolean isSouth = lat < 0;
        double baseMean = Math.max(-14, 28 - absLat * 0.56);
        double amp = Math.min(14, Math.max(3, absLat * 0.25));
        List<String> months = List.of("1月", "2月", "3月", "4月", "5月", "6月", "7月", "8月", "9月", "10月", "11月", "12月");
        List<Integer> temps = new ArrayList<>(12);
        List<Integer> rains = new ArrayList<>(12);
        for (int i = 0; i < 12; i++) {
            double phase = ((i + (isSouth ? 6 : 0)) / 12.0) * Math.PI * 2.0 - Math.PI * 0.58;
            temps.add((int) Math.round(baseMean + amp * Math.sin(phase)));
            int baseRain = absLat < 20 ? 150 : absLat < 45 ? 78 : 48;
            rains.add((int) Math.round(baseRain + 32 * Math.sin((i / 12.0) * Math.PI * 2.0)));
        }
        Map<String, Object> climate = new LinkedHashMap<>();
        climate.put("months", months);
        climate.put("temp", temps);
        climate.put("rain", rains);
        return climate;
    }

    public static String mapBiomeAudio(String biome) {
        return switch (biome == null ? "forest" : biome) {
            case "ocean", "coast" -> "ocean";
            case "karst", "river" -> "river";
            case "heritage" -> "windbell";
            default -> "wind";
        };
    }

    public static String mapBiomeFallbackArtwork(String biome) {
        return switch (biome == null ? "forest" : biome) {
            case "ocean" -> "/artworks/biomes/ocean.webp";
            case "polar" -> "/artworks/biomes/polar.webp";
            case "desert" -> "/artworks/biomes/desert.webp";
            case "coast" -> "/artworks/biomes/coast.webp";
            default -> "/artworks/biomes/forest.webp";
        };
    }

    public static Map<String, String> buildBiomeFallbackLore(String biome) {
        return switch (biome == null ? "forest" : biome) {
            case "ocean" -> Map.of(
                    "geology", "这片海域远离大陆架喧嚣，表层暖流与深层冷流在此缓慢交换热量与养分，调节着整颗星球的气候与季风节律。",
                    "architecture", "广阔洋面上虽无常住聚落，却承载着远洋科考船与古老航海星图的航迹，洋面波纹在晨昏光照下层次分明。",
                    "travelNote", "点击大洋深处也是一次静谧的地理探索，可滑向附近海岛或点击「随心飞跃」前往下一处秘境。"
            );
            case "polar" -> Map.of(
                    "geology", "高纬度漫长冬季使积雪层层压实为致密冰川，反射大量太阳辐射，也封存着地球数十万年来的古气候气泡记录。",
                    "architecture", "极地聚落与科考站常采用架空防风结构与高饱和保温木屋，在银白雪原中标识出温暖安全的港湾。",
                    "travelNote", "高纬地区昼夜变化显著，夏季适合观赏苔原与冰川，冬春之际则是邂逅极光的好时节。"
            );
            case "desert" -> Map.of(
                    "geology", "信风持续搬运细沙，塑造成线条凌厉的新月形沙丘与风蚀雅丹；山麓雪水渗入砂砾层，在低洼处孕育出珍贵绿洲。",
                    "architecture", "干旱区传统民居就地取材，以厚重夯土墙体、内庭水池与高侧风塔营造出隔绝酷暑的清凉室内空间。",
                    "travelNote", "日出后与日落前半小时光线最为柔和，沙脊明暗层次宛如金色雕塑。"
            );
            case "coast" -> Map.of(
                    "geology", "海浪日夜冲刷海岸基岩，切出曲折海湾、海蚀崖与细沙滩；海陆热力差异造就昼夜交替的柔和海陆风。",
                    "architecture", "滨海村镇多沿避风港湾扇形展开，白色灯塔、防波堤石阶与朝海露台构成了舒展的人文轮廓。",
                    "travelNote", "傍晚沿着海岸步道漫行，在潮汐与微风间感受海天相接的开阔尺度。"
            );
            default -> Map.of(
                    "geology", "构造隆升形成的山地河谷与丰沛地形雨共同孕育出郁郁葱葱的森林，林下腐殖土涵养出清冽长流的溪涧。",
                    "architecture", "山谷聚落常顺等高线错落排布，以原木屋架与石砌基座抵御山风湿气，烟火气息与林海自然相融。",
                    "travelNote", "春秋两季山林层次最丰富，适合放慢节奏沿溪谷徒步观景。"
            );
        };
    }
}

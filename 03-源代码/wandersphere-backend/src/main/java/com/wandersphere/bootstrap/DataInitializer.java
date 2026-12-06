package com.wandersphere.bootstrap;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.wandersphere.common.GeoUtil;
import com.wandersphere.mapper.*;
import com.wandersphere.model.entity.*;
import com.wandersphere.service.RouteService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.io.ClassPathResource;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.io.InputStream;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/**
 * 首次启动自动初始化：
 * 1. 演示账号（普通用户 traveler / 123456，管理员 admin / admin123）
 * 2. 100 处全球精选地标（来自 landmarks-seed.json）
 * 3. 4 条官方策展主题巡礼专线
 * 4. 8 张精选公开画廊明信片 + 2 张待审核明信片 + 近 7 日 AI 调用演示日志
 */
@Component
public class DataInitializer implements ApplicationRunner {
    private static final Logger log = LoggerFactory.getLogger(DataInitializer.class);

    private final WsUserMapper userMapper;
    private final WsPlaceNodeMapper placeMapper;
    private final WsRouteMapper routeMapper;
    private final WsPostcardMapper postcardMapper;
    private final WsFootprintMapper footprintMapper;
    private final WsAiChatLogMapper aiLogMapper;
    private final RouteService routeService;
    private final PasswordEncoder passwordEncoder;
    private final ObjectMapper objectMapper;

    public DataInitializer(
            WsUserMapper userMapper,
            WsPlaceNodeMapper placeMapper,
            WsRouteMapper routeMapper,
            WsPostcardMapper postcardMapper,
            WsFootprintMapper footprintMapper,
            WsAiChatLogMapper aiLogMapper,
            RouteService routeService,
            PasswordEncoder passwordEncoder,
            ObjectMapper objectMapper
    ) {
        this.userMapper = userMapper;
        this.placeMapper = placeMapper;
        this.routeMapper = routeMapper;
        this.postcardMapper = postcardMapper;
        this.footprintMapper = footprintMapper;
        this.aiLogMapper = aiLogMapper;
        this.routeService = routeService;
        this.passwordEncoder = passwordEncoder;
        this.objectMapper = objectMapper;
    }

    @Override
    public void run(ApplicationArguments args) throws Exception {
        WsUser traveler = ensureUser("traveler", "123456", "林间慢游者", "USER", 20);
        WsUser curator = ensureUser("admin", "admin123", "星球策展人", "ADMIN", 100);
        ensureLandmarks();
        ensureOfficialRoutes();
        ensureSampleFootprints(traveler);
        ensureSamplePostcards(traveler, curator);
        ensureSampleAiLogs(traveler);
    }

    private WsUser ensureUser(String username, String rawPwd, String nickname, String role, int quota) {
        WsUser existing = userMapper.selectOne(new LambdaQueryWrapper<WsUser>().eq(WsUser::getUsername, username));
        if (existing != null) return existing;
        WsUser u = new WsUser();
        u.setUsername(username);
        u.setPasswordHash(passwordEncoder.encode(rawPwd));
        u.setNickname(nickname);
        u.setAvatarUrl("");
        u.setRole(role);
        u.setDailyAiQuota(quota);
        u.setCreatedAt(LocalDateTime.now().minusDays(10));
        userMapper.insert(u);
        return u;
    }

    private void ensureLandmarks() throws Exception {
        Long count = placeMapper.selectCount(new LambdaQueryWrapper<WsPlaceNode>().eq(WsPlaceNode::getIsFlagship, 1));
        if (count != null && count >= 50) return;

        ClassPathResource res = new ClassPathResource("data/landmarks-seed.json");
        if (!res.exists()) return;
        try (InputStream is = res.getInputStream()) {
            List<Map<String, Object>> items = objectMapper.readValue(is, new TypeReference<>() {});
            int inserted = 0;
            for (Map<String, Object> item : items) {
                String code = String.valueOf(item.get("id"));
                if (placeMapper.selectCount(new LambdaQueryWrapper<WsPlaceNode>().eq(WsPlaceNode::getLandmarkCode, code)) > 0) {
                    continue;
                }
                double lat = ((Number) item.get("lat")).doubleValue();
                double lng = ((Number) item.get("lng")).doubleValue();
                String gKey = GeoUtil.gridKey(lat, lng);
                // 若两个精选地标碰巧落在同一 0.05° 网格，追加后缀避免唯一键冲突
                if (placeMapper.selectCount(new LambdaQueryWrapper<WsPlaceNode>().eq(WsPlaceNode::getGridKey, gKey)) > 0) {
                    gKey = gKey + "#" + code;
                }

                WsPlaceNode n = new WsPlaceNode();
                n.setGridKey(gKey);
                n.setLandmarkCode(code);
                n.setName(String.valueOf(item.getOrDefault("name", code)));
                n.setEnName(String.valueOf(item.getOrDefault("enName", "")));
                n.setCountry(String.valueOf(item.getOrDefault("country", "")));
                n.setContinent(String.valueOf(item.getOrDefault("continent", "亚洲")));
                n.setLat(BigDecimal.valueOf(lat).setScale(6, RoundingMode.HALF_UP));
                n.setLng(BigDecimal.valueOf(lng).setScale(6, RoundingMode.HALF_UP));
                n.setElevation(item.get("elevation") instanceof Number e ? e.intValue() : 120);
                String biome = String.valueOf(item.getOrDefault("biome", "forest"));
                n.setBiome(biome);
                n.setGeoType("polar".equals(biome) ? "POLAR" : "desert".equals(biome) ? "DESERT" : "LAND");
                n.setAudioType(String.valueOf(item.getOrDefault("audioType", GeoUtil.mapBiomeAudio(biome))));
                n.setRarity(String.valueOf(item.getOrDefault("rarity", "R")));
                n.setBestMonths(String.valueOf(item.getOrDefault("bestMonths", "4月—10月")));
                n.setTagline(String.valueOf(item.getOrDefault("tagline", "")));
                n.setIsFlagship(1);
                n.setArtworksJson(objectMapper.writeValueAsString(item.get("artworks")));
                n.setClimateJson(objectMapper.writeValueAsString(item.get("climate")));
                n.setLoreJson(objectMapper.writeValueAsString(item.get("lore")));
                n.setTagsJson(objectMapper.writeValueAsString(item.get("tags")));
                n.setCreatedAt(LocalDateTime.now().minusDays(12));
                placeMapper.insert(n);
                inserted++;
            }
            log.info("Seeded {} flagship landmarks into ws_place_node", inserted);
        }
    }

    private void ensureOfficialRoutes() {
        Long count = routeMapper.selectCount(new LambdaQueryWrapper<WsRoute>().eq(WsRoute::getIsOfficial, 1));
        if (count != null && count > 0) return;

        seedRoute("东方山水与木构古建巡礼", "从漓江喀斯特烟雨出发，经张家界峰林、京都祇园町屋抵达富士山河口湖，串联东亚最具诗意的山水与木构聚落。", "东方美学", 10,
                List.of("guilin", "zhangjiajie", "kyoto", "mountfuji"));
        seedRoute("极地峡湾与北欧荒野线", "深入北大西洋火山黑沙、挪威罗弗敦渔村与阿尔卑斯雪谷，聆听冰川、海浪与极光交织的高纬慢游。", "极地秘境", 11,
                List.of("iceland", "lofoten", "lauterbrunnen", "hallstatt"));
        seedRoute("地中海蔚蓝海岸与古城漫游", "沿爱琴海白墙蓝顶、威尼斯彩色岛与托斯卡纳暖金丘陵徐行，感受南欧千年滨海聚落与午后暖风。", "海岛人文", 9,
                List.of("santorini", "burano", "amalfi", "cinqueterre"));
        seedRoute("安第斯云海与天空之镜传奇", "跨越秘鲁马丘比丘印加石城、玻利维亚乌尤尼盐沼与巴塔哥尼亚冰川，奔赴南美洲最壮阔的高原奇观。", "高原奇观", 12,
                List.of("machupicchu", "uyuni", "patagonia"));
        log.info("Seeded 4 official curated theme routes");
    }

    private void seedRoute(String title, String desc, String tag, int days, List<String> codes) {
        List<Map<String, Object>> stops = new ArrayList<>();
        for (String code : codes) {
            stops.add(Map.of("landmarkCode", code, "stayDays", 3));
        }
        routeService.createOrUpdateRoute(null, 0L, true, title, desc, tag, days, stops);
    }

    private void ensureSampleFootprints(WsUser traveler) {
        Long cnt = footprintMapper.selectCount(new LambdaQueryWrapper<WsFootprint>().eq(WsFootprint::getUserId, traveler.getId()));
        if (cnt != null && cnt > 0) return;
        List<String> initial = List.of("guilin", "kyoto", "iceland", "santorini", "mountfuji", "machupicchu", "uyuni");
        for (int i = 0; i < initial.size(); i++) {
            WsPlaceNode p = placeMapper.selectOne(new LambdaQueryWrapper<WsPlaceNode>().eq(WsPlaceNode::getLandmarkCode, initial.get(i)));
            if (p == null) continue;
            WsFootprint fp = new WsFootprint();
            fp.setUserId(traveler.getId());
            fp.setPlaceId(p.getId());
            fp.setPreferredStyle("watercolor");
            fp.setNote(p.getTagline());
            fp.setLitAt(LocalDateTime.now().minusDays(7 - i));
            footprintMapper.insert(fp);
        }
    }

    private void ensureSamplePostcards(WsUser traveler, WsUser curator) throws Exception {
        Long cnt = postcardMapper.selectCount(null);
        if (cnt != null && cnt > 0) return;

        record SeedCard(String code, Long uid, String msg, String weather, int likes, String status) {}
        List<SeedCard> list = List.of(
                new SeedCard("guilin", traveler.getId(), "清晨六点的漓江江面浮起一层薄纱，竹筏划开水墨峰林的倒影，时间好像在这里慢了一拍。", "19°C · 轻雾微凉", 42, "APPROVED"),
                new SeedCard("iceland", curator.getId(), "站在黑沙滩高处听北大西洋浪涌，远山坡上那座红顶小白教堂像世界尽头的守望灯塔。", "4°C · 海风清冽", 38, "APPROVED"),
                new SeedCard("kyoto", traveler.getId(), "傍晚细雨刚停，石板路映着町屋木格窗透出的暖灯，风铃声顺着二年坂轻轻落下来。", "16°C · 晴间多云", 35, "APPROVED"),
                new SeedCard("mountfuji", curator.getId(), "河口湖水面还没起风，富士山雪顶与垂枝晨樱同时落在湖心，是春天最温柔的对称。", "13°C · 晨光清朗", 51, "APPROVED"),
                new SeedCard("santorini", traveler.getId(), "爱琴海的蓝总在日落前半小时变得最深邃，伊亚悬崖上的白墙被夕阳染成蜂蜜色。", "24°C · 晴朗微风", 29, "APPROVED"),
                new SeedCard("uyuni", curator.getId(), "雨季盐壳积起一掌浅水，分不清云朵在天上还是脚下，整颗地球仿佛化作一面静默的镜子。", "11°C · 澄澈高原", 47, "APPROVED"),
                new SeedCard("machupicchu", traveler.getId(), "云海从瓦伊纳比丘山鞍慢慢漫过印加石墙，第一束阳光照进太阳神殿时让人屏住呼吸。", "17°C · 云雾初散", 33, "APPROVED"),
                new SeedCard("lofoten", curator.getId(), "花岗岩雪峰直插进深蓝峡湾，岸边一排排红色渔屋在北极圈的暮色里亮起温暖炉火。", "2°C · 静谧微雪", 26, "APPROVED"),
                new SeedCard("hallstatt", traveler.getId(), "湖畔尖顶教堂与木屋倒映在翡翠湖面，清晨第一班渡轮划开波纹的瞬间太治愈了。", "14°C · 薄云微风", 0, "PENDING"),
                new SeedCard("angkor", traveler.getId(), "日出前坐在莲花池畔等五座砂岩宝塔一点点亮起，千年石雕在晨光里格外沉静。", "27°C · 晨曦微暖", 0, "PENDING")
        );

        int idx = 0;
        for (SeedCard sc : list) {
            WsPlaceNode p = placeMapper.selectOne(new LambdaQueryWrapper<WsPlaceNode>().eq(WsPlaceNode::getLandmarkCode, sc.code()));
            if (p == null) continue;
            Map<String, String> arts = objectMapper.readValue(p.getArtworksJson(), new TypeReference<>() {});
            String artUrl = arts.getOrDefault("watercolor", "/artworks/guilin_watercolor.webp");
            Map<String, Object> stamp = Map.of(
                    "coord", String.format("%.2f°%s %.2f°%s",
                            Math.abs(p.getLat().doubleValue()), p.getLat().doubleValue() >= 0 ? "N" : "S",
                            Math.abs(p.getLng().doubleValue()), p.getLng().doubleValue() >= 0 ? "E" : "W"),
                    "weather", sc.weather(),
                    "date", LocalDateTime.now().minusDays(list.size() - idx).toLocalDate().toString()
            );
            WsPostcard card = new WsPostcard();
            card.setUserId(sc.uid());
            card.setPlaceId(p.getId());
            card.setStyle("watercolor");
            card.setArtworkUrl(artUrl);
            card.setMessage(sc.msg());
            card.setStampJson(objectMapper.writeValueAsString(stamp));
            card.setIsPublic(1);
            card.setAuditStatus(sc.status());
            card.setAuditRemark("");
            card.setLikeCount(sc.likes());
            card.setCreatedAt(LocalDateTime.now().minusHours((list.size() - idx) * 9L));
            postcardMapper.insert(card);
            idx++;
        }
    }

    private void ensureSampleAiLogs(WsUser traveler) {
        Long cnt = aiLogMapper.selectCount(null);
        if (cnt != null && cnt > 0) return;
        WsPlaceNode first = placeMapper.selectOne(new LambdaQueryWrapper<WsPlaceNode>().last("LIMIT 1"));
        if (first == null) return;
        int[] loreCounts = {6, 9, 8, 12, 11, 15, 10};
        int[] chatCounts = {3, 4, 5, 6, 4, 8, 5};
        for (int d = 6; d >= 0; d--) {
            LocalDateTime dayTime = LocalDateTime.now().minusDays(d).withHour(14);
            for (int i = 0; i < loreCounts[6 - d]; i++) {
                WsAiChatLog l = new WsAiChatLog();
                l.setUserId(0L);
                l.setPlaceId(first.getId());
                l.setScene("LORE");
                l.setQuestion("geology");
                l.setStatus("SUCCESS");
                l.setLatencyMs(420 + i * 25);
                l.setCreatedAt(dayTime.plusMinutes(i * 5L));
                aiLogMapper.insert(l);
            }
            for (int i = 0; i < chatCounts[6 - d]; i++) {
                WsAiChatLog l = new WsAiChatLog();
                l.setUserId(traveler.getId());
                l.setPlaceId(first.getId());
                l.setScene("CHAT");
                l.setQuestion("最佳季节与慢游建议");
                l.setStatus("SUCCESS");
                l.setLatencyMs(610 + i * 35);
                l.setCreatedAt(dayTime.plusMinutes(40 + i * 7L));
                aiLogMapper.insert(l);
            }
        }
    }
}

package com.wandersphere.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.wandersphere.common.BizException;
import com.wandersphere.common.GeoUtil;
import com.wandersphere.mapper.WsPlaceNodeMapper;
import com.wandersphere.mapper.WsPostcardMapper;
import com.wandersphere.mapper.WsUserMapper;
import com.wandersphere.model.entity.WsPlaceNode;
import com.wandersphere.model.entity.WsPostcard;
import com.wandersphere.model.entity.WsUser;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

@Service
public class PostcardService {

    private static final Set<String> SENSITIVE_WORDS = Set.of("赌博", "色情", "暴力", "诈骗", "违禁");

    private final WsPostcardMapper postcardMapper;
    private final WsPlaceNodeMapper placeMapper;
    private final WsUserMapper userMapper;
    private final ExploreService exploreService;
    private final ObjectMapper objectMapper;

    public PostcardService(
            WsPostcardMapper postcardMapper,
            WsPlaceNodeMapper placeMapper,
            WsUserMapper userMapper,
            ExploreService exploreService,
            ObjectMapper objectMapper
    ) {
        this.postcardMapper = postcardMapper;
        this.placeMapper = placeMapper;
        this.userMapper = userMapper;
        this.exploreService = exploreService;
        this.objectMapper = objectMapper;
    }

    public Map<String, Object> create(
            Long userId,
            Long placeId,
            String landmarkCode,
            String style,
            String message,
            Map<String, Object> stamp,
            boolean isPublic
    ) {
        WsPlaceNode place = exploreService.findByIdOrCode(placeId, landmarkCode);
        if (place == null) throw BizException.notFound("关联地标不存在");
        if (message == null || message.isBlank()) {
            throw BizException.badRequest("请写下一段旅途寄语后再保存");
        }
        String cleanMsg = message.trim();
        for (String w : SENSITIVE_WORDS) {
            if (cleanMsg.contains(w)) {
                throw BizException.badRequest("寄语包含不适宜公开展示的敏感词，请调整后再试");
            }
        }

        String st = (style == null || style.isBlank()) ? "watercolor" : style.trim();
        String artworkUrl = resolveArtworkUrl(place, st);

        WsPostcard card = new WsPostcard();
        card.setUserId(userId);
        card.setPlaceId(place.getId());
        card.setStyle(st);
        card.setArtworkUrl(artworkUrl);
        card.setMessage(cleanMsg);
        card.setStampJson(writeJson(stamp == null ? Map.of() : stamp));
        card.setIsPublic(isPublic ? 1 : 0);
        card.setAuditStatus(isPublic ? "PENDING" : "DRAFT");
        card.setAuditRemark("");
        card.setLikeCount(0);
        card.setCreatedAt(LocalDateTime.now());
        postcardMapper.insert(card);

        return Map.of("id", card.getId(), "auditStatus", card.getAuditStatus());
    }

    public List<Map<String, Object>> listMine(Long userId) {
        List<WsPostcard> cards = postcardMapper.selectList(
                new LambdaQueryWrapper<WsPostcard>()
                        .eq(WsPostcard::getUserId, userId)
                        .orderByDesc(WsPostcard::getCreatedAt)
        );
        return enrich(cards);
    }

    public Map<String, Object> listGallery(String continent, String biome, int page, int size) {
        List<WsPostcard> approved = postcardMapper.selectList(
                new LambdaQueryWrapper<WsPostcard>()
                        .eq(WsPostcard::getIsPublic, 1)
                        .eq(WsPostcard::getAuditStatus, "APPROVED")
                        .orderByDesc(WsPostcard::getLikeCount)
                        .orderByDesc(WsPostcard::getCreatedAt)
        );
        List<Map<String, Object>> enriched = enrich(approved).stream()
                .filter(m -> continent == null || continent.isBlank() || "全部".equals(continent) || continent.equals(m.get("continent")))
                .filter(m -> biome == null || biome.isBlank() || "all".equalsIgnoreCase(biome) || biome.equals(m.get("biome")))
                .toList();

        int p = Math.max(1, page);
        int s = Math.min(48, Math.max(1, size));
        int from = Math.min(enriched.size(), (p - 1) * s);
        int to = Math.min(enriched.size(), from + s);
        return Map.of(
                "total", enriched.size(),
                "page", p,
                "size", s,
                "items", enriched.subList(from, to)
        );
    }

    public List<Map<String, Object>> listPending() {
        List<WsPostcard> pending = postcardMapper.selectList(
                new LambdaQueryWrapper<WsPostcard>()
                        .eq(WsPostcard::getIsPublic, 1)
                        .eq(WsPostcard::getAuditStatus, "PENDING")
                        .orderByAsc(WsPostcard::getCreatedAt)
        );
        return enrich(pending);
    }

    public Map<String, Object> audit(Long id, String status, String remark) {
        WsPostcard card = postcardMapper.selectById(id);
        if (card == null) throw BizException.notFound("明信片不存在");
        if (!"APPROVED".equals(status) && !"REJECTED".equals(status)) {
            throw BizException.badRequest("审核状态必须为 APPROVED 或 REJECTED");
        }
        card.setAuditStatus(status);
        card.setAuditRemark(remark == null ? "" : remark.trim());
        postcardMapper.updateById(card);
        return Map.of("id", card.getId(), "auditStatus", card.getAuditStatus());
    }

    public Map<String, Object> like(Long id) {
        WsPostcard card = postcardMapper.selectById(id);
        if (card == null) throw BizException.notFound("明信片不存在");
        int next = (card.getLikeCount() == null ? 0 : card.getLikeCount()) + 1;
        card.setLikeCount(next);
        postcardMapper.updateById(card);
        return Map.of("id", card.getId(), "likeCount", next);
    }

    /**
     * 坐标时空胶囊列表：直接返回地球表面所有已发布的微光胶囊（含 unlockRule 与气象坐标印记）。
     */
    public List<Map<String, Object>> listCapsules() {
        List<WsPostcard> approved = postcardMapper.selectList(
                new LambdaQueryWrapper<WsPostcard>()
                        .eq(WsPostcard::getIsPublic, 1)
                        .eq(WsPostcard::getAuditStatus, "APPROVED")
                        .orderByDesc(WsPostcard::getCreatedAt)
        );
        return enrich(approved);
    }

    /**
     * 在地球任意坐标埋下一枚时空胶囊（支持登录用户及旅人访客，自动解析坐标并入库）。
     */
    public Map<String, Object> buryCapsule(
            Long userIdOrNull,
            Double lat,
            Double lng,
            Long placeId,
            String landmarkCode,
            String message,
            String unlockRule,
            String weatherStamp,
            String moodTag,
            String guestNickname
    ) {
        if (message == null || message.isBlank()) {
            throw BizException.badRequest("请写下一句留给此刻坐标的话");
        }
        String cleanMsg = message.trim();
        if (cleanMsg.length() > 240) {
            cleanMsg = cleanMsg.substring(0, 240);
        }
        for (String w : SENSITIVE_WORDS) {
            if (cleanMsg.contains(w)) {
                throw BizException.badRequest("内容包含不适宜公开展示的词汇，请修改后再埋藏");
            }
        }

        WsPlaceNode place = exploreService.findByIdOrCode(placeId, landmarkCode);
        if (place == null && lat != null && lng != null) {
            Map<String, Object> resolved = exploreService.resolveCoordinate(lat, lng, landmarkCode);
            Object pidObj = resolved.get("placeId");
            if (pidObj instanceof Number num) {
                place = placeMapper.selectById(num.longValue());
            }
        }
        if (place == null) {
            throw BizException.notFound("无法解析该地球坐标");
        }

        Long uid = userIdOrNull;
        if (uid == null) {
            WsUser fallbackUser = userMapper.selectOne(new LambdaQueryWrapper<WsUser>().eq(WsUser::getUsername, "traveler"));
            uid = fallbackUser != null ? fallbackUser.getId() : 1L;
        }

        String rule = normalizeUnlockRule(unlockRule);
        Map<String, Object> stamp = new LinkedHashMap<>();
        stamp.put("coord", String.format(java.util.Locale.ROOT, "%.2f°%s %.2f°%s",
                Math.abs(place.getLat().doubleValue()), place.getLat().doubleValue() >= 0 ? "N" : "S",
                Math.abs(place.getLng().doubleValue()), place.getLng().doubleValue() >= 0 ? "E" : "W"));
        stamp.put("weather", (weatherStamp == null || weatherStamp.isBlank()) ? "清风 · 此刻" : weatherStamp.trim());
        stamp.put("date", LocalDateTime.now().toLocalDate().toString());
        stamp.put("unlockRule", rule);
        stamp.put("moodTag", (moodTag == null || moodTag.isBlank()) ? "坐标留声" : moodTag.trim());
        if (userIdOrNull == null && guestNickname != null && !guestNickname.isBlank()) {
            stamp.put("guestAuthor", guestNickname.trim());
        }

        WsPostcard card = new WsPostcard();
        card.setUserId(uid);
        card.setPlaceId(place.getId());
        card.setStyle("watercolor");
        card.setArtworkUrl(resolveArtworkUrl(place, "watercolor"));
        card.setMessage(cleanMsg);
        card.setStampJson(writeJson(stamp));
        card.setIsPublic(1);
        card.setAuditStatus("APPROVED");
        card.setAuditRemark("时空胶囊直发");
        card.setLikeCount(1);
        card.setCreatedAt(LocalDateTime.now());
        postcardMapper.insert(card);

        List<Map<String, Object>> enriched = enrich(List.of(card));
        return enriched.isEmpty() ? Map.of("id", card.getId()) : enriched.get(0);
    }

    private String normalizeUnlockRule(String rule) {
        if (rule == null) return "ANYTIME";
        String up = rule.trim().toUpperCase(java.util.Locale.ROOT);
        if ("SUNSET".equals(up) || "NIGHT".equals(up)) return up;
        return "ANYTIME";
    }

    private List<Map<String, Object>> enrich(List<WsPostcard> cards) {
        if (cards.isEmpty()) return List.of();
        List<Long> placeIds = cards.stream().map(WsPostcard::getPlaceId).distinct().toList();
        List<Long> userIds = cards.stream().map(WsPostcard::getUserId).distinct().toList();

        Map<Long, WsPlaceNode> placeMap = placeMapper.selectBatchIds(placeIds).stream()
                .collect(Collectors.toMap(WsPlaceNode::getId, p -> p));
        Map<Long, WsUser> userMap = userMapper.selectBatchIds(userIds).stream()
                .collect(Collectors.toMap(WsUser::getId, u -> u));

        List<Map<String, Object>> out = new ArrayList<>();
        for (WsPostcard c : cards) {
            WsPlaceNode p = placeMap.get(c.getPlaceId());
            WsUser u = userMap.get(c.getUserId());
            if (p == null) continue;
            Map<String, Object> dto = new LinkedHashMap<>();
            dto.put("id", c.getId());
            dto.put("placeId", p.getId());
            dto.put("landmarkCode", p.getLandmarkCode());
            dto.put("placeName", p.getName());
            dto.put("enName", p.getEnName());
            dto.put("country", p.getCountry());
            dto.put("continent", p.getContinent());
            dto.put("biome", p.getBiome());
            dto.put("rarity", p.getRarity());
            dto.put("lat", p.getLat().doubleValue());
            dto.put("lng", p.getLng().doubleValue());
            dto.put("style", c.getStyle());
            dto.put("artworkUrl", c.getArtworkUrl());
            dto.put("message", c.getMessage());
            Map<String, Object> stamp = readStamp(c.getStampJson());
            String unlockRule = stamp.get("unlockRule") != null
                    ? String.valueOf(stamp.get("unlockRule"))
                    : inferDefaultUnlockRule(p.getLandmarkCode());
            String moodTag = stamp.get("moodTag") != null
                    ? String.valueOf(stamp.get("moodTag"))
                    : inferDefaultMoodTag(p.getBiome());
            String author = stamp.get("guestAuthor") != null && !String.valueOf(stamp.get("guestAuthor")).isBlank()
                    ? String.valueOf(stamp.get("guestAuthor"))
                    : (u != null ? u.getNickname() : "漫游旅人");

            dto.put("stamp", stamp);
            dto.put("unlockRule", unlockRule);
            dto.put("moodTag", moodTag);
            dto.put("weatherStamp", stamp.getOrDefault("weather", "微风 · 晴朗"));
            dto.put("authorName", author);
            dto.put("isPublic", c.getIsPublic() != null && c.getIsPublic() == 1);
            dto.put("auditStatus", c.getAuditStatus());
            dto.put("auditRemark", c.getAuditRemark());
            dto.put("likeCount", c.getLikeCount());
            dto.put("createdAt", c.getCreatedAt());
            out.add(dto);
        }
        return out;
    }

    private String resolveArtworkUrl(WsPlaceNode place, String style) {
        if (place.getArtworksJson() != null) {
            try {
                Map<String, String> map = objectMapper.readValue(place.getArtworksJson(), new TypeReference<>() {});
                if (map.containsKey(style)) return map.get(style);
                if (map.containsKey("watercolor")) return map.get("watercolor");
            } catch (Exception ignored) {
            }
        }
        return GeoUtil.mapBiomeFallbackArtwork(place.getBiome());
    }

    private Map<String, Object> readStamp(String raw) {
        try {
            return objectMapper.readValue(raw, new TypeReference<>() {});
        } catch (Exception ex) {
            return Map.of();
        }
    }

    private String writeJson(Object obj) {
        try {
            return objectMapper.writeValueAsString(obj);
        } catch (Exception ex) {
            return "{}";
        }
    }

    private String inferDefaultUnlockRule(String code) {
        if ("santorini".equals(code) || "mountfuji".equals(code) || "uyuni".equals(code)) return "SUNSET";
        if ("lofoten".equals(code) || "iceland".equals(code)) return "NIGHT";
        return "ANYTIME";
    }

    private String inferDefaultMoodTag(String biome) {
        if (biome == null) return "坐标留声";
        return switch (biome) {
            case "polar", "glacier" -> "极地密语";
            case "coast", "island", "ocean" -> "海风漂流";
            case "mountain", "valley" -> "山野回声";
            default -> "此刻印记";
        };
    }
}

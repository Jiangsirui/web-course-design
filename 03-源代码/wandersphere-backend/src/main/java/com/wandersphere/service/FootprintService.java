package com.wandersphere.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.wandersphere.common.BizException;
import com.wandersphere.mapper.WsFootprintMapper;
import com.wandersphere.mapper.WsPlaceNodeMapper;
import com.wandersphere.model.entity.WsFootprint;
import com.wandersphere.model.entity.WsPlaceNode;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
public class FootprintService {

    private final WsFootprintMapper footprintMapper;
    private final WsPlaceNodeMapper placeMapper;
    private final ExploreService exploreService;

    public FootprintService(
            WsFootprintMapper footprintMapper,
            WsPlaceNodeMapper placeMapper,
            ExploreService exploreService
    ) {
        this.footprintMapper = footprintMapper;
        this.placeMapper = placeMapper;
        this.exploreService = exploreService;
    }

    public List<Map<String, Object>> listByUser(Long userId) {
        List<WsFootprint> rows = footprintMapper.selectList(
                new LambdaQueryWrapper<WsFootprint>()
                        .eq(WsFootprint::getUserId, userId)
                        .orderByDesc(WsFootprint::getLitAt)
        );
        if (rows.isEmpty()) return List.of();
        List<Long> placeIds = rows.stream().map(WsFootprint::getPlaceId).distinct().toList();
        Map<Long, WsPlaceNode> placeMap = placeMapper.selectBatchIds(placeIds).stream()
                .collect(Collectors.toMap(WsPlaceNode::getId, p -> p));

        List<Map<String, Object>> out = new ArrayList<>();
        for (WsFootprint fp : rows) {
            WsPlaceNode p = placeMap.get(fp.getPlaceId());
            if (p == null) continue;
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("footprintId", fp.getId());
            item.put("placeId", p.getId());
            item.put("id", p.getLandmarkCode() != null ? p.getLandmarkCode() : "place_" + p.getId());
            item.put("landmarkCode", p.getLandmarkCode());
            item.put("name", p.getName());
            item.put("country", p.getCountry());
            item.put("continent", p.getContinent());
            item.put("biome", p.getBiome());
            item.put("rarity", p.getRarity());
            item.put("lat", p.getLat().doubleValue());
            item.put("lng", p.getLng().doubleValue());
            item.put("preferredStyle", fp.getPreferredStyle());
            item.put("note", fp.getNote());
            item.put("litAt", fp.getLitAt());
            out.add(item);
        }
        return out;
    }

    @Transactional
    public Map<String, Object> upsert(Long userId, Long placeId, String landmarkCode, String preferredStyle, String note) {
        WsPlaceNode place = exploreService.findByIdOrCode(placeId, landmarkCode);
        if (place == null) {
            throw BizException.notFound("未找到对应地标");
        }
        WsFootprint existing = footprintMapper.selectOne(
                new LambdaQueryWrapper<WsFootprint>()
                        .eq(WsFootprint::getUserId, userId)
                        .eq(WsFootprint::getPlaceId, place.getId())
        );
        if (existing == null) {
            WsFootprint fp = new WsFootprint();
            fp.setUserId(userId);
            fp.setPlaceId(place.getId());
            fp.setPreferredStyle(preferredStyle == null || preferredStyle.isBlank() ? "watercolor" : preferredStyle);
            fp.setNote(note == null ? "" : note.trim());
            fp.setLitAt(LocalDateTime.now());
            footprintMapper.insert(fp);
        } else {
            if (preferredStyle != null && !preferredStyle.isBlank()) {
                existing.setPreferredStyle(preferredStyle);
            }
            if (note != null) {
                existing.setNote(note.trim());
            }
            footprintMapper.updateById(existing);
        }
        return Map.of("placeId", place.getId(), "id", place.getLandmarkCode() != null ? place.getLandmarkCode() : "place_" + place.getId());
    }

    @Transactional
    public int syncGuestFootprints(Long userId, List<Map<String, Object>> items) {
        if (items == null || items.isEmpty()) return 0;
        int synced = 0;
        for (Map<String, Object> item : items) {
            Long pid = item.get("placeId") instanceof Number n ? n.longValue() : null;
            String code = item.get("landmarkCode") != null ? String.valueOf(item.get("landmarkCode"))
                    : item.get("id") != null ? String.valueOf(item.get("id")) : null;
            WsPlaceNode place = exploreService.findByIdOrCode(pid, code);
            if (place == null) continue;
            String style = item.get("preferredStyle") != null ? String.valueOf(item.get("preferredStyle")) : "watercolor";
            String note = item.get("note") != null ? String.valueOf(item.get("note")) : "";
            upsert(userId, place.getId(), null, style, note);
            synced++;
        }
        return synced;
    }

    public void delete(Long userId, String placeKey) {
        Long pid = null;
        try {
            pid = Long.parseLong(placeKey);
        } catch (NumberFormatException ignored) {
        }
        WsPlaceNode place = exploreService.findByIdOrCode(pid, pid == null ? placeKey : null);
        if (place == null) return;
        footprintMapper.delete(new LambdaQueryWrapper<WsFootprint>()
                .eq(WsFootprint::getUserId, userId)
                .eq(WsFootprint::getPlaceId, place.getId()));
    }

    public Map<String, Object> stats(Long userId) {
        List<Map<String, Object>> list = listByUser(userId);
        Map<String, Integer> byContinent = new LinkedHashMap<>();
        Map<String, Integer> byBiome = new LinkedHashMap<>();
        Map<String, Integer> byRarity = new LinkedHashMap<>();
        byRarity.put("SSR", 0);
        byRarity.put("SR", 0);
        byRarity.put("R", 0);

        for (Map<String, Object> item : list) {
            String c = String.valueOf(item.getOrDefault("continent", "其他"));
            String b = String.valueOf(item.getOrDefault("biome", "forest"));
            String r = String.valueOf(item.getOrDefault("rarity", "R"));
            byContinent.merge(c, 1, Integer::sum);
            byBiome.merge(b, 1, Integer::sum);
            byRarity.merge(r, 1, Integer::sum);
        }

        long totalFlagships = placeMapper.selectCount(new LambdaQueryWrapper<WsPlaceNode>().eq(WsPlaceNode::getIsFlagship, 1));
        Map<String, Object> res = new LinkedHashMap<>();
        res.put("totalLit", list.size());
        res.put("totalFlagships", totalFlagships);
        res.put("continentCount", byContinent.size());
        res.put("byContinent", byContinent);
        res.put("byBiome", byBiome);
        res.put("byRarity", byRarity);
        return res;
    }
}

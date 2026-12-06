package com.wandersphere.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.wandersphere.common.BizException;
import com.wandersphere.common.GeoUtil;
import com.wandersphere.mapper.WsPlaceNodeMapper;
import com.wandersphere.mapper.WsRouteMapper;
import com.wandersphere.mapper.WsRouteStopMapper;
import com.wandersphere.model.entity.WsPlaceNode;
import com.wandersphere.model.entity.WsRoute;
import com.wandersphere.model.entity.WsRouteStop;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
public class RouteService {

    private final WsRouteMapper routeMapper;
    private final WsRouteStopMapper stopMapper;
    private final WsPlaceNodeMapper placeMapper;
    private final ExploreService exploreService;
    private final ObjectMapper objectMapper;

    public RouteService(
            WsRouteMapper routeMapper,
            WsRouteStopMapper stopMapper,
            WsPlaceNodeMapper placeMapper,
            ExploreService exploreService,
            ObjectMapper objectMapper
    ) {
        this.routeMapper = routeMapper;
        this.stopMapper = stopMapper;
        this.placeMapper = placeMapper;
        this.exploreService = exploreService;
        this.objectMapper = objectMapper;
    }

    public List<Map<String, Object>> listUserRoutes(Long userId) {
        List<WsRoute> routes = routeMapper.selectList(
                new LambdaQueryWrapper<WsRoute>()
                        .eq(WsRoute::getUserId, userId)
                        .eq(WsRoute::getIsOfficial, 0)
                        .orderByDesc(WsRoute::getUpdatedAt)
        );
        return enrichRoutes(routes);
    }

    public List<Map<String, Object>> listOfficialRoutes() {
        List<WsRoute> routes = routeMapper.selectList(
                new LambdaQueryWrapper<WsRoute>()
                        .eq(WsRoute::getIsOfficial, 1)
                        .orderByAsc(WsRoute::getId)
        );
        return enrichRoutes(routes);
    }

    @Transactional
    public Map<String, Object> createOrUpdateRoute(
            Long routeId,
            Long userId,
            boolean official,
            String title,
            String description,
            String themeTag,
            Integer daysEst,
            List<Map<String, Object>> rawStops
    ) {
        if (title == null || title.isBlank()) {
            throw BizException.badRequest("航线名称不能为空");
        }
        List<WsPlaceNode> resolvedPlaces = new ArrayList<>();
        List<Integer> stayDaysList = new ArrayList<>();
        if (rawStops != null) {
            for (Map<String, Object> s : rawStops) {
                Long pid = s.get("placeId") instanceof Number n ? n.longValue() : null;
                String code = s.get("landmarkCode") != null ? String.valueOf(s.get("landmarkCode"))
                        : s.get("id") != null ? String.valueOf(s.get("id")) : null;
                WsPlaceNode place = exploreService.findByIdOrCode(pid, code);
                if (place != null) {
                    resolvedPlaces.add(place);
                    int stay = s.get("stayDays") instanceof Number sd ? Math.max(1, sd.intValue()) : 2;
                    stayDaysList.add(stay);
                }
            }
        }

        List<GeoUtil.GeoStopInput> inputs = new ArrayList<>();
        for (int i = 0; i < resolvedPlaces.size(); i++) {
            WsPlaceNode p = resolvedPlaces.get(i);
            inputs.add(new GeoUtil.GeoStopInput(p.getId(), p.getName(), p.getCountry(), p.getLat().doubleValue(), p.getLng().doubleValue(), stayDaysList.get(i)));
        }
        GeoUtil.OptimizedRouteResult annotated = GeoUtil.annotateStops(inputs);

        WsRoute route;
        if (routeId != null) {
            route = routeMapper.selectById(routeId);
            if (route == null) throw BizException.notFound("航线不存在");
            if (!official && !userId.equals(route.getUserId())) {
                throw BizException.forbidden("无权修改他人航线");
            }
        } else {
            route = new WsRoute();
            route.setUserId(official ? 0L : userId);
            route.setIsOfficial(official ? 1 : 0);
            route.setCreatedAt(LocalDateTime.now());
        }

        route.setTitle(title.trim());
        route.setDescription(description == null ? "" : description.trim());
        route.setThemeTag(themeTag == null ? "" : themeTag.trim());
        route.setTotalKm(annotated.totalKm());
        int computedDays = stayDaysList.stream().mapToInt(Integer::intValue).sum();
        route.setDaysEst(daysEst != null && daysEst > 0 ? daysEst : Math.max(1, computedDays));
        route.setUpdatedAt(LocalDateTime.now());

        if (routeId == null) {
            routeMapper.insert(route);
        } else {
            routeMapper.updateById(route);
            stopMapper.delete(new LambdaQueryWrapper<WsRouteStop>().eq(WsRouteStop::getRouteId, route.getId()));
        }

        for (GeoUtil.OptimizedStop st : annotated.stops()) {
            WsRouteStop entity = new WsRouteStop();
            entity.setRouteId(route.getId());
            entity.setPlaceId(st.placeId());
            entity.setStopOrder(st.stopOrder());
            entity.setStayDays(st.stayDays());
            entity.setSegmentKm(st.segmentKm());
            entity.setRemark(st.crossContinentTip());
            stopMapper.insert(entity);
        }

        return enrichRoutes(List.of(route)).get(0);
    }

    @Transactional
    public void deleteUserRoute(Long userId, Long routeId) {
        WsRoute route = routeMapper.selectById(routeId);
        if (route == null) return;
        if (route.getIsOfficial() == 1 || !userId.equals(route.getUserId())) {
            throw BizException.forbidden("无权删除该航线");
        }
        stopMapper.delete(new LambdaQueryWrapper<WsRouteStop>().eq(WsRouteStop::getRouteId, routeId));
        routeMapper.deleteById(routeId);
    }

    public GeoUtil.OptimizedRouteResult optimize(List<GeoUtil.GeoStopInput> stops) {
        return GeoUtil.optimizeStops(stops);
    }

    private List<Map<String, Object>> enrichRoutes(List<WsRoute> routes) {
        if (routes.isEmpty()) return List.of();
        List<Long> routeIds = routes.stream().map(WsRoute::getId).toList();
        List<WsRouteStop> allStops = stopMapper.selectList(
                new LambdaQueryWrapper<WsRouteStop>()
                        .in(WsRouteStop::getRouteId, routeIds)
                        .orderByAsc(WsRouteStop::getStopOrder)
        );
        List<Long> placeIds = allStops.stream().map(WsRouteStop::getPlaceId).distinct().toList();
        Map<Long, WsPlaceNode> placeMap = placeIds.isEmpty()
                ? Map.of()
                : placeMapper.selectBatchIds(placeIds).stream().collect(Collectors.toMap(WsPlaceNode::getId, p -> p));

        Map<Long, List<WsRouteStop>> stopsByRoute = allStops.stream()
                .collect(Collectors.groupingBy(WsRouteStop::getRouteId));

        List<Map<String, Object>> out = new ArrayList<>();
        for (WsRoute r : routes) {
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("id", r.getId());
            item.put("title", r.getTitle());
            item.put("description", r.getDescription());
            item.put("isOfficial", r.getIsOfficial() != null && r.getIsOfficial() == 1);
            item.put("themeTag", r.getThemeTag());
            item.put("totalKm", r.getTotalKm());
            item.put("daysEst", r.getDaysEst());
            item.put("updatedAt", r.getUpdatedAt());

            List<Map<String, Object>> stopDtos = new ArrayList<>();
            for (WsRouteStop st : stopsByRoute.getOrDefault(r.getId(), List.of())) {
                WsPlaceNode p = placeMap.get(st.getPlaceId());
                if (p == null) continue;
                Map<String, Object> sd = new LinkedHashMap<>();
                sd.put("placeId", p.getId());
                sd.put("id", p.getLandmarkCode() != null ? p.getLandmarkCode() : "place_" + p.getId());
                sd.put("landmarkCode", p.getLandmarkCode());
                sd.put("name", p.getName());
                sd.put("country", p.getCountry());
                sd.put("continent", p.getContinent());
                sd.put("lat", p.getLat().doubleValue());
                sd.put("lng", p.getLng().doubleValue());
                sd.put("stopOrder", st.getStopOrder());
                sd.put("stayDays", st.getStayDays());
                sd.put("segmentKm", st.getSegmentKm());
                sd.put("remark", st.getRemark());
                sd.put("artwork", pickPrimaryArtwork(p));
                stopDtos.add(sd);
            }
            item.put("stops", stopDtos);
            out.add(item);
        }
        return out;
    }

    private String pickPrimaryArtwork(WsPlaceNode p) {
        if (p.getArtworksJson() != null) {
            try {
                Map<String, String> arts = objectMapper.readValue(p.getArtworksJson(), new TypeReference<>() {});
                return arts.getOrDefault("watercolor", arts.values().stream().findFirst().orElse(""));
            } catch (Exception ignored) {
            }
        }
        return GeoUtil.mapBiomeFallbackArtwork(p.getBiome());
    }
}

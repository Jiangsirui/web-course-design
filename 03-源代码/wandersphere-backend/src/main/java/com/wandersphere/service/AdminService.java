package com.wandersphere.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.wandersphere.mapper.WsAiChatLogMapper;
import com.wandersphere.mapper.WsPlaceNodeMapper;
import com.wandersphere.mapper.WsPostcardMapper;
import com.wandersphere.mapper.WsRouteMapper;
import com.wandersphere.mapper.WsUserMapper;
import com.wandersphere.model.entity.WsAiChatLog;
import com.wandersphere.model.entity.WsPostcard;
import com.wandersphere.model.entity.WsRoute;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class AdminService {

    private final WsUserMapper userMapper;
    private final WsPlaceNodeMapper placeMapper;
    private final WsPostcardMapper postcardMapper;
    private final WsRouteMapper routeMapper;
    private final WsAiChatLogMapper aiLogMapper;

    public AdminService(
            WsUserMapper userMapper,
            WsPlaceNodeMapper placeMapper,
            WsPostcardMapper postcardMapper,
            WsRouteMapper routeMapper,
            WsAiChatLogMapper aiLogMapper
    ) {
        this.userMapper = userMapper;
        this.placeMapper = placeMapper;
        this.postcardMapper = postcardMapper;
        this.routeMapper = routeMapper;
        this.aiLogMapper = aiLogMapper;
    }

    public Map<String, Object> overviewStats() {
        long userCount = userMapper.selectCount(null);
        long placeCount = placeMapper.selectCount(null);
        long pendingPostcards = postcardMapper.selectCount(
                new LambdaQueryWrapper<WsPostcard>().eq(WsPostcard::getIsPublic, 1).eq(WsPostcard::getAuditStatus, "PENDING")
        );
        long approvedPostcards = postcardMapper.selectCount(
                new LambdaQueryWrapper<WsPostcard>().eq(WsPostcard::getIsPublic, 1).eq(WsPostcard::getAuditStatus, "APPROVED")
        );
        long officialRoutes = routeMapper.selectCount(
                new LambdaQueryWrapper<WsRoute>().eq(WsRoute::getIsOfficial, 1)
        );

        LocalDate today = LocalDate.now();
        LocalDateTime sevenDaysAgo = today.minusDays(6).atStartOfDay();
        List<WsAiChatLog> recentLogs = aiLogMapper.selectList(
                new LambdaQueryWrapper<WsAiChatLog>().ge(WsAiChatLog::getCreatedAt, sevenDaysAgo)
        );

        DateTimeFormatter fmt = DateTimeFormatter.ofPattern("MM-dd");
        Map<String, Integer> loreTrend = new LinkedHashMap<>();
        Map<String, Integer> chatTrend = new LinkedHashMap<>();
        for (int i = 6; i >= 0; i--) {
            String key = today.minusDays(i).format(fmt);
            loreTrend.put(key, 0);
            chatTrend.put(key, 0);
        }

        long successCount = 0;
        for (WsAiChatLog log : recentLogs) {
            if (log.getCreatedAt() == null) continue;
            String d = log.getCreatedAt().toLocalDate().format(fmt);
            if ("CHAT".equals(log.getScene())) {
                chatTrend.computeIfPresent(d, (k, v) -> v + 1);
            } else {
                loreTrend.computeIfPresent(d, (k, v) -> v + 1);
            }
            if (!"FAILED".equals(log.getStatus())) {
                successCount++;
            }
        }

        List<Map<String, Object>> dailyTrend = new ArrayList<>();
        for (String day : loreTrend.keySet()) {
            dailyTrend.add(Map.of("date", day, "lore", loreTrend.get(day), "chat", chatTrend.get(day)));
        }

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("userCount", userCount);
        res.put("placeCount", placeCount);
        res.put("pendingPostcards", pendingPostcards);
        res.put("approvedPostcards", approvedPostcards);
        res.put("officialRoutes", officialRoutes);
        res.put("recentAiCalls", recentLogs.size());
        res.put("aiSuccessRate", recentLogs.isEmpty() ? 100 : Math.round(successCount * 100.0 / recentLogs.size()));
        res.put("dailyTrend", dailyTrend);
        return res;
    }
}

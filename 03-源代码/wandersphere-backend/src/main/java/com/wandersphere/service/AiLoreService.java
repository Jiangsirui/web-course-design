package com.wandersphere.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.wandersphere.client.LlmStreamClient;
import com.wandersphere.common.BizException;
import com.wandersphere.common.CacheService;
import com.wandersphere.common.GeoUtil;
import com.wandersphere.mapper.WsAiChatLogMapper;
import com.wandersphere.mapper.WsPlaceNodeMapper;
import com.wandersphere.mapper.WsUserMapper;
import com.wandersphere.model.entity.WsAiChatLog;
import com.wandersphere.model.entity.WsPlaceNode;
import com.wandersphere.model.entity.WsUser;
import org.springframework.stereotype.Service;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@Service
public class AiLoreService {

    private final WsPlaceNodeMapper placeMapper;
    private final WsUserMapper userMapper;
    private final WsAiChatLogMapper aiLogMapper;
    private final LlmStreamClient llmClient;
    private final CacheService cacheService;
    private final ObjectMapper objectMapper;
    private final ExecutorService sseExecutor = Executors.newCachedThreadPool();

    public AiLoreService(
            WsPlaceNodeMapper placeMapper,
            WsUserMapper userMapper,
            WsAiChatLogMapper aiLogMapper,
            LlmStreamClient llmClient,
            CacheService cacheService,
            ObjectMapper objectMapper
    ) {
        this.placeMapper = placeMapper;
        this.userMapper = userMapper;
        this.aiLogMapper = aiLogMapper;
        this.llmClient = llmClient;
        this.cacheService = cacheService;
        this.objectMapper = objectMapper;
    }

    public SseEmitter streamLore(Long placeId, String section) {
        WsPlaceNode place = placeMapper.selectById(placeId);
        if (place == null) {
            throw BizException.notFound("未找到对应坐标档案");
        }
        String targetSection = (section == null || section.isBlank()) ? "geology" : section.trim();
        SseEmitter emitter = new SseEmitter(60_000L);
        long start = System.currentTimeMillis();

        sseExecutor.submit(() -> {
            String status = "SUCCESS";
            try {
                Map<String, String> lore = readLore(place);
                String systemPrompt = String.format(
                        "你是地理与建筑人文解说员。严格基于以下客观事实用 110~150 字中文娓娓讲述，禁止编造虚构地名：地点=%s，地区=%s，大洲=%s，经纬度=(%s,%s)，海拔=%dm，地貌=%s。",
                        place.getName(), place.getCountry(), place.getContinent(),
                        place.getLat(), place.getLng(), place.getElevation(), place.getBiome()
                );
                String userPrompt = switch (targetSection) {
                    case "architecture" -> "请介绍这里的传统民居、建筑形制与人文聚落特征。";
                    case "travelNote" -> "请给出这里的最佳观景时段、气候氛围与慢游体验建议。";
                    default -> "请解释这里的地质地貌成因与自然景观特征。";
                };

                boolean remoteOk = llmClient.streamChatCompletion(
                        systemPrompt,
                        List.of(Map.of("role", "user", "content", userPrompt)),
                        delta -> sendEvent(emitter, "chunk", Map.of("section", targetSection, "delta", delta))
                );

                if (!remoteOk) {
                    status = "FALLBACK";
                    String fallback = lore.getOrDefault(targetSection, lore.getOrDefault("geology", place.getTagline()));
                    streamTextGradually(emitter, targetSection, fallback);
                }
                sendEvent(emitter, "done", Map.of("status", status));
                emitter.complete();
            } catch (Exception ex) {
                status = "FAILED";
                try {
                    emitter.completeWithError(ex);
                } catch (Exception ignored) {
                }
            } finally {
                logAiCall(0L, place.getId(), "LORE", targetSection, status, (int) (System.currentTimeMillis() - start));
            }
        });
        return emitter;
    }

    public SseEmitter streamChat(Long userId, Long placeId, String question, List<Map<String, String>> history) {
        WsPlaceNode place = placeMapper.selectById(placeId);
        if (place == null) {
            throw BizException.notFound("未找到对应坐标档案");
        }
        if (question == null || question.isBlank()) {
            throw BizException.badRequest("请输入想了解的风物问题");
        }

        WsUser user = userMapper.selectById(userId);
        int limit = user != null && user.getDailyAiQuota() != null ? user.getDailyAiQuota() : 20;
        String today = LocalDate.now().format(DateTimeFormatter.BASIC_ISO_DATE);
        String quotaKey = "ws:quota:ai:" + userId + ":" + today;
        long used = cacheService.increment(quotaKey, Duration.ofHours(24));
        if (used > limit) {
            throw BizException.quotaExceeded("今日 AI 风物追问次数已达上限（" + limit + " 次），明天再来探索吧");
        }

        SseEmitter emitter = new SseEmitter(60_000L);
        long start = System.currentTimeMillis();
        int remaining = Math.max(0, (int) (limit - used));

        sseExecutor.submit(() -> {
            String status = "SUCCESS";
            try {
                Map<String, String> lore = readLore(place);
                String systemPrompt = String.format(
                        "你是 WanderSphere（漫游星球）的地理人文旅行向导。请基于以下真实坐标档案用简洁、克制、有画面感的中文回答用户问题（180字以内）：地点=%s，国家/地区=%s，海拔=%dm，最佳季节=%s，地貌背景=%s，建筑背景=%s。",
                        place.getName(), place.getCountry(), place.getElevation(), place.getBestMonths(),
                        lore.getOrDefault("geology", ""), lore.getOrDefault("architecture", "")
                );

                List<Map<String, String>> msgs = new ArrayList<>();
                if (history != null) {
                    int from = Math.max(0, history.size() - 6);
                    for (int i = from; i < history.size(); i++) {
                        Map<String, String> h = history.get(i);
                        if (h.get("role") != null && h.get("content") != null) {
                            msgs.add(Map.of("role", h.get("role"), "content", h.get("content")));
                        }
                    }
                }
                msgs.add(Map.of("role", "user", "content", question.trim()));

                boolean remoteOk = llmClient.streamChatCompletion(
                        systemPrompt,
                        msgs,
                        delta -> sendEvent(emitter, "chunk", Map.of("delta", delta))
                );

                if (!remoteOk) {
                    status = "FALLBACK";
                    String answer = llmClient.buildGroundedFallbackAnswer(place, question, lore);
                    streamTextGradually(emitter, "chat", answer);
                }
                sendEvent(emitter, "done", Map.of("status", status, "remainingQuota", remaining));
                emitter.complete();
            } catch (Exception ex) {
                status = "FAILED";
                try {
                    emitter.completeWithError(ex);
                } catch (Exception ignored) {
                }
            } finally {
                String qSummary = question.length() > 280 ? question.substring(0, 280) : question;
                logAiCall(userId, place.getId(), "CHAT", qSummary, status, (int) (System.currentTimeMillis() - start));
            }
        });
        return emitter;
    }

    /**
     * 地心对跖点对照短诗 SSE 流：实时对比地球正反两面此刻正在同时发生的事。
     */
    public SseEmitter streamAntipodeLore(
            String originName,
            String antipodeName,
            String originWeather,
            String antipodeWeather,
            String originTime,
            String antipodeTime,
            boolean isAntipodeOcean
    ) {
        SseEmitter emitter = new SseEmitter(45_000L);
        sseExecutor.submit(() -> {
            String status = "SUCCESS";
            try {
                String systemPrompt = "你是一位克制而富有诗意的地理散文家。请用 90~130 字优雅中文，写一段「此刻地球正反两面同时在发生什么」的对照短札，不要使用夸张口号，像 Apple 杂志或《国家地理》的笔触。";
                String userPrompt = String.format(
                        "出发点：%s（当地时间 %s，天气 %s）；穿过 12,742 公里地心的正背面：%s（当地时间 %s，状态 %s，是否大洋=%s）。",
                        originName, originTime, originWeather, antipodeName, antipodeTime, antipodeWeather, isAntipodeOcean
                );
                boolean remoteOk = llmClient.streamChatCompletion(
                        systemPrompt,
                        List.of(Map.of("role", "user", "content", userPrompt)),
                        delta -> sendEvent(emitter, "chunk", Map.of("section", "antipode", "delta", delta))
                );
                if (!remoteOk) {
                    status = "FALLBACK";
                    String fallback = isAntipodeOcean
                            ? String.format("当你停驻在%s（%s，%s），笔直向下穿越 12,742 公里的滚烫地核，另一端是人迹罕至的%s。此时那片海域正值 %s，洋流在数千米深的暗蓝海盆上无声涌动——地球有七成面积都是海，大多数陆地脚下，都藏着一片遥远的深蓝。",
                                    originName, originTime, originWeather, antipodeName, antipodeTime)
                            : String.format("此刻你在%s（%s，%s），而脚下 12,742 公里的地球正背面，%s正处在截然相反的时分（%s，%s）。昼与夜、冬与夏在同一秒彼此镜像，两端素昧平生的人，此刻正脚底相对地共享同一颗蓝色星球。",
                                    originName, originTime, originWeather, antipodeName, antipodeTime, antipodeWeather);
                    streamTextGradually(emitter, "antipode", fallback);
                }
                sendEvent(emitter, "done", Map.of("status", status));
                emitter.complete();
            } catch (Exception ex) {
                try {
                    emitter.completeWithError(ex);
                } catch (Exception ignored) {
                }
            }
        });
        return emitter;
    }

    private void streamTextGradually(SseEmitter emitter, String section, String text) throws InterruptedException {
        if (text == null || text.isEmpty()) return;
        int step = 4;
        for (int i = 0; i < text.length(); i += step) {
            String slice = text.substring(i, Math.min(text.length(), i + step));
            sendEvent(emitter, "chunk", Map.of("section", section, "delta", slice));
            Thread.sleep(24);
        }
    }

    private void sendEvent(SseEmitter emitter, String name, Object payload) {
        try {
            emitter.send(SseEmitter.event().name(name).data(objectMapper.writeValueAsString(payload)));
        } catch (Exception ignored) {
        }
    }

    private Map<String, String> readLore(WsPlaceNode place) {
        if (place.getLoreJson() != null && !place.getLoreJson().isBlank()) {
            try {
                return objectMapper.readValue(place.getLoreJson(), new TypeReference<>() {});
            } catch (Exception ignored) {
            }
        }
        return GeoUtil.buildBiomeFallbackLore(place.getBiome());
    }

    private void logAiCall(Long userId, Long placeId, String scene, String question, String status, int latencyMs) {
        try {
            WsAiChatLog log = new WsAiChatLog();
            log.setUserId(userId);
            log.setPlaceId(placeId);
            log.setScene(scene);
            log.setQuestion(question == null ? "" : question);
            log.setStatus(status);
            log.setLatencyMs(latencyMs);
            log.setCreatedAt(LocalDateTime.now());
            aiLogMapper.insert(log);
        } catch (Exception ignored) {
        }
    }
}

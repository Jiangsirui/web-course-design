package com.wandersphere.client;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.wandersphere.model.entity.WsPlaceNode;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.function.Consumer;

/**
 * OpenAI 兼容文本大模型 SSE 流式客户端：
 * - 当 application-local.yml 或环境变量配置了真实 api-key 时，直连大模型做实时流式输出；
 * - 未配置密钥或外网超时时，基于数据库内真实地理/气候档案优雅降级为本地流式生成，保障演示零中断。
 */
@Component
public class LlmStreamClient {
    private static final Logger log = LoggerFactory.getLogger(LlmStreamClient.class);

    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(6))
            .build();
    private final ObjectMapper objectMapper;

    @Value("${wandersphere.ai.base-url:https://api.deepseek.com/v1}")
    private String baseUrl;

    @Value("${wandersphere.ai.api-key:}")
    private String apiKey;

    @Value("${wandersphere.ai.model:deepseek-chat}")
    private String model;

    public LlmStreamClient(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
    }

    public boolean isRemoteConfigured() {
        return apiKey != null && !apiKey.isBlank();
    }

    /**
     * 调用 OpenAI 兼容流式补全；返回 true 表示远端成功，false 表示需要降级本地生成
     */
    public boolean streamChatCompletion(
            String systemPrompt,
            List<Map<String, String>> messages,
            Consumer<String> onDelta
    ) {
        if (!isRemoteConfigured()) {
            return false;
        }
        try {
            List<Map<String, String>> payloadMsgs = new ArrayList<>();
            payloadMsgs.add(Map.of("role", "system", "content", systemPrompt));
            payloadMsgs.addAll(messages);

            Map<String, Object> body = Map.of(
                    "model", model,
                    "stream", true,
                    "temperature", 0.7,
                    "max_tokens", 520,
                    "messages", payloadMsgs
            );
            String endpoint = baseUrl.endsWith("/") ? baseUrl + "chat/completions" : baseUrl + "/chat/completions";
            HttpRequest req = HttpRequest.newBuilder(URI.create(endpoint))
                    .header("Content-Type", "application/json")
                    .header("Authorization", "Bearer " + apiKey)
                    .timeout(Duration.ofSeconds(30))
                    .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(body)))
                    .build();

            HttpResponse<java.io.InputStream> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofInputStream());
            if (resp.statusCode() != 200) {
                log.warn("LLM HTTP status {}, falling back", resp.statusCode());
                return false;
            }
            try (BufferedReader reader = new BufferedReader(new InputStreamReader(resp.body(), StandardCharsets.UTF_8))) {
                String line;
                while ((line = reader.readLine()) != null) {
                    if (!line.startsWith("data:")) continue;
                    String data = line.substring(5).trim();
                    if (data.equals("[DONE]")) break;
                    if (data.isBlank()) continue;
                    JsonNode root = objectMapper.readTree(data);
                    String delta = root.path("choices").path(0).path("delta").path("content").asText("");
                    if (!delta.isEmpty()) {
                        onDelta.accept(delta);
                    }
                }
            }
            return true;
        } catch (Exception ex) {
            log.warn("LLM stream error, falling back to local grounded response: {}", ex.getMessage());
            return false;
        }
    }

    /**
     * 基于真实地理坐标、海拔、气候与风物档案生成贴合问题的本地降级回答（保证无 API Key 也能完整演示问答）
     */
    public String buildGroundedFallbackAnswer(WsPlaceNode place, String question, Map<String, String> lore) {
        String q = question == null ? "" : question;
        String name = place.getName();
        String best = place.getBestMonths() != null && !place.getBestMonths().isBlank() ? place.getBestMonths() : "春末秋初";
        int elev = place.getElevation() != null ? place.getElevation() : 0;

        if (q.contains("季节") || q.contains("几月") || q.contains("天气") || q.contains("时间")) {
            return String.format(
                    "前往「%s」最舒适的造访窗口是 %s。这里位于 %s，平均海拔约 %d 米；建议避开正午强光，把核心观景安排在日出后两小时与日落前一小时，光线最柔和，也能更完整地感受当地微气候变化。%s",
                    name, best, place.getCountry(), elev, lore.getOrDefault("travelNote", "")
            );
        }
        if (q.contains("建筑") || q.contains("民居") || q.contains("人文") || q.contains("历史")) {
            return String.format(
                    "「%s」的聚落与建筑形制深深植根于当地气候与地形：%s 建议慢步穿梭在核心街巷或村落高点，留意屋顶坡度、石木材质与采光开窗方式，能直观读懂当地人与自然相处的智慧。",
                    name, lore.getOrDefault("architecture", "当地保留了顺应地形与气候的传统空间格局。")
            );
        }
        if (q.contains("美食") || q.contains("吃") || q.contains("特产")) {
            return String.format(
                    "在「%s」（%s）探索时，推荐优先体验依托当地物产与气候形成的风味小馆：临海区域以当日海获与清爽时蔬见长，山地河谷则偏向温热炖煮、发酵茶饮与手作面点。不妨在傍晚散步后寻找当地人常去的街角老店。",
                    name, place.getCountry()
            );
        }
        if (q.contains("路线") || q.contains("顺路") || q.contains("几天") || q.contains("行程")) {
            return String.format(
                    "建议为「%s」预留 2～3 天慢游节奏：第一天先适应海拔（约 %d 米）并熟悉街区与观景位，第二天清晨打卡核心自然风貌，傍晚留给光影与人文漫步。你可以点击下方「加入航线」，系统会自动结合球面大圆距离为你串联同大洲的顺路站点。",
                    name, elev
            );
        }
        return String.format(
                "关于「%s」（%s，海拔约 %d 米）：%s %s 最佳旅行季节为 %s，欢迎继续追问当地建筑、气候、最佳机位或行程串联建议。",
                name, place.getCountry(), elev,
                lore.getOrDefault("geology", ""),
                lore.getOrDefault("travelNote", ""),
                best
        );
    }
}

package com.wandersphere.controller;

import com.wandersphere.common.ApiResult;
import com.wandersphere.config.AuthUser;
import com.wandersphere.service.AiLoreService;
import com.wandersphere.service.ExploreService;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import org.springframework.http.MediaType;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.util.List;
import java.util.Map;

@Tag(name = "地理探索与 AI 风物")
@RestController
@RequestMapping("/api/explore")
public class ExploreController {

    private final ExploreService exploreService;
    private final AiLoreService aiLoreService;

    public ExploreController(ExploreService exploreService, AiLoreService aiLoreService) {
        this.exploreService = exploreService;
        this.aiLoreService = aiLoreService;
    }

    public record ResolveReq(@NotNull Double lat, @NotNull Double lng, String landmarkCode) {}
    public record ChatReq(@NotNull Long placeId, String question, List<Map<String, String>> history) {}

    @PostMapping("/resolve")
    public ApiResult<Map<String, Object>> resolve(@Valid @RequestBody ResolveReq req) {
        return ApiResult.ok(exploreService.resolveCoordinate(req.lat(), req.lng(), req.landmarkCode()));
    }

    @GetMapping("/landmarks")
    public ApiResult<List<Map<String, Object>>> landmarks(
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) String continent,
            @RequestParam(required = false) String biome
    ) {
        return ApiResult.ok(exploreService.listLandmarks(keyword, continent, biome));
    }

    @GetMapping("/random")
    public ApiResult<Map<String, Object>> random(@RequestParam(required = false) Long excludeId) {
        return ApiResult.ok(exploreService.randomLandmark(excludeId));
    }

    @GetMapping("/antipode")
    public ApiResult<Map<String, Object>> antipode(
            @RequestParam Double lat,
            @RequestParam Double lng,
            @RequestParam(required = false) String originCode
    ) {
        return ApiResult.ok(exploreService.resolveAntipode(lat, lng, originCode));
    }

    @GetMapping(value = "/antipode/lore/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter antipodeLoreStream(
            @RequestParam String originName,
            @RequestParam String antipodeName,
            @RequestParam(required = false, defaultValue = "微风") String originWeather,
            @RequestParam(required = false, defaultValue = "静谧海流") String antipodeWeather,
            @RequestParam(required = false, defaultValue = "12:00") String originTime,
            @RequestParam(required = false, defaultValue = "00:00") String antipodeTime,
            @RequestParam(required = false, defaultValue = "false") boolean isAntipodeOcean
    ) {
        return aiLoreService.streamAntipodeLore(
                originName, antipodeName, originWeather, antipodeWeather, originTime, antipodeTime, isAntipodeOcean
        );
    }

    @GetMapping("/mood")
    public ApiResult<Map<String, Object>> moodTeleport(
            @RequestParam(required = false, defaultValue = "") String q,
            @RequestParam(required = false) Double utcHour
    ) {
        return ApiResult.ok(exploreService.matchMoodTeleport(q, utcHour));
    }

    @GetMapping("/escape-radar")
    public ApiResult<Map<String, Object>> escapeRadar(
            @RequestParam(required = false, defaultValue = "31.2304") Double originLat,
            @RequestParam(required = false, defaultValue = "121.4737") Double originLng,
            @RequestParam(required = false, defaultValue = "上海") String originName,
            @RequestParam(required = false) Double utcHour
    ) {
        return ApiResult.ok(exploreService.buildEscapeRadarSnapshot(originLat, originLng, originName, utcHour));
    }

    @GetMapping(value = "/lore/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter loreStream(
            @RequestParam Long placeId,
            @RequestParam(required = false, defaultValue = "geology") String section
    ) {
        return aiLoreService.streamLore(placeId, section);
    }

    @PostMapping(value = "/chat/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter chatStream(
            @AuthenticationPrincipal AuthUser user,
            @Valid @RequestBody ChatReq req
    ) {
        return aiLoreService.streamChat(user.id(), req.placeId(), req.question(), req.history());
    }
}

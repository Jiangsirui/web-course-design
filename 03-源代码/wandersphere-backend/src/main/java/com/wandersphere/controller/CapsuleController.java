package com.wandersphere.controller;

import com.wandersphere.common.ApiResult;
import com.wandersphere.config.AuthUser;
import com.wandersphere.service.PostcardService;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@Tag(name = "坐标时空胶囊")
@RestController
@RequestMapping("/api/capsules")
public class CapsuleController {

    private final PostcardService postcardService;

    public CapsuleController(PostcardService postcardService) {
        this.postcardService = postcardService;
    }

    public record BuryCapsuleReq(
            Double lat,
            Double lng,
            Long placeId,
            String landmarkCode,
            String message,
            String unlockRule,
            String weatherStamp,
            String moodTag,
            String guestNickname
    ) {}

    @GetMapping
    public ApiResult<List<Map<String, Object>>> list() {
        return ApiResult.ok(postcardService.listCapsules());
    }

    @PostMapping
    public ApiResult<Map<String, Object>> bury(
            @AuthenticationPrincipal AuthUser user,
            @RequestBody BuryCapsuleReq req
    ) {
        return ApiResult.ok(postcardService.buryCapsule(
                user != null ? user.id() : null,
                req.lat(),
                req.lng(),
                req.placeId(),
                req.landmarkCode(),
                req.message(),
                req.unlockRule(),
                req.weatherStamp(),
                req.moodTag(),
                req.guestNickname()
        ));
    }

    @PostMapping("/{id}/resonate")
    public ApiResult<Map<String, Object>> resonate(@PathVariable Long id) {
        return ApiResult.ok(postcardService.like(id));
    }
}

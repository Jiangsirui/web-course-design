package com.wandersphere.controller;

import com.wandersphere.common.ApiResult;
import com.wandersphere.config.AuthUser;
import com.wandersphere.service.PostcardService;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@Tag(name = "明信片与公共画廊")
@RestController
@RequestMapping("/api/postcards")
public class PostcardController {

    private final PostcardService postcardService;

    public PostcardController(PostcardService postcardService) {
        this.postcardService = postcardService;
    }

    public record CreatePostcardReq(
            Long placeId,
            String landmarkCode,
            String style,
            String message,
            Map<String, Object> stamp,
            Boolean isPublic
    ) {}

    @PostMapping
    public ApiResult<Map<String, Object>> create(
            @AuthenticationPrincipal AuthUser user,
            @RequestBody CreatePostcardReq req
    ) {
        return ApiResult.ok(postcardService.create(
                user.id(),
                req.placeId(),
                req.landmarkCode(),
                req.style(),
                req.message(),
                req.stamp(),
                Boolean.TRUE.equals(req.isPublic())
        ));
    }

    @GetMapping("/mine")
    public ApiResult<List<Map<String, Object>>> mine(@AuthenticationPrincipal AuthUser user) {
        return ApiResult.ok(postcardService.listMine(user.id()));
    }

    @GetMapping("/gallery")
    public ApiResult<Map<String, Object>> gallery(
            @RequestParam(required = false) String continent,
            @RequestParam(required = false) String biome,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "24") int size
    ) {
        return ApiResult.ok(postcardService.listGallery(continent, biome, page, size));
    }

    @PostMapping("/{id}/like")
    public ApiResult<Map<String, Object>> like(@PathVariable Long id) {
        return ApiResult.ok(postcardService.like(id));
    }
}

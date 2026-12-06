package com.wandersphere.controller;

import com.wandersphere.common.ApiResult;
import com.wandersphere.config.AuthUser;
import com.wandersphere.service.FootprintService;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@Tag(name = "个人足迹")
@RestController
@RequestMapping("/api/footprints")
public class FootprintController {

    private final FootprintService footprintService;

    public FootprintController(FootprintService footprintService) {
        this.footprintService = footprintService;
    }

    public record UpsertFootprintReq(Long placeId, String landmarkCode, String preferredStyle, String note) {}
    public record SyncReq(List<Map<String, Object>> items) {}

    @GetMapping
    public ApiResult<List<Map<String, Object>>> list(@AuthenticationPrincipal AuthUser user) {
        return ApiResult.ok(footprintService.listByUser(user.id()));
    }

    @PostMapping
    public ApiResult<Map<String, Object>> upsert(
            @AuthenticationPrincipal AuthUser user,
            @RequestBody UpsertFootprintReq req
    ) {
        return ApiResult.ok(footprintService.upsert(user.id(), req.placeId(), req.landmarkCode(), req.preferredStyle(), req.note()));
    }

    @PostMapping("/sync")
    public ApiResult<Map<String, Object>> sync(
            @AuthenticationPrincipal AuthUser user,
            @RequestBody SyncReq req
    ) {
        int count = footprintService.syncGuestFootprints(user.id(), req.items());
        return ApiResult.ok(Map.of("synced", count, "footprints", footprintService.listByUser(user.id())));
    }

    @DeleteMapping("/{placeId}")
    public ApiResult<Void> delete(
            @AuthenticationPrincipal AuthUser user,
            @PathVariable String placeId
    ) {
        footprintService.delete(user.id(), placeId);
        return ApiResult.ok();
    }

    @GetMapping("/stats")
    public ApiResult<Map<String, Object>> stats(@AuthenticationPrincipal AuthUser user) {
        return ApiResult.ok(footprintService.stats(user.id()));
    }
}

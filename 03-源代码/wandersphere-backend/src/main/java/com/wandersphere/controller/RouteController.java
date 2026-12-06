package com.wandersphere.controller;

import com.wandersphere.common.ApiResult;
import com.wandersphere.common.GeoUtil;
import com.wandersphere.config.AuthUser;
import com.wandersphere.service.RouteService;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@Tag(name = "漫游航线")
@RestController
@RequestMapping("/api/routes")
public class RouteController {

    private final RouteService routeService;

    public RouteController(RouteService routeService) {
        this.routeService = routeService;
    }

    public record SaveRouteReq(String title, String description, String themeTag, Integer daysEst, List<Map<String, Object>> stops) {}
    public record OptimizeReq(List<GeoUtil.GeoStopInput> stops) {}

    @GetMapping
    public ApiResult<List<Map<String, Object>>> listMine(@AuthenticationPrincipal AuthUser user) {
        return ApiResult.ok(routeService.listUserRoutes(user.id()));
    }

    @GetMapping("/official")
    public ApiResult<List<Map<String, Object>>> listOfficial() {
        return ApiResult.ok(routeService.listOfficialRoutes());
    }

    @PostMapping
    public ApiResult<Map<String, Object>> create(
            @AuthenticationPrincipal AuthUser user,
            @RequestBody SaveRouteReq req
    ) {
        return ApiResult.ok(routeService.createOrUpdateRoute(
                null, user.id(), false, req.title(), req.description(), req.themeTag(), req.daysEst(), req.stops()
        ));
    }

    @PutMapping("/{id}")
    public ApiResult<Map<String, Object>> update(
            @AuthenticationPrincipal AuthUser user,
            @PathVariable Long id,
            @RequestBody SaveRouteReq req
    ) {
        return ApiResult.ok(routeService.createOrUpdateRoute(
                id, user.id(), false, req.title(), req.description(), req.themeTag(), req.daysEst(), req.stops()
        ));
    }

    @DeleteMapping("/{id}")
    public ApiResult<Void> delete(@AuthenticationPrincipal AuthUser user, @PathVariable Long id) {
        routeService.deleteUserRoute(user.id(), id);
        return ApiResult.ok();
    }

    @PostMapping("/optimize")
    public ApiResult<GeoUtil.OptimizedRouteResult> optimize(@RequestBody OptimizeReq req) {
        return ApiResult.ok(routeService.optimize(req.stops()));
    }
}

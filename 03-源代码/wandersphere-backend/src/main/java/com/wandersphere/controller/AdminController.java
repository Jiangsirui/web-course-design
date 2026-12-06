package com.wandersphere.controller;

import com.wandersphere.common.ApiResult;
import com.wandersphere.service.AdminService;
import com.wandersphere.service.PostcardService;
import com.wandersphere.service.RouteService;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@Tag(name = "策展管理后台")
@RestController
@RequestMapping("/api/admin")
public class AdminController {

    private final PostcardService postcardService;
    private final RouteService routeService;
    private final AdminService adminService;

    public AdminController(PostcardService postcardService, RouteService routeService, AdminService adminService) {
        this.postcardService = postcardService;
        this.routeService = routeService;
        this.adminService = adminService;
    }

    public record AuditReq(String status, String remark) {}
    public record OfficialRouteReq(Long id, String title, String description, String themeTag, Integer daysEst, List<Map<String, Object>> stops) {}

    @GetMapping("/postcards/pending")
    public ApiResult<List<Map<String, Object>>> pendingPostcards() {
        return ApiResult.ok(postcardService.listPending());
    }

    @PatchMapping("/postcards/{id}/audit")
    public ApiResult<Map<String, Object>> auditPostcard(@PathVariable Long id, @RequestBody AuditReq req) {
        return ApiResult.ok(postcardService.audit(id, req.status(), req.remark()));
    }

    @PostMapping("/routes/official")
    public ApiResult<Map<String, Object>> saveOfficialRoute(@RequestBody OfficialRouteReq req) {
        return ApiResult.ok(routeService.createOrUpdateRoute(
                req.id(), 0L, true, req.title(), req.description(), req.themeTag(), req.daysEst(), req.stops()
        ));
    }

    @GetMapping("/stats/overview")
    public ApiResult<Map<String, Object>> overviewStats() {
        return ApiResult.ok(adminService.overviewStats());
    }
}

package com.wandersphere.controller;

import com.wandersphere.common.ApiResult;
import com.wandersphere.config.AuthUser;
import com.wandersphere.service.AuthService;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@Tag(name = "账号认证")
@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    public record RegisterReq(@NotBlank String username, @NotBlank String password, String nickname) {}
    public record LoginReq(@NotBlank String username, @NotBlank String password) {}

    @PostMapping("/register")
    public ApiResult<Map<String, Object>> register(@Valid @RequestBody RegisterReq req) {
        return ApiResult.ok(authService.register(req.username(), req.password(), req.nickname()));
    }

    @PostMapping("/login")
    public ApiResult<Map<String, Object>> login(@Valid @RequestBody LoginReq req) {
        return ApiResult.ok(authService.login(req.username(), req.password()));
    }

    @GetMapping("/me")
    public ApiResult<Map<String, Object>> me(@AuthenticationPrincipal AuthUser user) {
        return ApiResult.ok(authService.getProfile(user.id()));
    }
}

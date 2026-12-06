package com.wandersphere.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.wandersphere.common.BizException;
import com.wandersphere.common.CacheService;
import com.wandersphere.config.JwtUtil;
import com.wandersphere.mapper.WsUserMapper;
import com.wandersphere.model.entity.WsUser;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.LinkedHashMap;
import java.util.Map;

@Service
public class AuthService {

    private final WsUserMapper userMapper;
    private final PasswordEncoder passwordEncoder;
    private final JwtUtil jwtUtil;
    private final CacheService cacheService;

    @Value("${wandersphere.ai.default-daily-quota:20}")
    private int defaultDailyQuota;

    public AuthService(
            WsUserMapper userMapper,
            PasswordEncoder passwordEncoder,
            JwtUtil jwtUtil,
            CacheService cacheService
    ) {
        this.userMapper = userMapper;
        this.passwordEncoder = passwordEncoder;
        this.jwtUtil = jwtUtil;
        this.cacheService = cacheService;
    }

    public Map<String, Object> register(String username, String password, String nickname) {
        String cleanUser = username == null ? "" : username.trim();
        if (cleanUser.length() < 3 || cleanUser.length() > 32) {
            throw BizException.badRequest("用户名长度需在 3~32 位之间");
        }
        if (password == null || password.length() < 6) {
            throw BizException.badRequest("密码长度至少为 6 位");
        }
        Long exists = userMapper.selectCount(new LambdaQueryWrapper<WsUser>().eq(WsUser::getUsername, cleanUser));
        if (exists != null && exists > 0) {
            throw BizException.badRequest("该用户名已被注册");
        }

        WsUser user = new WsUser();
        user.setUsername(cleanUser);
        user.setPasswordHash(passwordEncoder.encode(password));
        user.setNickname(nickname == null || nickname.isBlank() ? cleanUser : nickname.trim());
        user.setAvatarUrl("");
        user.setRole("USER");
        user.setDailyAiQuota(defaultDailyQuota);
        user.setCreatedAt(LocalDateTime.now());
        userMapper.insert(user);

        return buildAuthPayload(user);
    }

    public Map<String, Object> login(String username, String password) {
        WsUser user = userMapper.selectOne(
                new LambdaQueryWrapper<WsUser>().eq(WsUser::getUsername, username == null ? "" : username.trim())
        );
        if (user == null || !passwordEncoder.matches(password == null ? "" : password, user.getPasswordHash())) {
            throw BizException.unauthorized("用户名或密码错误");
        }
        return buildAuthPayload(user);
    }

    public Map<String, Object> getProfile(Long userId) {
        WsUser user = userMapper.selectById(userId);
        if (user == null) {
            throw BizException.unauthorized("用户不存在或已失效");
        }
        return toUserView(user);
    }

    public int getRemainingAiQuota(WsUser user) {
        String today = LocalDate.now().format(DateTimeFormatter.BASIC_ISO_DATE);
        long used = cacheService.getLong("ws:quota:ai:" + user.getId() + ":" + today);
        int limit = user.getDailyAiQuota() != null ? user.getDailyAiQuota() : defaultDailyQuota;
        return Math.max(0, (int) (limit - used));
    }

    private Map<String, Object> buildAuthPayload(WsUser user) {
        String token = jwtUtil.generateToken(user.getId(), user.getUsername(), user.getRole());
        Map<String, Object> res = new LinkedHashMap<>();
        res.put("token", token);
        res.put("user", toUserView(user));
        return res;
    }

    private Map<String, Object> toUserView(WsUser user) {
        Map<String, Object> u = new LinkedHashMap<>();
        u.put("id", user.getId());
        u.put("username", user.getUsername());
        u.put("nickname", user.getNickname());
        u.put("avatarUrl", user.getAvatarUrl() == null ? "" : user.getAvatarUrl());
        u.put("role", user.getRole());
        u.put("dailyAiQuota", user.getDailyAiQuota());
        u.put("remainingAiQuota", getRemainingAiQuota(user));
        return u;
    }
}

package com.wandersphere.config;

public record AuthUser(Long id, String username, String role) {
    public boolean isAdmin() {
        return "ADMIN".equalsIgnoreCase(role);
    }
}

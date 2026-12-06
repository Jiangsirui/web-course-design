-- WanderSphere（漫游星球）MySQL 8.0 物理建表脚本（同时完全兼容 H2 MODE=MySQL）
-- 共 7 张核心业务表，与《整体架构与前后端设计方案》一一对应

CREATE TABLE IF NOT EXISTS ws_user (
    id              BIGINT PRIMARY KEY AUTO_INCREMENT,
    username        VARCHAR(32)  NOT NULL,
    password_hash   VARCHAR(100) NOT NULL,
    nickname        VARCHAR(40)  NOT NULL,
    avatar_url      VARCHAR(255) NOT NULL DEFAULT '',
    role            VARCHAR(16)  NOT NULL DEFAULT 'USER',
    daily_ai_quota  INT          NOT NULL DEFAULT 20,
    created_at      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_ws_user_username (username)
);

CREATE TABLE IF NOT EXISTS ws_place_node (
    id              BIGINT PRIMARY KEY AUTO_INCREMENT,
    grid_key        VARCHAR(24)   NOT NULL,
    landmark_code   VARCHAR(48)   NULL,
    name            VARCHAR(80)   NOT NULL,
    en_name         VARCHAR(100)  NOT NULL DEFAULT '',
    country         VARCHAR(80)   NOT NULL DEFAULT '',
    continent       VARCHAR(32)   NOT NULL DEFAULT '全球探索',
    lat             DECIMAL(9, 6) NOT NULL,
    lng             DECIMAL(9, 6) NOT NULL,
    elevation       INT           NOT NULL DEFAULT 0,
    geo_type        VARCHAR(16)   NOT NULL DEFAULT 'LAND',
    biome           VARCHAR(24)   NOT NULL DEFAULT 'forest',
    audio_type      VARCHAR(24)   NOT NULL DEFAULT 'ocean',
    rarity          VARCHAR(8)    NOT NULL DEFAULT 'R',
    best_months     VARCHAR(64)   NOT NULL DEFAULT '',
    tagline         VARCHAR(160)  NOT NULL DEFAULT '',
    is_flagship     TINYINT       NOT NULL DEFAULT 0,
    artworks_json   TEXT          NULL,
    climate_json    TEXT          NULL,
    lore_json       TEXT          NULL,
    tags_json       TEXT          NULL,
    created_at      DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_ws_place_grid (grid_key),
    UNIQUE KEY uk_ws_place_code (landmark_code),
    INDEX idx_ws_place_flagship_continent (is_flagship, continent),
    INDEX idx_ws_place_biome (biome)
);

CREATE TABLE IF NOT EXISTS ws_footprint (
    id              BIGINT PRIMARY KEY AUTO_INCREMENT,
    user_id         BIGINT       NOT NULL,
    place_id        BIGINT       NOT NULL,
    preferred_style VARCHAR(24)  NOT NULL DEFAULT 'watercolor',
    note            VARCHAR(500) NOT NULL DEFAULT '',
    lit_at          DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_ws_footprint_user_place (user_id, place_id),
    INDEX idx_ws_footprint_user_lit (user_id, lit_at)
);

CREATE TABLE IF NOT EXISTS ws_postcard (
    id              BIGINT PRIMARY KEY AUTO_INCREMENT,
    user_id         BIGINT       NOT NULL,
    place_id        BIGINT       NOT NULL,
    style           VARCHAR(24)  NOT NULL DEFAULT 'watercolor',
    artwork_url     VARCHAR(255) NOT NULL,
    message         VARCHAR(300) NOT NULL,
    stamp_json      TEXT         NOT NULL,
    is_public       TINYINT      NOT NULL DEFAULT 0,
    audit_status    VARCHAR(16)  NOT NULL DEFAULT 'DRAFT',
    audit_remark    VARCHAR(120) NOT NULL DEFAULT '',
    like_count      INT          NOT NULL DEFAULT 0,
    created_at      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_ws_postcard_gallery (is_public, audit_status, created_at),
    INDEX idx_ws_postcard_user_time (user_id, created_at)
);

CREATE TABLE IF NOT EXISTS ws_route (
    id              BIGINT PRIMARY KEY AUTO_INCREMENT,
    user_id         BIGINT       NOT NULL DEFAULT 0,
    title           VARCHAR(80)  NOT NULL,
    description     VARCHAR(300) NOT NULL DEFAULT '',
    is_official     TINYINT      NOT NULL DEFAULT 0,
    theme_tag       VARCHAR(32)  NOT NULL DEFAULT '',
    total_km        INT          NOT NULL DEFAULT 0,
    days_est        INT          NOT NULL DEFAULT 1,
    created_at      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_ws_route_user_official (user_id, is_official)
);

CREATE TABLE IF NOT EXISTS ws_route_stop (
    id              BIGINT PRIMARY KEY AUTO_INCREMENT,
    route_id        BIGINT       NOT NULL,
    place_id        BIGINT       NOT NULL,
    stop_order      INT          NOT NULL,
    stay_days       INT          NOT NULL DEFAULT 1,
    segment_km      INT          NOT NULL DEFAULT 0,
    remark          VARCHAR(160) NOT NULL DEFAULT '',
    INDEX idx_ws_route_stop_order (route_id, stop_order)
);

CREATE TABLE IF NOT EXISTS ws_ai_chat_log (
    id              BIGINT PRIMARY KEY AUTO_INCREMENT,
    user_id         BIGINT       NOT NULL DEFAULT 0,
    place_id        BIGINT       NOT NULL,
    scene           VARCHAR(16)  NOT NULL,
    question        VARCHAR(300) NOT NULL DEFAULT '',
    status          VARCHAR(16)  NOT NULL,
    latency_ms      INT          NOT NULL DEFAULT 0,
    created_at      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_ws_ai_log_created_scene (created_at, scene)
);

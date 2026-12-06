package com.wandersphere.model.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;

import java.time.LocalDateTime;

@TableName("ws_footprint")
public class WsFootprint {
    @TableId(type = IdType.AUTO)
    private Long id;
    private Long userId;
    private Long placeId;
    private String preferredStyle;
    private String note;
    private LocalDateTime litAt;

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public Long getUserId() { return userId; }
    public void setUserId(Long userId) { this.userId = userId; }
    public Long getPlaceId() { return placeId; }
    public void setPlaceId(Long placeId) { this.placeId = placeId; }
    public String getPreferredStyle() { return preferredStyle; }
    public void setPreferredStyle(String preferredStyle) { this.preferredStyle = preferredStyle; }
    public String getNote() { return note; }
    public void setNote(String note) { this.note = note; }
    public LocalDateTime getLitAt() { return litAt; }
    public void setLitAt(LocalDateTime litAt) { this.litAt = litAt; }
}

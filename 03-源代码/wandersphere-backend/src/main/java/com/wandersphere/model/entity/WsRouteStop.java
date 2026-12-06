package com.wandersphere.model.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;

@TableName("ws_route_stop")
public class WsRouteStop {
    @TableId(type = IdType.AUTO)
    private Long id;
    private Long routeId;
    private Long placeId;
    private Integer stopOrder;
    private Integer stayDays;
    private Integer segmentKm;
    private String remark;

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public Long getRouteId() { return routeId; }
    public void setRouteId(Long routeId) { this.routeId = routeId; }
    public Long getPlaceId() { return placeId; }
    public void setPlaceId(Long placeId) { this.placeId = placeId; }
    public Integer getStopOrder() { return stopOrder; }
    public void setStopOrder(Integer stopOrder) { this.stopOrder = stopOrder; }
    public Integer getStayDays() { return stayDays; }
    public void setStayDays(Integer stayDays) { this.stayDays = stayDays; }
    public Integer getSegmentKm() { return segmentKm; }
    public void setSegmentKm(Integer segmentKm) { this.segmentKm = segmentKm; }
    public String getRemark() { return remark; }
    public void setRemark(String remark) { this.remark = remark; }
}

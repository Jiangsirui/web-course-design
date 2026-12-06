package com.wandersphere.model.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@TableName("ws_place_node")
public class WsPlaceNode {
    @TableId(type = IdType.AUTO)
    private Long id;
    private String gridKey;
    private String landmarkCode;
    private String name;
    private String enName;
    private String country;
    private String continent;
    private BigDecimal lat;
    private BigDecimal lng;
    private Integer elevation;
    private String geoType;
    private String biome;
    private String audioType;
    private String rarity;
    private String bestMonths;
    private String tagline;
    private Integer isFlagship;
    private String artworksJson;
    private String climateJson;
    private String loreJson;
    private String tagsJson;
    private LocalDateTime createdAt;

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getGridKey() { return gridKey; }
    public void setGridKey(String gridKey) { this.gridKey = gridKey; }
    public String getLandmarkCode() { return landmarkCode; }
    public void setLandmarkCode(String landmarkCode) { this.landmarkCode = landmarkCode; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getEnName() { return enName; }
    public void setEnName(String enName) { this.enName = enName; }
    public String getCountry() { return country; }
    public void setCountry(String country) { this.country = country; }
    public String getContinent() { return continent; }
    public void setContinent(String continent) { this.continent = continent; }
    public BigDecimal getLat() { return lat; }
    public void setLat(BigDecimal lat) { this.lat = lat; }
    public BigDecimal getLng() { return lng; }
    public void setLng(BigDecimal lng) { this.lng = lng; }
    public Integer getElevation() { return elevation; }
    public void setElevation(Integer elevation) { this.elevation = elevation; }
    public String getGeoType() { return geoType; }
    public void setGeoType(String geoType) { this.geoType = geoType; }
    public String getBiome() { return biome; }
    public void setBiome(String biome) { this.biome = biome; }
    public String getAudioType() { return audioType; }
    public void setAudioType(String audioType) { this.audioType = audioType; }
    public String getRarity() { return rarity; }
    public void setRarity(String rarity) { this.rarity = rarity; }
    public String getBestMonths() { return bestMonths; }
    public void setBestMonths(String bestMonths) { this.bestMonths = bestMonths; }
    public String getTagline() { return tagline; }
    public void setTagline(String tagline) { this.tagline = tagline; }
    public Integer getIsFlagship() { return isFlagship; }
    public void setIsFlagship(Integer isFlagship) { this.isFlagship = isFlagship; }
    public String getArtworksJson() { return artworksJson; }
    public void setArtworksJson(String artworksJson) { this.artworksJson = artworksJson; }
    public String getClimateJson() { return climateJson; }
    public void setClimateJson(String climateJson) { this.climateJson = climateJson; }
    public String getLoreJson() { return loreJson; }
    public void setLoreJson(String loreJson) { this.loreJson = loreJson; }
    public String getTagsJson() { return tagsJson; }
    public void setTagsJson(String tagsJson) { this.tagsJson = tagsJson; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }
}

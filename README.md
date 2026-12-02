# WanderSphere（漫游星球）

Web 课程设计项目仓库 ｜ 申报人：蒋思睿 ｜ 学号：`2024337621116` ｜ 班级：24软件工程1班

## 项目简介

WanderSphere 是一个基于 3D 交互地球的全球风物探索与旅行规划 Web 应用。用户点击 3D 地球任意经纬度坐标，可获取当地地理归属、海拔、实时天气、四季气候曲线与文本大模型流式风物解读；结合预置多风格地貌插画可制作带经纬天气邮戳的双面明信片，并支持多点球面顺路航线规划与个人足迹记录。

## 阶段目录导航

| 阶段目录 | 状态 | 内容与入口 |
| :--- | :---: | :--- |
| `01-选题申报/` | 已提交 | 第一阶段选题申报文档：[《课程设计选题设计文档.pdf》](./01-选题申报/课程设计选题设计文档.pdf) |
| `02-系统设计/` | 已提交 | 前后端架构、数据库与接口设计：[《整体架构与前后端设计方案.md》](./02-系统设计/整体架构与前后端设计方案.md) |
| `03-源代码/` | 开发中 | `wandersphere-frontend`（Vue 3 前端工程）与 `wandersphere-backend`（Spring Boot 3 后端工程） |
| `04-测试与总结/` | 待提交 | 测试报告、部署说明与课程设计总结 |

## 技术栈

- **前端**：Vue 3 (`<script setup>`)、Vite 6、Pinia、Vue Router 4、Three.js、GSAP 3、ECharts 5、Web Audio API、自定义 CSS 主题（后台按需使用 Element Plus）
- **后端**：Spring Boot 3.3 (JDK 17)、MyBatis-Plus 3.5、Spring Security + JWT、SSE 流式推送、OpenAI 兼容文本大模型接口
- **存储与外部服务**：MySQL 8.0、Redis 7.2、Nominatim 逆地理编码、Open-Meteo 气象高程接口、Nginx + Docker Compose

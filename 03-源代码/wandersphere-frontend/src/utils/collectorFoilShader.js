/**
 * Shared Museum-Grade Physically-Based Collector Card Shader (Unified Aesthetic, 3 Distinct Materials!)
 *
 * - R   (tier 0): Sleek Glossy Laminated Collector PVC / Acrylic Card (精美覆膜塑料卡)
 *                 Mirror-smooth clear PET clearcoat glaze, crisp twin studio softbox window glare,
 *                 strong dielectric Fresnel gloss sheen, satin-chrome hairline rim — ZERO rainbow / ZERO motion.
 *
 * - SR  (tier 1): Pure Multi-Layer Holographic Laser Foil Card (典藏级多层激光镭射卡)
 *                 Full cold-foil cardstock + deep Pokémon SAR topographic fingerprint normal grooves
 *                 + vivid electric cyan/sapphire/violet liquid diffraction + 3D winking starlight crystals
 *                 + sculpted 3D-embossed aurora-platinum filigree (tilt-driven physical foil, zero auto-gimmicks).
 *
 * - SSR (tier 2): 24K Sovereign Dynamic Holographic Masterpiece (24K 鎏金动态镭射 + 一卡一策传说动态封面)
 *                 Honor-of-Kings Legendary Skin 60fps craft:
 *                 1) Pixel-accurate Dual-Phase Flow-Map Advection (`uFlowMap`) making ACTUAL painted clouds,
 *                    rivers, ocean surf, lakes & salt-flat reflections flow seamlessly with ZERO mountain/building bleed!
 *                 2) 5 hand-crafted per-card living elemental scenes (`uSceneId = 1..5`):
 *                    - 1 (桂林阳朔漓江): Flowing Li River + bamboo raft wake + drifting Karst mountain mist + valley dawn sunbeams + river fireflies
 *                    - 2 (冰岛维克黑沙滩): Dancing emerald-cyan-violet Aurora Borealis curtains + rolling Atlantic surf + Nordic snow flurries + warm church glow
 *                    - 3 (秘鲁马丘比丘): Drifting Andean sky clouds + billowing mountain cloud-sea + Inca Sun-God golden cathedral rays + sacred rising sun-motes
 *                    - 4 (玻利维亚乌尤尼盐沼): Synchronized sky & mirror cloud drift + expanding concentric liquid-mirror ripples + diamond salt-crystal sparkles
 *                    - 5 (富士山河口湖晨樱): 3D-tumbling watercolor pink sakura petals + Lake Kawaguchiko shimmering reflection ripples + rose-gold dawn beams
 *                 3) Refined, energy-conserving 24K Gold Superfractor + SAR laser iridescence + sleek twin 24K liquid-gold
 *                    glints gliding smoothly along the sculpted outer filigree frame.
 */
export const COLLECTOR_FOIL_FRAGMENT_BODY = /* glsl */ `
  uniform sampler2D uAlbedo;
  uniform sampler2D uFoilMask;
  uniform sampler2D uFlowMap;  // RG: flow velocity (-1..1), B: water mask, A: sky/cloud mask
  uniform float uRarityTier;   // 0.0 = R (Glossy Plastic), 1.0 = SR (Laser Foil), 2.0 = SSR (Bespoke Dynamic Laser)
  uniform float uSceneId;      // 1=Guilin, 2=Iceland, 3=MachuPicchu, 4=Uyuni, 5=MountFuji
  uniform float uHoloStrength; // Calibrated per-tier multiplier
  uniform float uOpacity;
  uniform float uTime;
  uniform vec2 uTilt;          // Physical card tilt in radians (rx, ry)
  uniform vec2 uLightPos;      // Normalized studio lamp hotspot (0..1, 0..1)
  uniform float uHyp;          // Interactive excitation (0..1)

  varying vec2 vUv;
  varying vec3 vNormalView;
  varying vec3 vViewPos;

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  vec3 hash32(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
    p3 += dot(p3, p3.yxz + 33.33);
    return fract((p3.xxy + p3.yzz) * p3.zyx);
  }

  float valueNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash12(i);
    float b = hash12(i + vec2(1.0, 0.0));
    float c = hash12(i + vec2(0.0, 1.0));
    float d = hash12(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  float fbm2(vec2 p) {
    float v = 0.55 * valueNoise(p);
    v += 0.35 * valueNoise(p * 2.07 + vec2(13.1, 7.7));
    return v;
  }

  float fbm3(vec2 p) {
    return fbm2(p);
  }

  float D_GGX(float NoH, float roughness) {
    float a = max(0.03, roughness * roughness);
    float a2 = a * a;
    float d = (NoH * NoH * (a2 - 1.0) + 1.0);
    return a2 / (3.14159265 * d * d + 1e-5);
  }

  vec3 thinFilmPrism(float phase) {
    vec3 c = 0.50 + 0.50 * cos(6.2831853 * (phase + vec3(0.00, 0.33, 0.67)));
    return pow(clamp(c, 0.0, 1.0), vec3(1.85));
  }

  vec3 acesFilm(vec3 x) {
    float a = 2.51;
    float b = 0.03;
    float c = 2.43;
    float d = 0.59;
    float e = 0.14;
    return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
  }

  vec3 sampleAlbedoLinear(vec2 p) {
    vec3 c = texture2D(uAlbedo, clamp(p, vec2(0.002), vec2(0.998))).rgb;
    #ifdef IS_THREEJS
      return c;
    #else
      return pow(max(c, vec3(0.0)), vec3(2.2));
    #endif
  }

  // Dual-Phase Seamless Flow-Map Advection (Honor-of-Kings / Live2D painting advection — zero seams or stretching!)
  vec3 sampleFlowAdvect(vec2 uv, vec2 vel, float speed, float strength, float t) {
    float p0 = fract(t * speed);
    float p1 = fract(t * speed + 0.5);
    float blend = abs(2.0 * p0 - 1.0);
    vec2 uv0 = uv - vel * (p0 - 0.5) * strength;
    vec2 uv1 = uv - vel * (p1 - 0.5) * strength;
    return mix(sampleAlbedoLinear(uv0), sampleAlbedoLinear(uv1), blend);
  }

  // Physical tactile etched foil grooves strictly for SR & SSR (R stays mirror-smooth non-laser laminated plastic!)
  // Takes precomputed warp so fbm3 executes ONCE per pixel instead of 3x (3x faster GPU fragment shader!)
  float sarHeightField(vec2 uv, float tier, float warp) {
    vec2 p = (uv - vec2(0.5, 0.44)) * vec2(1.0, 1.4);
    float dist = length(p);
    float ang = atan(p.y, p.x);

    if (tier < 1.5) {
      // SR: Deep Pokémon SAR tactile flowing topography + razor-crisp Prismatic Secret Rare 45-deg diamond micro-laser!
      float ridges = sin(dist * 102.0 + warp * 13.5) * 0.86;
      float diagA = sin((uv.x + uv.y) * 288.0 + warp * 1.4);
      float diagB = sin((uv.x - uv.y) * 288.0 - warp * 1.4);
      float prismDiamond = (diagA * diagB) * 0.36 + diagA * 0.18;
      return ridges + prismDiamond;
    } else {
      // SSR: Topps 1/1 Gold Superfractor spiral sunburst + sculpted concentric SAR topography + Starlight lattice!
      float spiral = sin(dist * 78.0 - ang * 5.0 + warp * 9.5) * 0.76;
      float sunGroove = sin(ang * 28.0 + dist * 12.0) * 0.34;
      float starLattice = (sin(uv.x * 260.0) * sin(uv.y * 360.0)) * 0.20;
      return spiral + sunGroove + starLattice;
    }
  }

  // True 3D Half-Vector Micro-Facet Diamond & Starlight Crystal Glints (strictly SR & SSR!)
  vec3 computeCrystalSparkles(vec2 uv, vec3 H, float tier, float specEnvelope) {
    if (tier < 0.5) return vec3(0.0);
    vec3 total = vec3(0.0);

    vec2 gridFine = vec2(128.0, 180.0);
    vec2 cellF = floor(uv * gridFine);
    vec2 localF = fract(uv * gridFine) - 0.5;
    vec3 rndF = hash32(cellF);
    vec3 facetNF = normalize(vec3((rndF.xy * 2.0 - 1.0) * 0.85, 0.72));
    float dotF = max(dot(facetNF, H), 0.0);
    float sparkF = pow(dotF, tier > 1.5 ? 26.0 : 25.0);
    float densityF = step(tier > 1.5 ? 0.44 : 0.46, rndF.z);
    if (sparkF * densityF > 0.004) {
      float dotMaskF = smoothstep(0.46, 0.08, length(localF));
      vec3 flakeColF = tier > 1.5
        ? mix(vec3(1.0, 0.97, 0.90), thinFilmPrism(rndF.x * 2.4 + H.x * 1.8), 0.58)
        : mix(vec3(0.76, 0.93, 1.0), thinFilmPrism(rndF.x * 2.6 + H.x * 2.1), 0.72);
      total += flakeColF * sparkF * dotMaskF * (tier > 1.5 ? (0.65 + 0.95 * specEnvelope) : (0.85 + 1.15 * specEnvelope));
    }

    vec2 gridStar = tier > 1.5 ? vec2(24.0, 34.0) : vec2(22.0, 30.0);
    vec2 cellS = floor(uv * gridStar);
    vec2 localS = fract(uv * gridStar) - 0.5;
    vec3 rndS = hash32(cellS + vec2(41.7, 19.3));
    float existsS = step(tier > 1.5 ? 0.48 : 0.52, rndS.z);

    vec3 facetNS = normalize(vec3((rndS.xy * 2.0 - 1.0) * 0.78, 0.78));
    float sparkS = pow(max(dot(facetNS, H), 0.0), tier > 1.5 ? 22.0 : 21.0);
    if (sparkS * existsS > 0.004) {
      vec2 offset = (rndS.xy - 0.5) * 0.52;
      vec2 d = localS - offset;
      float core = exp(-dot(d, d) * 195.0);
      float rayH = exp(-abs(d.y) * 46.0) * exp(-abs(d.x) * 6.2);
      float rayV = exp(-abs(d.x) * 46.0) * exp(-abs(d.y) * 6.2);
      float starShape = (core * 1.45 + (rayH + rayV) * 0.82) * smoothstep(0.45, 0.0, length(d));

      vec3 starCol = tier > 1.5
        ? mix(vec3(1.0, 0.95, 0.76), thinFilmPrism(rndS.z * 3.0 + H.x * 2.1), 0.36)
        : mix(vec3(0.74, 0.94, 1.0), thinFilmPrism(rndS.z * 3.2 + H.x * 2.3), 0.76);

      total += starCol * starShape * sparkS * (tier > 1.5 ? 2.10 : 2.75) * (0.60 + 0.95 * specEnvelope);
    }
    return total;
  }

  // Sculpted 3D-Tumbling Watercolor Sakura Petal Layer (for Mount Fuji SSR!)
  // Includes soft rose-watercolor rim so every petal reads crisp over BOTH pastel skies & snow!
  vec4 computeSakuraLayer(vec2 uv, float t, vec2 grid, float speedX, float speedY, float scaleMul, float seedOff) {
    vec2 drift = uv * grid + vec2(t * speedX + sin(uv.y * 3.8 + t * 0.9 + seedOff) * 0.44, t * speedY);
    vec2 cell = floor(drift);
    vec2 local = fract(drift) - 0.5;
    vec3 rnd = hash32(cell + vec2(seedOff * 13.7, seedOff * 7.3));
    float exists = step(0.42, rnd.z);
    if (exists < 0.5) return vec4(0.0);

    vec2 sway = vec2(sin(t * (1.35 + rnd.x * 1.1) + rnd.y * 6.28) * 0.18, cos(t * 1.0 + rnd.x * 6.28) * 0.11);
    vec2 d = (local - (rnd.xy - 0.5) * 0.40 - sway) / scaleMul;

    float ang = rnd.x * 6.28 + t * (1.15 + rnd.y * 1.45) * (rnd.z > 0.70 ? 1.0 : -1.0);
    float ca = cos(ang);
    float sa = sin(ang);
    vec2 rp = vec2(d.x * ca - d.y * sa, d.x * sa + d.y * ca);
    float tumble = 0.36 + 0.64 * abs(cos(t * (1.75 + rnd.x * 1.5) + rnd.y * 6.28));
    rp.x /= max(0.28, tumble);

    float notch = smoothstep(0.0, 0.12, rp.y) * exp(-abs(rp.x) * 22.0) * 0.06;
    vec2 q = vec2(rp.x * (1.30 - rp.y * 1.7), rp.y * 0.90 + notch);
    float r = length(q);
    float alpha = smoothstep(0.185, 0.125, r) * (0.78 + 0.22 * tumble);

    // Rich linear-space rose-pink sakura watercolor body + delicate deeper-rose ink rim!
    float rim = smoothstep(0.095, 0.155, r);
    vec3 innerCol = mix(vec3(0.95, 0.34, 0.50), vec3(1.0, 0.74, 0.82), smoothstep(0.01, 0.11, r));
    vec3 col = mix(innerCol, vec3(0.76, 0.22, 0.36), rim * 0.58);
    return vec4(col, alpha * 0.94);
  }

  // Sculpted Drifting Watercolor Bamboo Leaf Layer (for Guilin Li River SSR!)
  vec4 computeBambooLeafLayer(vec2 uv, float t, vec2 grid, float seedOff) {
    vec2 drift = uv * grid + vec2(t * 0.38 + sin(uv.y * 4.2 + t * 0.9) * 0.40, t * 0.28);
    vec2 cell = floor(drift);
    vec2 local = fract(drift) - 0.5;
    vec3 rnd = hash32(cell + vec2(seedOff * 17.1, seedOff * 9.3));
    float exists = step(0.64, rnd.z);
    if (exists < 0.5) return vec4(0.0);

    vec2 sway = vec2(sin(t * (1.2 + rnd.x) + rnd.y * 6.28) * 0.16, cos(t * 0.9 + rnd.x * 6.28) * 0.12);
    vec2 d = local - (rnd.xy - 0.5) * 0.42 - sway;
    float ang = rnd.x * 6.28 + t * (0.9 + rnd.y * 1.1);
    float ca = cos(ang);
    float sa = sin(ang);
    vec2 rp = vec2(d.x * ca - d.y * sa, d.x * sa + d.y * ca);
    // Slender pointed willow/bamboo leaf silhouette
    vec2 q = vec2(rp.x * 0.85, rp.y * 3.1);
    float r = length(q);
    float alpha = smoothstep(0.22, 0.14, r) * 0.86;
    vec3 col = mix(vec3(0.16, 0.42, 0.24), vec3(0.46, 0.68, 0.36), rnd.x);
    return vec4(col, alpha);
  }

  // Crisp Alpha-Blended Falling Nordic Snowflakes (for Iceland Vík SSR!)
  vec4 computeSnowflakeLayer(vec2 uv, float t, vec2 grid, vec2 vel, float threshold, float seed) {
    vec2 p = uv * grid + vec2(sin(uv.y * 5.0 + t * 1.1 + seed) * 0.32, 0.0) + vel * t;
    vec2 cell = floor(p);
    vec2 local = fract(p) - 0.5;
    vec3 rnd = hash32(cell + vec2(seed * 23.1, seed * 13.7));
    float exists = step(threshold, rnd.z);
    if (exists < 0.5) return vec4(0.0);
    vec2 d = local - (rnd.xy - 0.5) * 0.52;
    float r = length(d);
    float a = smoothstep(0.12, 0.04, r) * (0.65 + 0.35 * sin(t * 2.5 + rnd.x * 6.28));
    return vec4(vec3(0.95, 0.98, 1.0), a * 0.88);
  }

  // Rising Organic Atmospheric Motes (fireflies / Inca golden pollen / twilight starlight / Nordic snow!)
  vec3 computeAtmosphericMotes(vec2 uv, float t, vec2 grid, vec2 vel, vec3 colA, vec3 colB, float threshold, float sizeK, float seed) {
    vec2 p = uv * grid + vec2(sin(uv.y * 4.5 + t * 0.95 + seed) * 0.38, 0.0) + vel * t;
    vec2 cell = floor(p);
    vec2 local = fract(p) - 0.5;
    vec3 rnd = hash32(cell + vec2(seed * 19.3, seed * 11.7));
    float exists = step(threshold, rnd.z);
    vec2 off = (rnd.xy - 0.5) * 0.52 + vec2(sin(t * (1.4 + rnd.x) + rnd.y * 6.28) * 0.14, cos(t * 1.1 + rnd.x * 6.28) * 0.08);
    vec2 d = local - off;
    float pulse = 0.48 + 0.52 * sin(t * (2.4 + rnd.y * 2.4) + rnd.x * 6.2831);
    float core = exp(-dot(d, d) * sizeK);
    float halo = exp(-dot(d, d) * (sizeK * 0.18)) * 0.36;
    return mix(colA, colB, rnd.x) * (core + halo) * pulse * exists;
  }

  void main() {
    vec2 uv = vUv;
    vec3 mask = texture2D(uFoilMask, uv).rgb;
    float foilMetal = mask.r;   // 1.0 = hot-stamped metallic filigree/rim; 0.0 on R plastic art!
    float foilZone = mask.g;    // SAR / Superfractor foil modulation mask
    float embossH = mask.b;     // raised 3D metallic emboss height field

    float isFiligree = smoothstep(uRarityTier < 0.5 ? 0.36 : 0.62, uRarityTier < 0.5 ? 0.68 : 0.92, foilMetal);
    float edgeDist = min(min(uv.x, 1.0 - uv.x), min(uv.y, 1.0 - uv.y));
    float innerArtMask = smoothstep(0.030, 0.078, edgeDist) * (1.0 - isFiligree);

    // 1. TRUE 3D RAISED EMBOSS NORMAL FROM HOT-STAMPED FILIGREE HEIGHT FIELD (2-tap forward diff, skipped inside flat inner art!)
    vec3 embossNormal = vec3(0.0);
    if (isFiligree > 0.01 || embossH > 0.004 || edgeDist < 0.095) {
      vec2 texel = vec2(1.0 / 720.0, 1.0 / 1008.0) * 1.6;
      float hR = texture2D(uFoilMask, uv + vec2(texel.x, 0.0)).b;
      float hU = texture2D(uFoilMask, uv + vec2(0.0, texel.y)).b;
      float eScale = uRarityTier < 0.5 ? 0.82 : 1.68;
      embossNormal = vec3((embossH - hR) * eScale, (embossH - hU) * eScale, 0.0);
    }

    vec3 baseN = normalize(vNormalView);
    vec3 N_smooth = normalize(baseN + embossNormal * 0.60);
    vec3 V = normalize(vViewPos);
    vec3 R_smooth = reflect(-V, N_smooth);

    // CALIBRATED 3-LIGHT PHOTOGRAPHY STUDIO RIG
    vec2 lampOffset = (uLightPos - vec2(0.5)) * 2.2;
    vec3 L_key = normalize(vec3(lampOffset.x - uTilt.y * 1.75, -lampOffset.y + uTilt.x * 1.65 + 0.24, 1.15));
    vec3 L_rim = normalize(vec3(-lampOffset.x * 0.85 + 0.58, 0.42 - uTilt.x * 0.9, 0.72));
    vec3 H_key = normalize(L_key + V);
    vec3 H_rim = normalize(L_rim + V);

    float NoV_smooth = max(dot(N_smooth, V), 0.001);
    float NoL_smooth = max(dot(N_smooth, L_key), 0.0);
    float NoH_smooth = max(dot(N_smooth, H_key), 0.0);
    float NoH_rim_s = max(dot(N_smooth, H_rim), 0.0);

    // =========================================================================
    // PATH A: R TIER — BURNISHED BRONZE BASE + SLEEK GLOSSY LAMINATED PVC PLASTIC CARD!
    // Mirror-smooth transparent PET clearcoat, crisp twin softbox glare, warm bronze bevel — ZERO rainbow!
    // =========================================================================
    if (uRarityTier < 0.5) {
      vec3 baseR = sampleAlbedoLinear(uv);

      // Subtle warm antique-bronze gallery base tone harmonizing print with sculpted bronze frame!
      vec3 bronzeGraded = baseR * vec3(1.03, 0.96, 0.87);
      vec3 printLit = bronzeGraded * (0.85 + 0.16 * NoL_smooth);

      // Authentic glossy PET/PVC dielectric clearcoat reflections (mirror-smooth, crisp softbox panes!)
      float fresnelPVC = 0.042 + 0.34 * pow(1.0 - NoV_smooth, 4.0);
      float plasticSpec = min(0.26, D_GGX(NoH_smooth, 0.135) * 0.015);

      float winCoordR = uv.x * 0.88 + uv.y * 0.38 - R_smooth.x * 0.62 - lampOffset.x * 0.36;
      float pane1R = smoothstep(0.32, 0.34, winCoordR) * (1.0 - smoothstep(0.45, 0.47, winCoordR)) * 0.20;
      float pane2R = smoothstep(0.50, 0.515, winCoordR) * (1.0 - smoothstep(0.55, 0.565, winCoordR)) * 0.11;
      float diagonalGloss = exp(-pow(((uv.x - 0.5) * 0.78 + (uv.y - 0.5) * 0.52 - lampOffset.x * 0.46 + uTilt.y * 0.82) * 3.1, 2.0)) * 0.11;
      float pvcGlaze = (pane1R + pane2R) * smoothstep(0.05, 0.82, uv.y) * (0.68 + 0.32 * uHyp) + diagonalGloss;

      // Rich warm burnished bronze-copper metallic sheen strictly on the outer bronze base frame & diamonds!
      float borderSpec = min(0.62, D_GGX(NoH_smooth, 0.16) * 0.056) + min(0.36, D_GGX(NoH_rim_s, 0.22) * 0.038);
      vec3 bronzeTrim = vec3(0.96, 0.62, 0.34) * borderSpec * isFiligree * 0.95;

      // Smooth molded glossy PVC beveled card rim highlight with subtle copper warmth
      float rimMaskR = 1.0 - smoothstep(0.004, 0.020, edgeDist);
      vec3 moldedEdge = vec3(0.95, 0.72, 0.52) * rimMaskR * (0.16 + 0.28 * fresnelPVC + 0.16 * NoL_smooth);

      vec3 colorR = printLit + vec3(1.0, 0.97, 0.93) * (pvcGlaze + plasticSpec + fresnelPVC * 0.16) + bronzeTrim + moldedEdge;

      #ifdef IS_THREEJS
        gl_FragColor = vec4(colorR, uOpacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      #else
        vec3 mappedR = acesFilm(colorR * 1.04);
        vec3 srgbR = pow(max(mappedR, vec3(0.0)), vec3(1.0 / 2.2));
        gl_FragColor = vec4(srgbR, uOpacity);
      #endif
      return;
    }

    // =========================================================================
    // PATH B (SR: LASER FOIL) & PATH C (SSR: BESPOKE 60FPS DYNAMIC + 24K LASER!)
    // =========================================================================
    vec3 base = sampleAlbedoLinear(uv);
    vec4 flowTex = vec4(0.5, 0.5, 0.0, 0.0);
    float waterMask = 0.0;
    float skyMask = 0.0;
    vec2 flowVel = vec2(0.0);

    // SSR BESPOKE PER-CARD LIVE PAINTING ADVECTION (Rivers, Lakes, Surf, Salt-Mirror & Drifting Clouds!)
    vec3 bespokeAdditive = vec3(0.0);
    vec3 bespokeOverlayColor = vec3(0.0);
    float bespokeOverlayAlpha = 0.0;
    float bespokeSkyContrast = 0.0;

    if (uRarityTier > 1.5 && uSceneId > 0.5) {
      flowTex = texture2D(uFlowMap, uv);
      flowVel = flowTex.rg * 2.0 - 1.0;
      waterMask = flowTex.b * innerArtMask;
      skyMask = flowTex.a * innerArtMask;

      // Subtle living 2.5D breathing parallax strictly on inner art (border stays 100% locked!)
      vec2 breathUv = uv;
      float bZoom = 1.0 + 0.0085 * sin(uTime * 0.78);
      vec2 parallaxUv = (uv - 0.5) / bZoom + 0.5 + vec2(uTilt.y * 0.010, -uTilt.x * 0.010);
      breathUv = mix(uv, parallaxUv, innerArtMask * 0.85);

      // Start from crisp breathing painting
      base = sampleAlbedoLinear(breathUv);

      // 1) REAL FLOWING WATERCOLOR CLOUDS (Dual-Phase Flow-Map Advection strictly in skyMask!)
      if (skyMask > 0.01) {
        vec3 advSky = sampleFlowAdvect(breathUv, flowVel, 0.145, 0.105, uTime);
        base = mix(base, advSky, clamp(skyMask * 0.94, 0.0, 0.94));
      }

      // 2) REAL FLOWING RIVER / OCEAN / LAKE / SALT-MIRROR WATER (Dual-Phase Advection + Liquid Wave Ripple!)
      if (waterMask > 0.01) {
        vec2 rippleOffset = vec2(
          sin(uv.y * 60.0 - uTime * 2.9 + sin(uv.x * 14.0 + uTime * 1.3) * 1.4) * 0.0038,
          cos(uv.x * 38.0 - uTime * 2.1) * 0.0016
        );

        // Uyuni SSR (Scene 4): True concentric expanding liquid-mirror ripple refraction from (0.51, 0.21)!
        if (uSceneId > 3.5 && uSceneId < 4.5) {
          vec2 toPool = (uv - vec2(0.51, 0.21)) * vec2(1.0, 1.55);
          float rPool = length(toPool);
          float ring = sin(rPool * 52.0 - uTime * 3.5) * exp(-rPool * 2.2);
          vec2 radDir = toPool / max(rPool, 0.005);
          rippleOffset += radDir * ring * 0.0085;
        }

        // Guilin SSR (Scene 1): Expanding watercolor wake ripples trailing behind the bamboo raft!
        if (uSceneId < 1.5) {
          vec2 toWake = (uv - vec2(0.74, 0.22)) * vec2(1.0, 1.8);
          float rWake = length(toWake);
          float wakeWave = sin(rWake * 48.0 - uTime * 3.2) * exp(-rWake * 3.4) * smoothstep(0.86, 0.44, uv.x);
          rippleOffset += normalize(toWake + vec2(0.001)) * wakeWave * 0.0055;
        }

        vec2 wUv = breathUv + rippleOffset * waterMask;
        float wSpeed = (uSceneId > 1.5 && uSceneId < 2.5) ? 0.26 : 0.20;
        float wAmp = (uSceneId > 1.5 && uSceneId < 2.5) ? 0.105 : 0.082;
        vec3 advWater = sampleFlowAdvect(wUv, flowVel, wSpeed, wAmp, uTime);
        base = mix(base, advWater, clamp(waterMask * 0.96, 0.0, 0.96));
      }

      // 3) BESPOKE PER-CARD HONOR-OF-KINGS ATMOSPHERIC & ELEMENTAL CHOREOGRAPHY (True Watercolor Glazing!)
      if (uSceneId < 1.5) {
        // --- SCENE 1: 桂林阳朔漓江 (Ink-Wash Karst Mist + Valley Dawn Sunbeams + Flowing River Streaks + Bamboo Leaves & Fireflies) ---
        // Silky 2-layer mountain fog weaving left-to-right across the emerald Karst peaks!
        float mistBand = smoothstep(0.40, 0.56, uv.y) * (1.0 - smoothstep(0.68, 0.85, uv.y)) * innerArtMask;
        float m1 = fbm3(vec2(uv.x * 3.0 - uTime * 0.22, uv.y * 5.0 + sin(uTime * 0.35) * 0.22));
        float m2 = fbm3(vec2(uv.x * 5.2 - uTime * 0.34 + 3.1, uv.y * 7.2));
        float mistAlpha = smoothstep(0.32, 0.74, m1 * 0.62 + m2 * 0.38) * mistBand * 0.62;
        base = mix(base, vec3(0.84, 0.93, 0.88), mistAlpha);

        // Warm golden-jade morning sunbeams breaking down through the central Karst valley gap (0.54, 0.92)
        vec2 sunDir1 = uv - vec2(0.54, 0.92);
        float ang1 = atan(sunDir1.y, sunDir1.x);
        float rays1 = pow(max(0.0, 0.5 + 0.5 * sin(ang1 * 16.0 + uTime * 0.55 + m1 * 1.4)), 3.6);
        float rayEnv1 = smoothstep(0.22, 0.88, uv.y) * exp(-abs(uv.x - 0.54) * 1.65) * innerArtMask;
        base = mix(base, base * vec3(1.06, 1.00, 0.86), rays1 * rayEnv1 * 0.55);
        bespokeAdditive += vec3(1.0, 0.84, 0.42) * rays1 * rayEnv1 * 0.22;

        // Visible Li River directional current reflection lines + bamboo-raft wake ripple highlights!
        float riverStreak = pow(max(0.0, sin(uv.y * 92.0 + uTime * 2.4 + fbm3(vec2(uv.x * 6.0 + uTime * 0.45, uv.y * 8.0)) * 5.0)), 6.0);
        vec2 pWake = (uv - vec2(0.76, 0.22)) * vec2(1.0, 2.0);
        float wakeRing = pow(max(0.0, 0.5 + 0.5 * sin(length(pWake) * 46.0 - uTime * 3.2)), 6.0) * exp(-length(pWake) * 3.0) * smoothstep(0.84, 0.42, uv.x);
        base = mix(base, vec3(0.76, 0.92, 0.88), (riverStreak * 0.22 + wakeRing * 0.45) * waterMask);
        bespokeAdditive += vec3(0.95, 0.94, 0.72) * (riverStreak * 0.24 + wakeRing * 0.36) * waterMask;

        // Alpha-blended drifting watercolor bamboo leaves + glowing warm river fireflies!
        vec4 leaves = computeBambooLeafLayer(uv, uTime, vec2(6.5, 9.0), 1.4);
        bespokeOverlayColor = leaves.rgb;
        bespokeOverlayAlpha = leaves.a * innerArtMask;
        vec3 fireflies = computeAtmosphericMotes(
          uv, uTime, vec2(8.5, 11.5), vec2(-0.18, -0.40),
          vec3(1.0, 0.82, 0.24), vec3(0.42, 0.96, 0.68), 0.52, 64.0, 1.3
        );
        bespokeAdditive += fireflies * smoothstep(0.76, 0.14, uv.y) * innerArtMask * 0.82;

      } else if (uSceneId < 2.5) {
        // --- SCENE 2: 冰岛维克黑沙滩 (Rich Twilight-Glazed Emerald/Cyan/Violet Aurora + Rolling Atlantic Surf + Snow + Church Glow) ---
        float aWarp = fbm3(vec2(uv.x * 2.3 - uTime * 0.22, uv.y * 2.4 + uTime * 0.10));
        float curtain1Y = 0.77 + sin(uv.x * 4.4 - uTime * 0.75 + aWarp * 2.8) * 0.085;
        float curtain2Y = 0.87 + cos(uv.x * 5.6 + uTime * 0.62 + aWarp * 2.4) * 0.075;
        float vertRays = 0.42 + 0.58 * sin(uv.x * 34.0 - uTime * 1.65 + aWarp * 6.5);
        float c1 = exp(-pow((uv.y - curtain1Y) * 11.5, 2.0)) * vertRays;
        float c2 = exp(-pow((uv.y - curtain2Y) * 13.0, 2.0)) * (0.45 + 0.55 * cos(uv.x * 28.0 + uTime * 1.3 + aWarp * 5.0));
        float auroraIntensity = clamp((c1 * 1.05 + c2 * 0.85) * skyMask, 0.0, 1.0);

        // True Watercolor Twilight Glaze strictly across skyMask so the Emerald-Cyan-Violet Aurora GLOWS vividly even on Iceland's pale sky!
        vec3 nordicTwilight = vec3(0.06, 0.14, 0.24);
        vec3 aurRibbonCol = mix(
          vec3(0.06, 0.88, 0.58),
          mix(vec3(0.10, 0.72, 0.98), vec3(0.54, 0.30, 0.94), smoothstep(0.78, 0.94, uv.y)),
          smoothstep(0.68, 0.88, uv.y)
        );
        // Deepen upper northern sky gracefully into translucent Nordic dusk & paint living aurora silk directly into the sky!
        float duskVeil = skyMask * smoothstep(0.60, 0.95, uv.y) * (0.42 + 0.36 * auroraIntensity);
        base = mix(base, mix(nordicTwilight, aurRibbonCol, clamp(auroraIntensity * 1.35, 0.0, 1.0)), duskVeil);
        bespokeAdditive += aurRibbonCol * auroraIntensity * 0.68;

        // Rhythmic foaming Atlantic surf crests pushing inward toward the black sand beach!
        float surfBand = pow(max(0.0, sin((uv.x * 18.0 - uv.y * 5.5) - uTime * 2.8 + fbm3(uv * 7.5) * 2.6)), 4.5);
        base = mix(base, vec3(0.78, 0.90, 0.96), surfBand * waterMask * 0.55);
        bespokeAdditive += vec3(0.68, 0.88, 1.0) * surfBand * waterMask * 0.32;

        // Crisp alpha-blended diagonal wind-swept Nordic snowflakes!
        vec4 snow1 = computeSnowflakeLayer(uv, uTime, vec2(11.0, 15.0), vec2(-0.62, 0.72), 0.56, 2.3);
        vec4 snow2 = computeSnowflakeLayer(uv, uTime, vec2(17.0, 23.0), vec2(-0.44, 0.52), 0.62, 7.1);
        bespokeOverlayColor = vec3(0.95, 0.98, 1.0);
        bespokeOverlayAlpha = clamp(snow1.a + snow2.a * 0.7, 0.0, 0.90) * innerArtMask;

        // Warm cozy amber candle-glow breathing inside the red-roofed Vík church windows on the right (0.93, 0.39)!
        float churchGlow = exp(-dot((uv - vec2(0.93, 0.39)) * vec2(1.0, 1.4), (uv - vec2(0.93, 0.39)) * vec2(1.0, 1.4)) * 95.0);
        bespokeAdditive += vec3(1.0, 0.64, 0.16) * churchGlow * (0.45 + 0.32 * sin(uTime * 2.6)) * innerArtMask;

      } else if (uSceneId < 3.5) {
        // --- SCENE 3: 秘鲁马丘比丘 (Billowing Andean Cloud-Sea + Inca Sun-God Golden Rays + Sacred Rising Motes) ---
        // Lush 2-layer billowing mountain cloud-sea sweeping left-to-right across the Huayna Picchu saddle!
        float cloudBelt = smoothstep(0.44, 0.58, uv.y) * (1.0 - smoothstep(0.74, 0.90, uv.y)) * innerArtMask;
        float cNoise1 = fbm3(vec2(uv.x * 2.6 - uTime * 0.26, uv.y * 4.4));
        float cNoise2 = fbm3(vec2(uv.x * 4.8 - uTime * 0.40 + 4.2, uv.y * 6.8 + 1.1));
        float cloudSea = smoothstep(0.32, 0.74, cNoise1 * 0.60 + cNoise2 * 0.40) * cloudBelt * 0.66;
        base = mix(base, vec3(0.96, 0.94, 0.87), cloudSea);

        // Majestic Inca Sun-God golden cathedral god-rays piercing diagonally from upper-right (0.86, 0.98) onto the citadel!
        vec2 rayOrigin3 = uv - vec2(0.86, 0.98);
        float rAng3 = atan(rayOrigin3.y, rayOrigin3.x);
        float shafts3 = pow(max(0.0, 0.5 + 0.5 * sin(rAng3 * 15.0 - uTime * 0.68 + cNoise1 * 1.2)), 3.2);
        float shaftsFine = pow(max(0.0, 0.5 + 0.5 * sin(rAng3 * 26.0 - uTime * 1.05 + 1.7)), 4.6) * 0.58;
        float rayEnv3 = smoothstep(0.08, 0.86, uv.y) * smoothstep(0.04, 0.92, uv.x) * innerArtMask;
        // Gild the mountain stone terraces warmly inside the moving shafts!
        base = mix(base, base * vec3(1.16, 0.96, 0.62), shafts3 * rayEnv3 * 0.52);
        bespokeAdditive += mix(vec3(1.0, 0.62, 0.12), vec3(1.0, 0.90, 0.52), shaftsFine) * (shafts3 * 0.36 + shaftsFine * 0.26) * rayEnv3;

        // Rising sacred Inca golden sun-motes ascending from the ancient stone citadel
        vec3 sunMotes = computeAtmosphericMotes(
          uv, uTime, vec2(9.5, 13.5), vec2(-0.22, -0.50),
          vec3(1.0, 0.68, 0.14), vec3(1.0, 0.94, 0.60), 0.44, 68.0, 3.5
        );
        bespokeAdditive += sunMotes * smoothstep(0.06, 0.76, uv.y) * innerArtMask * 0.86;

      } else if (uSceneId < 4.5) {
        // --- SCENE 4: 玻利维亚乌尤尼盐沼 (Synchronized Sunset Clouds + Concentric Mirror Ripples + Salt-Crystal Diamonds) ---
        // Delicate drifting pastel rose-gold twilight cloud wisps gliding in mirror synchrony above & below y=0.622!
        float mirY = abs(uv.y - 0.622);
        float wisp = fbm3(vec2(uv.x * 2.8 - uTime * 0.24, mirY * 6.5));
        float wispAlpha = smoothstep(0.42, 0.78, wisp) * smoothstep(0.02, 0.14, mirY) * (1.0 - smoothstep(0.28, 0.42, mirY)) * innerArtMask * 0.34;
        vec3 sunsetGlaze = mix(vec3(0.96, 0.58, 0.64), vec3(1.0, 0.78, 0.46), uv.x);
        base = mix(base, sunsetGlaze, wispAlpha);

        // Crisp concentric sunset-gold & lavender liquid-mirror ripple rings expanding continuously from (0.51, 0.21)!
        vec2 pPool = (uv - vec2(0.51, 0.21)) * vec2(1.0, 1.58);
        float rPool = length(pPool);
        float ringSin = sin(rPool * 52.0 - uTime * 3.5);
        float ringCrest = pow(max(0.0, 0.5 + 0.5 * ringSin), 5.0) * exp(-rPool * 1.9);
        float ringTrough = pow(max(0.0, 0.5 - 0.5 * ringSin), 4.0) * exp(-rPool * 2.1);
        float ringBand = smoothstep(0.015, 0.07, rPool) * waterMask;
        // Subtle lavender-shadow trough + glowing sunset-gold crest makes every expanding water ring unmistakable!
        base = mix(base, base * vec3(0.76, 0.72, 0.90), ringTrough * ringBand * 0.42);
        bespokeAdditive += vec3(1.0, 0.78, 0.42) * ringCrest * ringBand * 0.58;

        // Sparkling hexagonal salt-crystal diamond glints across the foreground salt crust!
        float saltZone = smoothstep(0.32, 0.04, uv.y) * innerArtMask;
        vec3 saltSpark = computeAtmosphericMotes(
          uv, uTime, vec2(20.0, 28.0), vec2(0.0, 0.0),
          vec3(1.0, 0.92, 0.74), vec3(0.68, 0.90, 1.0), 0.58, 128.0, 4.1
        );
        bespokeAdditive += saltSpark * saltZone * 0.86;

        // Dreamy twilight starlight motes ascending softly across the Mirror of the Sky
        vec3 starMotes = computeAtmosphericMotes(
          uv, uTime, vec2(9.0, 13.0), vec2(-0.18, -0.36),
          vec3(1.0, 0.78, 0.46), vec3(0.62, 0.86, 1.0), 0.50, 82.0, 4.9
        );
        bespokeAdditive += starMotes * innerArtMask * 0.72;

      } else {
        // --- SCENE 5: 富士山河口湖晨樱 (3D-Tumbling Sakura Petals + Lake Kawaguchiko Ripples + Rose-Gold Dawn Beams) ---
        // Soft rose-gold morning sunrise mist gliding gently at Mount Fuji's base (y: 0.43..0.55)
        float fujiMistBand = smoothstep(0.40, 0.48, uv.y) * (1.0 - smoothstep(0.52, 0.62, uv.y)) * innerArtMask;
        float fm = fbm3(vec2(uv.x * 3.4 - uTime * 0.18, uv.y * 8.0));
        base = mix(base, vec3(0.98, 0.88, 0.86), smoothstep(0.38, 0.76, fm) * fujiMistBand * 0.42);

        // Warm peach-rose dawn sunbeams radiating from behind Mt. Fuji's left shoulder (0.18, 0.74)!
        vec2 sunDir5 = uv - vec2(0.18, 0.74);
        float ang5 = atan(sunDir5.y, sunDir5.x);
        float dawnRays = pow(max(0.0, 0.5 + 0.5 * sin(ang5 * 14.0 - uTime * 0.52)), 3.6);
        float dawnEnv = smoothstep(0.36, 0.94, uv.y) * smoothstep(0.90, 0.06, uv.x) * innerArtMask;
        bespokeAdditive += vec3(1.0, 0.72, 0.54) * dawnRays * dawnEnv * 0.24;

        // Shimmering horizontal morning ripples strictly across Lake Kawaguchiko's inverted snow-peak reflection!
        float lakeShimmer = pow(max(0.0, sin(uv.y * 115.0 - uTime * 2.8 + sin(uv.x * 18.0 + uTime * 1.2) * 2.2)), 5.0);
        float lakeHighlight = smoothstep(0.18, 0.56, uv.x) * (1.0 - smoothstep(0.68, 0.92, uv.x));
        base = mix(base, vec3(0.98, 0.92, 0.88), lakeShimmer * waterMask * 0.24);
        bespokeAdditive += vec3(1.0, 0.84, 0.64) * lakeShimmer * waterMask * (0.24 + 0.30 * lakeHighlight);

        // Two-depth 3D-tumbling watercolor cherry blossom petals fluttering gracefully from top-right to bottom-left!
        vec4 petalsFar = computeSakuraLayer(uv, uTime, vec2(8.2, 11.5), 0.38, 0.52, 0.76, 1.7);
        vec4 petalsNear = computeSakuraLayer(uv, uTime, vec2(5.2, 7.4), 0.58, 0.72, 1.12, 4.3);
        float pAlphaFar = petalsFar.a * innerArtMask * 0.82;
        float pAlphaNear = petalsNear.a * innerArtMask * 0.98;
        vec3 pCol = mix(petalsFar.rgb, petalsNear.rgb, clamp(pAlphaNear / max(0.001, pAlphaFar + pAlphaNear), 0.0, 1.0));
        bespokeOverlayColor = pCol;
        bespokeOverlayAlpha = clamp(pAlphaFar + pAlphaNear * (1.0 - pAlphaFar), 0.0, 0.96);

        // Delicate rose-gold spring breeze motes
        vec3 springMotes = computeAtmosphericMotes(
          uv, uTime, vec2(10.0, 14.0), vec2(0.28, 0.24),
          vec3(1.0, 0.74, 0.82), vec3(1.0, 0.90, 0.64), 0.56, 86.0, 5.2
        );
        bespokeAdditive += springMotes * innerArtMask * 0.52;
      }
    }

    // Apply crisp painterly alpha-blended foreground elements (sakura petals / bamboo leaves / snowflakes)!
    if (bespokeOverlayAlpha > 0.001) {
      base = mix(base, bespokeOverlayColor, bespokeOverlayAlpha);
    }

    // 2. PHYSICAL ETCHED MICRO-GROOVE NORMAL PERTURBATION (Hoisted single fbm3 -> 3x faster GPU shader!)
    float eps = 0.0018;
    float sarWarp = fbm3(uv * vec2(3.1, 4.3) + (uRarityTier > 1.5 ? vec2(0.8, 4.1) : vec2(1.7, 2.3)));
    float sC = sarHeightField(uv, uRarityTier, sarWarp);
    float sX = sarHeightField(uv + vec2(eps, 0.0), uRarityTier, sarWarp);
    float sY = sarHeightField(uv + vec2(0.0, eps), uRarityTier, sarWarp);
    // Slightly soften foil groove noise inside SSR's living aurora/sky zone so living clouds & aurora stay silky-clear!
    float ssrSkyCalm = uRarityTier > 1.5 ? (1.0 - skyMask * 0.42) : 1.0;
    float grooveScale = uRarityTier > 1.5
      ? 0.28 * ssrSkyCalm * (0.4 + 0.6 * foilZone) * (1.0 - isFiligree * 0.75)
      : 0.36 * (0.4 + 0.6 * foilZone) * (1.0 - isFiligree * 0.72);
    vec2 sGrad = vec2((sC - sX) / (eps * 115.0), (sC - sY) / (eps * 115.0));
    vec3 microNormal = vec3(sGrad * grooveScale, 0.0);

    vec3 N = normalize(baseN + embossNormal + microNormal);
    float NoV = max(dot(N, V), 0.001);
    float NoL = max(dot(N, L_key), 0.0);
    float NoH = max(dot(N, H_key), 0.0);
    float NoH_rim = max(dot(N, H_rim), 0.0);

    // 3. SELECTIVE INK-OVER-FOIL CONTRAST + FOCUSED ANISOTROPIC LASER SPECULAR BAND
    float luma = dot(base, vec3(0.299, 0.587, 0.114));
    float inkMask = smoothstep(0.05, 0.36, luma);
    float foilCatch = mix(inkMask * foilZone, 1.0, isFiligree);

    float sweepCoord = (uv.x - 0.5) * 0.86 + (uv.y - 0.5) * 0.58 - (lampOffset.x * 0.48 - lampOffset.y * 0.34) + uTilt.y * 0.88 - uTilt.x * 0.52;
    float crossSweepCoord = (uv.x - 0.5) * 0.62 - (uv.y - 0.5) * 0.84 + (lampOffset.x * 0.34 + lampOffset.y * 0.44) - uTilt.y * 0.68 - uTilt.x * 0.62;
    float primaryRibbon = exp(-pow(sweepCoord * (uRarityTier > 1.5 ? 2.25 : 3.25), 2.0));
    float secondaryRibbon = exp(-pow((sweepCoord + 0.44) * 4.4, 2.0)) * (uRarityTier > 1.5 ? 0.58 : 0.62);
    float tertiaryRibbon = exp(-pow((sweepCoord - 0.48) * 4.6, 2.0)) * (uRarityTier > 1.5 ? 0.38 : 0.48);
    float srCrossBeam = uRarityTier > 1.5 ? 0.0 : exp(-pow(crossSweepCoord * 4.9, 2.0)) * 0.52;
    float restingFloor = uRarityTier > 1.5 ? 0.0 : 0.08;
    float specFocus = clamp(primaryRibbon + secondaryRibbon + tertiaryRibbon + srCrossBeam + restingFloor, 0.0, 1.0);

    float ridgeDot = clamp(dot(normalize(vec3(sGrad * 1.55, 1.0)), H_key), 0.0, 1.0);
    float ridgePeak = pow(ridgeDot, uRarityTier > 1.5 ? 4.4 : 4.2);
    float valleyMin = uRarityTier > 1.5 ? 0.82 : 0.72;
    float valleySpan = uRarityTier > 1.5 ? 0.23 : 0.32;
    float valleyAO = mix(1.0, valleyMin + valleySpan * clamp(sC * 0.5 + 0.5, 0.0, 1.0), (0.34 + 0.66 * specFocus) * foilCatch * (1.0 - isFiligree) * (uRarityTier > 1.5 ? 0.68 * ssrSkyCalm : 0.94));

    // Thin-Film Laser Diffraction Spectrum (SR = vivid jewel prismatic laser slices | SSR = 24K dynamic phase drift!)
    float parallaxShift = (uTilt.y * 0.58 - uTilt.x * 0.44) + (uRarityTier > 1.5 ? uTime * 0.045 : 0.0);
    float phase =
      (1.0 - NoV) * 2.15 +
      sweepCoord * 2.75 +
      (sGrad.x * 0.74 + sGrad.y * 0.56) +
      parallaxShift +
      (uRarityTier > 1.5 ? (uv.x * 0.32 - uv.y * 0.44) : (uv.x * 0.32 + uv.y * 0.36));

    vec3 prism = thinFilmPrism(phase);
    vec3 prismCross = thinFilmPrism(phase * 1.46 - crossSweepCoord * 2.05 + 0.38);
    vec3 rainbow = mix(prism, prismCross, uRarityTier > 1.5 ? 0.36 : 0.46);

    vec3 metalTint = uRarityTier > 1.5
      ? vec3(1.00, 0.72, 0.14)   // SSR: 24K Imperial Gold conductor
      : vec3(0.48, 0.76, 1.00);  // SR: Deep Sapphire-Platinum conductor

    // Keep SR watercolor 100% rich, crisp & saturated (ZERO milky desaturation!) while subtly cooling shadows!
    vec3 tierBaseGrade = uRarityTier > 1.5
      ? vec3(1.04, 0.99, 0.87)
      : vec3(0.99, 1.00, 1.04);
    vec3 richBase = base * tierBaseGrade * (0.85 + 0.16 * NoL) * valleyAO;

    vec3 metallicSpectral = uRarityTier > 1.5
      ? mix(metalTint * 1.28, rainbow * 1.56, 0.52)
      : mix(vec3(0.24, 0.56, 1.00), pow(clamp(rainbow, 0.0, 1.0), vec3(1.30)) * 2.05, 0.84);

    // SSR Exclusive: Tasteful slowly-rotating Topps 1/1 Gold Superfractor sunburst inside the specular sweep!
    if (uRarityTier > 1.5) {
      vec2 rel = (uv - vec2(0.5, 0.44)) * vec2(1.0, 1.4);
      float sunAng = atan(rel.y, rel.x) + sweepCoord * 1.35 - uTime * 0.16;
      float sunRays = pow(0.5 + 0.5 * sin(sunAng * 18.0), 3.4);
      metallicSpectral = mix(metallicSpectral, vec3(1.08, 0.74, 0.16) * (1.14 + 0.56 * rainbow), sunRays * 0.44);
    }

    // Energy-conserving metallic foil replacement (protects SR outer platinum bezel from blowing out to white!)
    float artReplaceWeight = uRarityTier > 1.5 ? 1.0 : (1.0 - isFiligree * 0.76);
    float replaceAmt = clamp(
      (specFocus * (uRarityTier > 1.5 ? 0.46 * ssrSkyCalm : 0.64) +
       ridgePeak * specFocus * (uRarityTier > 1.5 ? 0.22 * ssrSkyCalm : 0.32)) *
      foilCatch * artReplaceWeight * (0.80 + 0.20 * uHoloStrength),
      0.0,
      uRarityTier > 1.5 ? 0.64 : 0.76
    );

    vec3 foilLit;
    if (uRarityTier > 1.5) {
      foilLit = mix(richBase, richBase * (0.24 + 1.54 * metallicSpectral), replaceAmt);
    } else {
      // SR High-Clarity Prismatic Foil: preserves rich watercolor painting depth & slices crisp saturated cyan/sapphire/violet/rose laser bands across the specular zone!
      vec3 vividPrism = pow(clamp(rainbow, 0.0, 1.0), vec3(1.38));
      vec3 srFoilTint = mix(vec3(0.20, 0.46, 0.96), vividPrism * 1.75, 0.84);
      vec3 srChromaticFoil = richBase * (0.36 + 1.28 * srFoilTint);
      foilLit = mix(richBase, srChromaticFoil, replaceAmt);
    }

    vec3 ridgeEdgeFlash = mix(pow(clamp(rainbow, 0.0, 1.0), vec3(1.22)) * 1.55, metalTint * 1.25, uRarityTier > 1.5 ? 0.46 : 0.16) *
      pow(ridgePeak, uRarityTier > 1.5 ? 1.85 : 2.10) * specFocus * foilCatch * (1.0 - isFiligree * 0.55) * (uRarityTier > 1.5 ? 0.36 : 0.68);

    // 4. 3D-RAISED HOT-STAMPED METALLIC FILIGREE GGX SPECULAR (Controlled mirror-platinum glint preserving dark sapphire chrome troughs!)
    float roughFiligree = uRarityTier > 1.5 ? mix(0.26, 0.13, isFiligree) : mix(0.24, 0.105, isFiligree);
    float specKey = min(0.68, D_GGX(NoH, roughFiligree) * (0.004 + isFiligree * (uRarityTier > 1.5 ? 0.056 : 0.058)));
    float specRim = min(0.42, D_GGX(NoH_rim, 0.20) * (0.003 + isFiligree * (uRarityTier > 1.5 ? 0.042 : 0.042)));
    vec3 filigreeTint = uRarityTier > 1.5 ? mix(metalTint, rainbow, 0.34) : mix(vec3(0.74, 0.90, 1.0), rainbow * 1.38, 0.42);
    vec3 filigreeGlint = filigreeTint * (specKey + specRim) * (0.24 + (uRarityTier > 1.5 ? 0.98 : 0.92) * isFiligree);

    // 5. SCULPTED BORDER LUMINOUS SHEEN (SSR: Twin 24K Orbiting Comets | SR: Tight Mirror-Platinum Catchlight Sweep!)
    vec3 borderComet = vec3(0.0);
    if (uRarityTier > 1.5) {
      float perimAng = atan(uv.y - 0.5, uv.x - 0.5) / 6.2831853 + 0.5;
      float head1 = fract(uTime * 0.24);
      float head2 = fract(uTime * 0.24 + 0.5);
      float d1 = fract(head1 - perimAng);
      float d2 = fract(head2 - perimAng);
      float comet1 = exp(-d1 * 10.5) * smoothstep(0.0, 0.010, d1) + exp(-min(d1, 1.0 - d1) * 52.0) * 1.20;
      float comet2 = exp(-d2 * 10.5) * smoothstep(0.0, 0.010, d2) + exp(-min(d2, 1.0 - d2) * 52.0) * 1.20;
      float borderEnergy = clamp(comet1 + comet2, 0.0, 1.75);
      float crownBreath = 0.5 + 0.5 * sin(uTime * 2.4 + uv.y * 3.14159);
      vec3 cometCol = mix(vec3(1.0, 0.62, 0.10), vec3(1.0, 0.96, 0.78), clamp(borderEnergy * 0.58, 0.0, 1.0));
      borderComet = cometCol * isFiligree * (borderEnergy * 0.88 + crownBreath * 0.14);
    } else {
      // SR Exclusive: Tight razor-sharp platinum & diamond-prism flash gliding ONLY along the specular crest of the bezel!
      float frameSweepA = exp(-pow(sweepCoord * 3.4, 2.0));
      float frameSweepB = exp(-pow(crossSweepCoord * 3.8, 2.0)) * 0.58;
      float frameEnergy = clamp(frameSweepA + frameSweepB, 0.0, 1.15);
      vec3 platCol = mix(vec3(0.62, 0.86, 1.0), mix(vec3(1.0), rainbow * 1.45, 0.55), clamp(frameEnergy * 0.78, 0.0, 1.0));
      borderComet = platCol * isFiligree * (frameEnergy * 0.44);
    }

    // 6. 3D HALF-VECTOR CRYSTAL SPARKLES & STARLIGHT DIFFRACTION FLARES
    vec3 sparkles = computeCrystalSparkles(uv, H_key, uRarityTier, specFocus) * foilCatch * (0.86 + 0.60 * uHyp);

    // 7. THICK UV CLEAR-COAT GLAZE + TWIN STUDIO SOFTBOX WINDOW PANES
    float fresnelCoat = 0.02 + 0.22 * pow(1.0 - NoV_smooth, 4.2);
    float coatSpec = min(0.20, D_GGX(NoH_smooth, 0.16) * 0.008);
    float winCoord = uv.x * 0.90 + uv.y * 0.36 - R_smooth.x * 0.55 - lampOffset.x * 0.32;
    float pane1 = smoothstep(0.36, 0.375, winCoord) * (1.0 - smoothstep(0.455, 0.47, winCoord)) * 0.10;
    float pane2 = smoothstep(0.49, 0.50, winCoord) * (1.0 - smoothstep(0.525, 0.535, winCoord)) * 0.055;
    float windowGlaze = (pane1 + pane2) * smoothstep(0.08, 0.78, uv.y) * (0.56 + 0.44 * uHyp);

    float rimOuter = uRarityTier > 1.5 ? 0.022 : 0.012;
    float rimMask = 1.0 - smoothstep(0.003, rimOuter, edgeDist);
    vec3 rimGlint = mix(metalTint, vec3(1.0), 0.28) * rimMask * (uRarityTier > 1.5 ? (0.16 + 0.48 * specFocus + 0.24 * isFiligree) : (0.10 + 0.30 * specFocus + 0.10 * isFiligree));

    // PHYSICALLY BALANCED LINEAR PBR COMPOSITE -> ACES FILMIC -> sRGB!
    vec3 color = foilLit;
    color += bespokeAdditive;
    color += ridgeEdgeFlash;
    color += filigreeGlint;
    color += borderComet;
    color += sparkles;
    color += vec3(1.0, 0.98, 0.95) * (windowGlaze + coatSpec + fresnelCoat * 0.10);
    color += rimGlint;

    #ifdef IS_THREEJS
      gl_FragColor = vec4(color, uOpacity);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    #else
      vec3 mapped = acesFilm(color * 1.04);
      vec3 srgb = pow(max(mapped, vec3(0.0)), vec3(1.0 / 2.2));
      gl_FragColor = vec4(srgb, uOpacity);
    #endif
  }
`

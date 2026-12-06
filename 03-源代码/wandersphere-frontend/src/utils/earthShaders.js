import * as THREE from 'three'

/**
 * Procedural 1024x512 seamless equirectangular Storybook Watercolor Cloud Deck
 * Soft, fluffy, rounded gouache cumulus puffs (zero noisy satellite streaks!)
 */
export function createSeamlessCloudTexture() {
  const W = 1024
  const H = 512
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  const img = ctx.createImageData(W, H)
  const data = img.data

  const hash = (ix, iy) => {
    const n = Math.sin(ix * 127.1 + iy * 311.7) * 43758.5453123
    return n - Math.floor(n)
  }

  const noisePeriodic = (x, y, px, py) => {
    const ix = Math.floor(x)
    const iy = Math.floor(y)
    const fx = x - ix
    const fy = y - iy
    const ux = fx * fx * (3 - 2 * fx)
    const uy = fy * fy * (3 - 2 * fy)
    const x0 = ((ix % px) + px) % px
    const x1 = (x0 + 1) % px
    const y0 = Math.max(0, Math.min(py - 1, iy))
    const y1 = Math.max(0, Math.min(py - 1, iy + 1))
    const a = hash(x0, y0)
    const b = hash(x1, y0)
    const c = hash(x0, y1)
    const d = hash(x1, y1)
    return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy
  }

  const fbm = (u, v) => {
    let val = 0
    let amp = 0.54
    let freqX = 5
    let freqY = 3
    for (let o = 0; o < 4; o++) {
      val += amp * noisePeriodic(u * freqX, v * freqY, freqX, freqY)
      freqX *= 2
      freqY *= 2
      amp *= 0.46
    }
    return val
  }

  const smoothstep = (e0, e1, x) => {
    const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)))
    return t * t * (3 - 2 * t)
  }

  for (let y = 0; y < H; y++) {
    const v = y / H
    const latFactor = Math.sin(v * Math.PI)
    // Gentle painterly trade-wind puff belts
    const beltBias =
      0.04 * Math.exp(-Math.pow((v - 0.50) * 6.5, 2)) +
      0.06 * Math.exp(-Math.pow((v - 0.27) * 5.2, 2)) +
      0.06 * Math.exp(-Math.pow((v - 0.73) * 5.2, 2))

    for (let x = 0; x < W; x++) {
      const u = x / W
      const wx = fbm(u + 0.17, v + 0.23) * 0.065
      const wy = fbm(u + 0.58, v + 0.11) * 0.045
      const n = fbm((u + wx + 1) % 1, Math.max(0.01, Math.min(0.99, v + wy))) + beltBias
      // Crisp yet velvety rounded gouache cumulus puffs (clean open skies over watercolor continents!)
      const puff = smoothstep(0.60, 0.78, n) * Math.pow(latFactor, 0.48)
      const alpha = Math.round(puff * 235)
      const idx = (y * W + x) * 4
      data[idx] = 255
      data[idx + 1] = 253
      data[idx + 2] = 247
      data[idx + 3] = alpha
    }
  }
  ctx.putImageData(img, 0, 0)

  const tex = new THREE.CanvasTexture(canvas)
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.ClampToEdgeWrapping
  tex.needsUpdate = true
  return tex
}

/**
 * Hand-Painted Storybook Watercolor 3D Earth Shader (100% Unified with Watercolor Collector Cards & Porcelain Studio!)
 * - Real geographical precision (every continent, island, mountain & coastline aligns 1:1 with all 100 landmarks & antipodes)
 * - Curated Studio Ghibli / Japanese Watercolor Atlas Palette:
 *   • Deep Cerulean Watercolor Sea + Luminous Mint-Aqua Coastal Lagoon Wash + Delicate Cream Wave Foam
 *   • Matcha-Sage Botanical Forests + Sunlit Pear-Meadow Plains + Honey-Apricot Deserts + Rose-Stone Peaks + Cream Snowcaps
 *   • Authentic Wet-on-Wet Watercolor Pigment Pooling + Hand-Drawn Slate-Teal Coastline Ink Contour
 *   • Subtle Cold-Pressed Cotton Watercolor Paper Grain (seam-free 3D sphere coordinates!)
 *   • Soft Storybook Gouache Lighting + Real Astronomical Peach-Rose Golden Hour Terminator Blush
 *   • Nocturne Storybook Indigo Watercolor Night Mode with Warm Lantern-Gold City Constellations
 *   • Crystalline X-Ray Core Dive Mode for Antipode Piercing
 */
export function createEarthSurfaceMaterial({ dayMap, softMap, nightMap, topoMap, waterMap, cloudMap }) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uDayMap: { value: dayMap },
      uSoftMap: { value: softMap },
      uNightMap: { value: nightMap },
      uTopoMap: { value: topoMap },
      uWaterMap: { value: waterMap },
      uCloudMap: { value: cloudMap },
      uSunDir: { value: new THREE.Vector3(0.68, 0.36, 0.64).normalize() },
      uNightMix: { value: 0.0 },
      uXrayMix: { value: 0.0 },
      uCloudOffset: { value: 0.0 },
      uTime: { value: 0.0 }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vLocalDir;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;

      void main() {
        vUv = uv;
        vLocalDir = normalize(position);
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uDayMap;
      uniform sampler2D uSoftMap;
      uniform sampler2D uNightMap;
      uniform sampler2D uTopoMap;
      uniform sampler2D uWaterMap;
      uniform sampler2D uCloudMap;
      uniform vec3 uSunDir;
      uniform float uNightMix;
      uniform float uXrayMix;
      uniform float uCloudOffset;
      uniform float uTime;

      varying vec2 vUv;
      varying vec3 vLocalDir;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;

      // Seam-free 3D procedural hash & value noise (zero polar pinching or ±180° seam!)
      float hash31(vec3 p) {
        p = fract(p * 0.1031);
        p += dot(p, p.yzx + 33.33);
        return fract((p.x + p.y) * p.z);
      }

      float noise3D(vec3 p) {
        vec3 i = floor(p);
        vec3 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float n000 = hash31(i + vec3(0.0, 0.0, 0.0));
        float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
        float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
        float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
        float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
        float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
        float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
        float n111 = hash31(i + vec3(1.0, 1.0, 1.0));
        float nx00 = mix(n000, n100, f.x);
        float nx10 = mix(n010, n110, f.x);
        float nx01 = mix(n001, n101, f.x);
        float nx11 = mix(n011, n111, f.x);
        float nxy0 = mix(nx00, nx10, f.y);
        float nxy1 = mix(nx01, nx11, f.y);
        return mix(nxy0, nxy1, f.z);
      }

      float wcWash(vec3 p) {
        return noise3D(p) * 0.62 + noise3D(p * 2.15 + vec3(7.3, 4.1, 2.9)) * 0.38;
      }

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);
        vec3 P = normalize(vLocalDir);

        vec2 texel = vec2(1.0 / 2048.0, 1.0 / 1024.0);

        // 1. Soft painterly biome sampling (wet-blur smooths away gritty satellite pixel noise!)
        vec3 mC = texture2D(uDayMap, vUv).rgb;
        vec3 sC = texture2D(uSoftMap, vUv).rgb;
        vec3 s1 = texture2D(uSoftMap, vUv + vec2(texel.x * 2.5, texel.y * 1.5)).rgb;
        vec3 s2 = texture2D(uSoftMap, vUv - vec2(texel.x * 2.5, texel.y * 1.5)).rgb;
        vec3 rawLin = mix(mC, (sC + s1 + s2) / 3.0, 0.62);
        // Perceptual sRGB approximation strictly for clean biome classification
        vec3 rawP = sqrt(max(rawLin, vec3(0.0)));
        float lumaP = dot(rawP, vec3(0.299, 0.587, 0.114));
        float maxP = max(rawP.r, max(rawP.g, rawP.b));
        float minP = min(rawP.r, min(rawP.g, rawP.b));
        float satP = maxP > 0.001 ? (maxP - minP) / maxP : 0.0;

        float waterVal = texture2D(uWaterMap, vUv).r;
        float isOcean = smoothstep(0.34, 0.66, waterVal);
        float isLand = 1.0 - isOcean;

        // 2. Watercolor Coastline Edge & Shallow Lagoon Halo Detector
        float wL = texture2D(uWaterMap, vUv - vec2(texel.x * 2.0, 0.0)).r;
        float wR = texture2D(uWaterMap, vUv + vec2(texel.x * 2.0, 0.0)).r;
        float wD = texture2D(uWaterMap, vUv - vec2(0.0, texel.y * 2.0)).r;
        float wU = texture2D(uWaterMap, vUv + vec2(0.0, texel.y * 2.0)).r;
        float shoreGrad = clamp((abs(wL - wR) + abs(wD - wU)) * 1.15, 0.0, 1.0);

        // Wider coastal shelf blur -> luminous aquamarine watercolor shallow-water ring around every island & shore!
        float shelf = (
          texture2D(uWaterMap, vUv + vec2(texel.x * 8.0, texel.y * 4.0)).r +
          texture2D(uWaterMap, vUv - vec2(texel.x * 8.0, texel.y * 4.0)).r +
          texture2D(uWaterMap, vUv + vec2(-texel.x * 6.0, texel.y * 7.0)).r +
          texture2D(uWaterMap, vUv + vec2(texel.x * 6.0, -texel.y * 7.0)).r
        ) * 0.25;
        float nearCoast = clamp((1.0 - shelf) * 1.65, 0.0, 1.0) * isOcean;

        // Organic wet-on-wet watercolor wash & subtle cold-pressed cotton paper grain
        float brushWash = wcWash(P * 5.8);
        float pigmentPool = wcWash(P * 14.5 + vec3(3.1, 8.7, 5.4));
        float paperGrain = (noise3D(P * 140.0) - 0.5) * 0.036 + (noise3D(P * 280.0) - 0.5) * 0.018;

        // 3. CURATED HAND-PAINTED WATERCOLOR OCEAN (Richer Ghibli Pastel Cerulean + Luminous Mint Lagoon!)
        vec3 deepCerulean = vec3(0.16, 0.45, 0.70);     // Crisp Watercolor Cerulean
        vec3 softSkySea   = vec3(0.27, 0.60, 0.81);     // Luminous Sky-Azure Wash
        vec3 mintLagoon   = vec3(0.46, 0.79, 0.84);     // Translucent Aquamarine Coastal Shoal
        vec3 waveCream    = vec3(0.96, 0.93, 0.85);     // Delicate Milk-Cream Wave Foam

        float seaDepth = clamp(rawP.b * 0.75 + brushWash * 0.42 - 0.14, 0.0, 1.0);
        vec3 wcOcean = mix(deepCerulean, softSkySea, seaDepth);
        wcOcean = mix(wcOcean, mintLagoon, smoothstep(0.08, 0.82, nearCoast) * 0.82);
        wcOcean *= (0.93 + 0.13 * pigmentPool);
        wcOcean = mix(wcOcean, waveCream, smoothstep(0.18, 0.72, shoreGrad) * isOcean * 0.40);

        // 4. CURATED HAND-PAINTED WATERCOLOR LAND BIOMES (Vibrant Ghibli Matcha, Sunlit Meadow, Warm Apricot, Rose Stone!)
        float elev = texture2D(uTopoMap, vUv).r;
        float absLat = abs(P.y);

        float snowMask = clamp(
          smoothstep(0.74, 0.90, absLat) * smoothstep(0.42, 0.68, lumaP) +
          smoothstep(0.68, 0.86, lumaP) * (1.0 - smoothstep(0.10, 0.24, satP)) +
          smoothstep(0.54, 0.78, elev) * 0.55,
          0.0, 1.0
        );
        float desertSignal = smoothstep(0.04, 0.19, rawP.r - rawP.b) * smoothstep(0.40, 0.66, lumaP) * (1.0 - smoothstep(0.03, 0.14, rawP.g - rawP.r));
        float lushSignal = smoothstep(-0.04, 0.11, rawP.g - rawP.r * 0.94) * (1.0 - desertSignal * 0.7);
        float highMountain = smoothstep(0.26, 0.62, elev) * (1.0 - snowMask * 0.65);

        // Hand-painted Gouache / Watercolor Pigment Swatches (Calibrated Linear Space!)
        vec3 colForest   = vec3(0.17, 0.44, 0.20);      // Lush Ghibli Matcha-Emerald
        vec3 colMeadow   = vec3(0.44, 0.62, 0.26);      // Sunlit Pear-Sage Meadow
        vec3 colDesert   = vec3(0.84, 0.61, 0.33);      // Warm Honey-Apricot Ochre
        vec3 colHighland = vec3(0.64, 0.41, 0.27);      // Dusty Rose-Terracotta Mountain
        vec3 colSnow     = vec3(0.95, 0.92, 0.85);      // Warm Milk-Cream Snow

        vec3 wcLand = mix(colMeadow, colForest, clamp(lushSignal * 1.18 + (1.0 - lumaP) * 0.24, 0.0, 1.0));
        wcLand = mix(wcLand, colDesert, clamp(desertSignal * 1.20, 0.0, 1.0));
        wcLand = mix(wcLand, colHighland, highMountain * 0.66);
        wcLand = mix(wcLand, wcLand * vec3(1.07, 1.03, 0.94), brushWash * 0.46);
        wcLand *= (0.92 + 0.15 * pigmentPool);
        wcLand = mix(wcLand, colSnow, snowMask * 0.92);

        // Combine ocean + land + crisp hand-drawn slate-teal watercolor shoreline ink contour!
        vec3 dayWatercolor = mix(wcLand, wcOcean, isOcean);
        vec3 inkContourCol = vec3(0.08, 0.23, 0.33);
        float inkOutline = smoothstep(0.14, 0.62, shoreGrad);
        dayWatercolor = mix(dayWatercolor, inkContourCol, inkOutline * 0.38);
        dayWatercolor += vec3(paperGrain * 1.05, paperGrain * 1.0, paperGrain * 0.90);

        // 5. Soft Sculpted Mountain Gouache Relief (gentle artistic shading, never gritty bump noise!)
        float hL = texture2D(uTopoMap, vUv - vec2(texel.x * 2.2, 0.0)).r;
        float hR = texture2D(uTopoMap, vUv + vec2(texel.x * 2.2, 0.0)).r;
        float hD = texture2D(uTopoMap, vUv - vec2(0.0, texel.y * 2.2)).r;
        float hU = texture2D(uTopoMap, vUv + vec2(0.0, texel.y * 2.2)).r;
        vec3 upRef = abs(N.y) < 0.99 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
        vec3 T = normalize(cross(upRef, N));
        vec3 B = cross(N, T);
        float bumpAmt = 2.6 * isLand;
        vec3 bumpedN = normalize(N + T * (hL - hR) * bumpAmt + B * (hD - hU) * bumpAmt);

        float NoL_raw = dot(N, L);
        float NoL_bump = max(dot(bumpedN, L), 0.0);
        float NoV = max(dot(N, V), 0.001);

        // 6. Soft Gouache Cloud Shadows
        vec2 cloudShadowUv = vec2(fract(vUv.x + uCloudOffset - 0.0035), clamp(vUv.y - 0.0025, 0.002, 0.998));
        float cloudShadow = texture2D(uCloudMap, cloudShadowUv).a;
        float shadowFactor = 1.0 - cloudShadow * 0.14 * smoothstep(-0.10, 0.45, NoL_raw);

        // 7. STORYBOOK DAYLIGHT GOUACHE LIGHTING (Airy sunlit porcelain glow + soft lavender-sky shadow + apricot sunset blush!)
        float wrapLight = smoothstep(-0.56, 0.86, NoL_raw);
        // Subtle painterly cel-softened shading curve
        float softBand = mix(wrapLight, smoothstep(0.15, 0.78, wrapLight), 0.22);
        vec3 sunlitTint = vec3(1.04, 1.01, 0.96);
        vec3 coolShadowWash = vec3(0.76, 0.83, 0.96); // Airy periwinkle-lavender watercolor shadow (NEVER dark/muddy!)
        vec3 dayLightCol = mix(coolShadowWash * 0.82, sunlitTint * 1.06, softBand);
        float reliefHighlight = 0.92 + 0.14 * NoL_bump;
        vec3 dayResult = dayWatercolor * dayLightCol * reliefHighlight * shadowFactor;

        // Poetic Watercolor Golden Hour Peach-Rose Terminator Blush (glides live as you turn Solar Crown!)
        float goldenBand = exp(-pow((NoL_raw - 0.02) * 5.2, 2.0));
        vec3 peachBlush = vec3(0.98, 0.64, 0.42);
        dayResult = mix(dayResult, dayResult * 0.76 + peachBlush * 0.34, goldenBand * 0.36);

        // Soft luminous silk ocean shimmer (gentle pastel sparkle, never harsh metallic blob!)
        vec3 H = normalize(L + V);
        float NoH = max(dot(N, H), 0.0);
        float softSeaGleam = pow(NoH, 24.0) * 0.16 * isOcean * smoothstep(-0.08, 0.45, NoL_raw) * (1.0 - cloudShadow * 0.7);
        dayResult += vec3(1.0, 0.97, 0.90) * softSeaGleam;

        // 8. NOCTURNE STORYBOOK INDIGO WATERCOLOR NIGHT MODE (Matching hand-painted charm at night!)
        vec3 nightOcean = mix(vec3(0.032, 0.068, 0.165), vec3(0.055, 0.115, 0.245), clamp(brushWash * 0.75 + nearCoast * 0.65, 0.0, 1.0));
        vec3 nightLand = mix(vec3(0.052, 0.092, 0.185), vec3(0.082, 0.132, 0.228), clamp(brushWash * 0.7 + highMountain * 0.45, 0.0, 1.0));
        vec3 nocturneBase = mix(nightLand, nightOcean, isOcean);
        nocturneBase = mix(nocturneBase, vec3(0.16, 0.30, 0.46), inkOutline * 0.45);
        nocturneBase += vec3(paperGrain * 0.28);

        // Authentic NASA Black Marble Warm Storybook Lantern Cities
        vec3 nightTex = texture2D(uNightMap, vUv).rgb;
        float citySignal = max(nightTex.r - nightTex.b * 0.60, 0.0) + max(nightTex.g - nightTex.b * 0.70, 0.0) * 0.45;
        float cityMask = smoothstep(0.025, 0.26, citySignal);
        vec3 goldenLanterns = vec3(1.0, 0.82, 0.48) * pow(cityMask, 0.74) * (2.4 + 1.1 * nightTex.r) * (1.0 - cloudShadow * 0.28);

        float noirDayMask = smoothstep(-0.14, 0.42, NoL_raw);
        float noirNightMask = smoothstep(0.12, -0.20, NoL_raw);
        vec3 noirDayHalf = dayWatercolor * (0.58 + 0.28 * NoL_bump) * vec3(0.86, 0.90, 0.98) * shadowFactor;
        vec3 noirNightHalf = nocturneBase + goldenLanterns * isLand;
        vec3 noirResult = mix(noirNightHalf, noirDayHalf, noirDayMask) + goldenLanterns * isLand * noirNightMask * 0.48;
        // Restrained horizon-blended amber-indigo twilight glow (zero chalky stripe!)
        float grazing = pow(1.0 - NoV, 2.4);
        float noirTerm = exp(-pow((NoL_raw + 0.02) * 14.0, 2.0));
        noirResult += vec3(0.94, 0.56, 0.32) * noirTerm * (0.05 + grazing * 0.44);

        vec3 color = mix(dayResult, noirResult, uNightMix);

        // 9. Dreamy Pearlescent Watercolor Rim Glow (crisp jewel-clear limb!)
        float fresnel = pow(1.0 - NoV, 3.0);
        float sunForward = smoothstep(-0.32, 0.68, NoL_raw);
        vec3 dayRim = mix(vec3(0.68, 0.85, 0.95), vec3(0.98, 0.96, 0.91), fresnel * 0.62);
        vec3 noirRim = mix(vec3(0.18, 0.38, 0.74), vec3(0.54, 0.78, 0.98), sunForward);
        vec3 limbCol = mix(dayRim, noirRim, uNightMix);
        float limbAmt = mix(0.42 * (0.68 + 0.32 * sunForward), 0.70 * (0.22 + 0.78 * sunForward), uNightMix);
        color = mix(color, limbCol, clamp(fresnel * limbAmt, 0.0, 0.78));

        // 10. Crystalline Antipode Core-Tunnel X-Ray Mode
        float alpha = 1.0;
        if (uXrayMix > 0.005) {
          float coastGlow = smoothstep(0.08, 0.42, shoreGrad);
          float rimGlass = pow(1.0 - NoV, 2.3);
          vec3 crystalOcean = vec3(0.08, 0.20, 0.34) * (0.42 + rimGlass * 1.15);
          vec3 crystalLand = vec3(0.28, 0.42, 0.58) * 0.40 + vec3(0.96, 0.82, 0.62) * (coastGlow * 1.1 + rimGlass * 0.6);
          vec3 xrayCol = mix(crystalOcean, crystalLand, isLand) + vec3(0.84, 0.90, 0.98) * rimGlass * 0.55;
          color = mix(color, xrayCol, uXrayMix * 0.90);
          float xrayAlpha = clamp(0.14 + isLand * 0.14 + coastGlow * 0.44 + rimGlass * 0.52, 0.12, 0.86);
          alpha = mix(1.0, xrayAlpha, uXrayMix);
        }

        gl_FragColor = vec4(color, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    depthWrite: true
  })
}

/**
 * Elevated Storybook Gouache Cloud Shell Shader (fluffy warm cream puffs!)
 */
export function createCloudShellMaterial(cloudMap) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uCloudMap: { value: cloudMap },
      uSunDir: { value: new THREE.Vector3(0.68, 0.36, 0.64).normalize() },
      uNightMix: { value: 0.0 }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uCloudMap;
      uniform vec3 uSunDir;
      uniform float uNightMix;
      varying vec2 vUv;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;

      void main() {
        float a = texture2D(uCloudMap, vUv).a;
        if (a < 0.03) discard;

        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float NoL = dot(N, normalize(uSunDir));
        float NoV = max(dot(N, V), 0.0);

        float dayLit = mix(0.84, 1.02, smoothstep(-0.42, 0.72, NoL));
        float noirLit = smoothstep(-0.12, 0.38, NoL);
        float twilight = exp(-pow((NoL - 0.02) * 8.0, 2.0));

        vec3 dayCol = mix(vec3(0.90, 0.93, 0.98), vec3(1.0, 0.99, 0.96), dayLit);
        dayCol = mix(dayCol, vec3(1.0, 0.84, 0.74), twilight * 0.28);
        vec3 noirCol = mix(vec3(0.09, 0.14, 0.26), vec3(0.90, 0.93, 0.98), noirLit) + vec3(0.96, 0.62, 0.42) * twilight * 0.38;
        vec3 col = mix(dayCol, noirCol, uNightMix);

        float alpha = a * mix(0.46, 0.30 * (0.30 + 0.70 * noirLit), uNightMix) * smoothstep(0.04, 0.30, NoV);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false
  })
}

/**
 * Dreamy Pastel Watercolor Outer Atmosphere Halo
 */
export function createAtmosphereMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uSunDir: { value: new THREE.Vector3(0.68, 0.36, 0.64).normalize() },
      uNightMix: { value: 0.0 }
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir;
      uniform float uNightMix;
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(vViewDir);
        float rim = clamp(0.60 + dot(N, V), 0.0, 1.0);
        float glow = pow(rim, 4.8);
        float sunSide = smoothstep(-0.34, 0.74, dot(N, normalize(uSunDir)));

        vec3 dayCol = mix(vec3(0.66, 0.84, 0.94), vec3(0.92, 0.96, 0.98), sunSide);
        vec3 noirCol = mix(vec3(0.18, 0.36, 0.72), vec3(0.52, 0.78, 1.0), sunSide);
        vec3 col = mix(dayCol, noirCol, uNightMix);

        float alpha = glow * mix(0.36 * (0.50 + 0.50 * sunSide), 0.82 * (0.20 + 0.80 * sunSide), uNightMix);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending
  })
}

/**
 * Whisper-Delicate Polar Aurora Veil (pastel mint & ice-blue watercolor ribbons in Night mode!)
 */
export function createAuroraMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0.0 },
      uSunDir: { value: new THREE.Vector3(0.68, 0.36, 0.64).normalize() },
      uNightMix: { value: 0.0 }
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldNormal;
      varying vec3 vLocalDir;
      varying vec3 vWorldPos;
      void main() {
        vLocalDir = normalize(position);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform float uNightMix;
      varying vec3 vWorldNormal;
      varying vec3 vLocalDir;
      varying vec3 vWorldPos;

      void main() {
        if (uNightMix < 0.05) discard;
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float NoL = dot(N, normalize(uSunDir));
        float nightSide = smoothstep(0.02, -0.26, NoL);
        if (nightSide < 0.01) discard;

        float lat = asin(clamp(vLocalDir.y, -1.0, 1.0)) * 57.29578;
        float lng = atan(vLocalDir.z, -vLocalDir.x);

        float wave = sin(lng * 3.0 + uTime * 0.22) * 2.2 + cos(lng * 5.0 - uTime * 0.18) * 1.1;
        float absLat = abs(lat) + wave * 0.45;
        float ovalBand = exp(-pow((absLat - 70.5) / 3.8, 2.0));
        if (ovalBand < 0.02) discard;

        float curtains =
          0.55 * sin(lng * 12.0 + uTime * 0.55 + sin(lng * 4.0 - uTime * 0.3) * 1.8) +
          0.45 * sin(lng * 22.0 - uTime * 0.85 + absLat * 0.35);
        float rays = smoothstep(-0.1, 0.95, curtains);

        vec3 emerald = vec3(0.32, 0.90, 0.74);
        vec3 ice = vec3(0.48, 0.80, 0.98);
        vec3 col = mix(emerald, ice, rays * 0.55);

        float softEdge = smoothstep(0.08, 0.42, max(dot(N, V), 0.0));
        float alpha = ovalBand * (0.22 + 0.78 * rays) * nightSide * uNightMix * softEdge * 0.26;
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.32));
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide
  })
}

/**
 * Animated Geodesic Flight Trajectory Tube Shader (warm honey-gold ribbon!)
 */
export function createFlightArcMaterial(isNight, phaseOffset = 0) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0.0 },
      uPhase: { value: phaseOffset },
      uBaseColor: { value: new THREE.Color(isNight ? 0xd8be92 : 0xb88642) },
      uPulseColor: { value: new THREE.Color(isNight ? 0xfff3d6 : 0xf7d794) }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uPhase;
      uniform vec3 uBaseColor;
      uniform vec3 uPulseColor;
      varying vec2 vUv;

      void main() {
        float head = fract(uTime * 0.24 + uPhase);
        float dist = fract(head - vUv.x);
        float trail = exp(-dist * 8.0) * smoothstep(0.0, 0.015, dist);
        float spark = exp(-min(dist, 1.0 - dist) * 44.0);
        float edgeFade = smoothstep(0.0, 0.06, vUv.x) * smoothstep(1.0, 0.94, vUv.x);
        vec3 col = mix(uBaseColor, uPulseColor, clamp(trail * 0.9 + spark * 1.2, 0.0, 1.0));
        float alpha = (0.34 + trail * 0.54 + spark * 0.68) * edgeFade;
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.94));
      }
    `,
    transparent: true,
    depthWrite: false
  })
}

/**
 * Molten Champagne-Gold Inner Planetary Core Shader (revealed inside crystalline X-Ray Earth)
 */
export function createPlanetaryCoreMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0.0 },
      uOpacity: { value: 0.0 }
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormal;
      varying vec3 vViewDir;
      varying vec3 vPos;
      void main() {
        vPos = normalize(position);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vNormal = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uOpacity;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      varying vec3 vPos;

      void main() {
        if (uOpacity < 0.01) discard;
        float NoV = max(dot(normalize(vNormal), normalize(vViewDir)), 0.0);
        float swirl = sin(vPos.x * 8.0 + uTime * 1.2) * cos(vPos.y * 9.0 - uTime * 0.9) * sin(vPos.z * 7.0 + uTime * 0.7);
        vec3 innerIvory = vec3(1.0, 0.95, 0.84);
        vec3 champagne = vec3(0.95, 0.66, 0.30);
        vec3 ember = vec3(0.82, 0.34, 0.16);
        vec3 col = mix(ember, champagne, pow(NoV, 0.75));
        col = mix(col, innerIvory, pow(NoV, 2.2) * (0.76 + 0.24 * swirl));
        gl_FragColor = vec4(col, uOpacity * (0.45 + 0.55 * pow(NoV, 0.65)));
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  })
}

/**
 * Straight-Through-Earth Antipode Laser Tunnel Beam Shader
 */
export function createTunnelBeamMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0.0 },
      uOpacity: { value: 0.0 }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uOpacity;
      varying vec2 vUv;

      void main() {
        if (uOpacity < 0.01) discard;
        float pulse1 = exp(-pow(fract(vUv.x - uTime * 0.65) - 0.5, 2.0) * 34.0);
        float pulse2 = exp(-pow(fract(vUv.x - uTime * 0.65 + 0.5) - 0.5, 2.0) * 40.0);
        vec3 col = mix(vec3(0.92, 0.76, 0.48), vec3(1.0, 0.98, 0.90), clamp(pulse1 + pulse2, 0.0, 1.0));
        float alpha = uOpacity * (0.46 + 0.54 * clamp(pulse1 + pulse2, 0.0, 1.0));
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  })
}

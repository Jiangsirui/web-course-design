import * as THREE from 'three'

/**
 * Physically-Based Hyper-Realistic Deformable 3D Mylar Foil Booster Pack ShaderMaterial
 * - True 3D Z-pillowed pouch with sharp heat-weld grooves, serrated top/bottom edges & micro-AO crimp ridges
 * - Live elastic drag tension wrinkles radiating from the active tear tip (uPullTension, uTearVel)
 * - True spiral-arch 3D vertex-curling foil peel strip & expanding silver-lined pouch mouth cavity
 * - Progressive pouch belly deflation (uCardSlideOut) as the rigid card slides out of the bag!
 * - Dual-lobe Mylar reflection: crisp polymer film clearcoat + velvety anisotropic brushed aluminum
 */
export function createFoilPackMaterial({
  albedoMap,
  foilMaskMap,
  isCap = false,
  isBack = false,
  accentHex = '#dfc087'
}) {
  return new THREE.ShaderMaterial({
    transparent: true,
    side: THREE.DoubleSide,
    uniforms: {
      uMap: { value: albedoMap },
      uFoilMask: { value: foilMaskMap },
      uTearProgress: { value: 0.0 },
      uIsCap: { value: isCap ? 1.0 : 0.0 },
      uIsBack: { value: isBack ? 1.0 : 0.0 },
      uMouthOpen: { value: 0.0 },
      uPullTension: { value: 0.0 },
      uTearVel: { value: 0.0 },
      uCardSlideOut: { value: 0.0 },
      uAccent: { value: new THREE.Color(accentHex) },
      uInnerGlowColor: { value: new THREE.Color('#d8e6f5') },
      uInnerGlowStrength: { value: 0.0 },
      uTime: { value: 0.0 }
    },
    vertexShader: /* glsl */ `
      uniform float uTearProgress;
      uniform float uIsCap;
      uniform float uIsBack;
      uniform float uMouthOpen;
      uniform float uPullTension;
      uniform float uTearVel;
      uniform float uCardSlideOut;
      uniform float uTime;

      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      varying float vTearDist;
      varying float vCrimpZone;
      varying float vCrimpValley;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float noise2D(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float amp = 0.5;
        for (int i = 0; i < 4; i++) {
          v += amp * noise2D(p);
          p *= 2.06;
          amp *= 0.48;
        }
        return v;
      }

      // Authentic micro-jagged laminated Mylar tear seam contour
      float tearSeamY(float u) {
        float zig = sin(u * 96.0) * 0.0034 + sin(u * 231.0 + 1.4) * 0.0019 + sin(u * 417.0) * 0.0008;
        return 0.845 + zig;
      }

      // True 3D Mylar foil pouch surface height
      float foilZ(vec2 uv) {
        float dir = uIsBack > 0.5 ? -1.0 : 1.0;

        // Top & bottom heat-sealed flat flanges
        float topCrimp = smoothstep(0.924, 0.944, uv.y);
        float botCrimp = 1.0 - smoothstep(0.056, 0.076, uv.y);
        float crimpMask = clamp(topCrimp + botCrimp, 0.0, 1.0);

        // Pressed horizontal heat-weld indentation trench separating crimp from air-filled belly (strictly < 0.011 base offset!)
        float topWeld = exp(-pow((uv.y - 0.924) * 56.0, 2.0));
        float botWeld = exp(-pow((uv.y - 0.076) * 56.0, 2.0));
        float weldTrench = (topWeld + botWeld) * 0.0062;

        // Fine physical 3D sinusoidal vertical crimp teeth + subtle cross-press bar
        float crimpRibs = sin(uv.x * 235.0) * 0.0068 * crimpMask;
        float horizPress = sin(uv.y * 280.0) * 0.0014 * crimpMask;

        // Plump air-cushioned belly tight over the rigid collector card inside
        // Progressively DEFLATES from bottom upward as card slides out of the foil pouch!
        float bodyV = clamp((uv.y - 0.074) / 0.852, 0.0, 1.0);
        float sx = sin(clamp(uv.x, 0.0, 1.0) * 3.14159265);
        float sy = sin(bodyV * 3.14159265);
        float vacateFront = 1.0 - smoothstep(uCardSlideOut * 1.15 - 0.18, uCardSlideOut * 1.15 + 0.16, bodyV);
        float deflateScale = mix(1.0, 0.34, vacateFront * uCardSlideOut);
        float belly = pow(max(sx, 0.0), 0.46) * pow(max(sy, 0.0), 0.32) * 0.172 * deflateScale;

        // Soft post-extraction crumple fold when bag empties
        float emptyCrumple = uCardSlideOut * (fbm(uv * vec2(7.0, 9.0) + vec2(1.3, 0.7)) - 0.5) * 0.042 * (1.0 - crimpMask) * vacateFront;

        // Pristine, factory-fresh taut Mylar surface over the card (ZERO crumpled/old noise when sealed!)
        // Only ultra-subtle sleek corner tension curvature near the heat seals; dramatic folds emerge LIVE when tearing!
        float edgeTension = pow(1.0 - pow(sy, 0.65), 1.85) * (1.0 - crimpMask);
        float cornerPinch = (1.0 - sx) * edgeTension;
        float diagFold = sin((uv.x * 14.0 - uv.y * 8.0) + fbm(uv * 5.0) * 1.4) * 0.0022 * cornerPinch;
        float fineWr = (fbm(uv * vec2(8.0, 11.0)) - 0.5) * (0.0012 + edgeTension * 0.0055 + cornerPinch * 0.0065);

        // LIVE ELASTIC DRAG STRESS WRINKLES radiating outward from the active tear point!
        vec2 tearTip = vec2(clamp(uTearProgress, 0.02, 0.98), 0.845);
        vec2 toTip = uv - tearTip;
        float tipDist = length(toTip * vec2(1.0, 1.35));
        float tipAngle = atan(toTip.y, toTip.x);
        float stressFalloff = exp(-tipDist * 5.2) * uPullTension * (1.0 - uIsCap) * (1.0 - crimpMask);
        float stressRipples = sin(tipAngle * 9.0 + tipDist * 26.0) * 0.019 * stressFalloff;

        // Real vertical back fin-seal flap on reverse side of Mylar pouch
        float backFin = uIsBack > 0.5 ? exp(-pow((uv.x - 0.5) * 28.0, 2.0)) * 0.024 * (1.0 - crimpMask) : 0.0;

        // 3D pouch mouth bowing outward organically when torn so you peer down inside the aluminum cavity
        float openZone = smoothstep(0.60, 0.845, uv.y) * (1.0 - uIsCap);
        float tearActive = smoothstep(0.0, 0.025, uTearProgress);
        float tornHere = smoothstep(uv.x - 0.04, uv.x + 0.07, uTearProgress) * tearActive;
        float lipFlex = smoothstep(0.76, 0.845, uv.y) * (1.0 - uIsCap) * uPullTension * tornHere * (uIsBack < 0.5 ? 0.042 : 0.015);
        float mouthBow = openZone * (0.068 * tornHere + 0.105 * uMouthOpen) * sx + lipFlex;

        return dir * (0.011 + belly + fineWr + diagFold + emptyCrumple + stressRipples + mouthBow + backFin - weldTrench) + crimpRibs + horizPress;
      }

      void main() {
        vUv = uv;
        vec3 pos = position;

        float topCrimp = smoothstep(0.924, 0.944, uv.y);
        float botCrimp = 1.0 - smoothstep(0.056, 0.076, uv.y);
        vCrimpZone = clamp(topCrimp + botCrimp, 0.0, 1.0);
        // Micro ambient occlusion valley mask inside each vertical heat-seal crimp groove
        vCrimpValley = (0.5 - 0.5 * sin(uv.x * 235.0)) * vCrimpZone;

        float z0 = foilZ(uv);
        pos.z += z0;

        // Smooth finite-difference surface normal from displaced 3D foil mesh
        float eps = 0.0028;
        float zx = foilZ(uv + vec2(eps, 0.0));
        float zy = foilZ(uv + vec2(0.0, eps));
        vec3 tX = normalize(vec3(eps * 2.56, 0.0, zx - z0));
        vec3 tY = normalize(vec3(0.0, eps * 3.84, zy - z0));
        vec3 displacedNormal = normalize(cross(tX, tY));
        if (uIsBack > 0.5) displacedNormal = -displacedNormal;

        float seamY = tearSeamY(uv.x);
        vTearDist = uv.y - seamY;

        // Subtle live elastic shear right beneath active tear tip when pulling hard
        if (uIsCap < 0.5 && uPullTension > 0.001) {
          float nearSeam = smoothstep(0.68, 0.845, uv.y);
          float nearTip = exp(-pow((uv.x - uTearProgress) * 4.5, 2.0));
          pos.x += nearSeam * nearTip * uPullTension * 0.036;
          pos.y += nearSeam * nearTip * uPullTension * 0.018;
        }

        // TRUE 3D ROLLED-FOIL SPIRAL ARCH PEEL along the tearing upper strip!
        // Pinned strictly to the tear seam ahead of uTearProgress; curls forward & arches gracefully behind it!
        if (uIsCap > 0.5 && (uTearProgress > 0.001 || uPullTension > 0.001)) {
          float behind = max(0.0, uTearProgress - uv.x);
          // Slight pre-tear elastic corner bend on the very left notch before laminate snaps
          float preBend = smoothstep(0.18, 0.0, uv.x) * uPullTension * (1.0 - smoothstep(0.0, 0.14, uTearProgress)) * 0.22;
          float peel = clamp(behind * 1.42 + preBend, 0.0, 1.18);
          float sp = smoothstep(0.0, 1.0, min(peel, 1.0));
          float extraArch = max(0.0, peel - 0.55);

          float above = max(0.0, uv.y - seamY);
          float flutter = sin(uTime * 19.0 + uv.x * 16.0) * 0.018 * sp * clamp(uTearVel, 0.0, 1.5);
          float curlAngle = sp * 1.62 + extraArch * 0.45 + flutter;
          float twistAngle = sp * 0.24;

          // Physical rolled strip arc: rises up, curls forward toward camera, rolls slightly around X & Y
          pos.y += sp * 0.34 + sin(curlAngle) * above * 1.52 + extraArch * 0.14;
          pos.z += (1.0 - cos(curlAngle)) * 0.52 + sp * 0.22 + sin(twistAngle) * above * 0.55;
          pos.x += sp * 0.18 + extraArch * 0.12;

          float c = cos(-curlAngle * 0.78);
          float s = sin(-curlAngle * 0.78);
          displacedNormal = normalize(vec3(
            displacedNormal.x + sp * 0.18,
            displacedNormal.y * c - displacedNormal.z * s,
            displacedNormal.y * s + displacedNormal.z * c
          ));
        }

        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        vViewPos = -mvPosition.xyz;
        vNormalView = normalize(normalMatrix * displacedNormal);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform sampler2D uFoilMask;
      uniform float uTearProgress;
      uniform float uIsCap;
      uniform float uIsBack;
      uniform vec3 uAccent;
      uniform vec3 uInnerGlowColor;
      uniform float uInnerGlowStrength;

      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      varying float vTearDist;
      varying float vCrimpZone;
      varying float vCrimpValley;

      float D_GGX(float NoH, float roughness) {
        float a = roughness * roughness;
        float a2 = a * a;
        float d = (NoH * NoH * (a2 - 1.0) + 1.0);
        return a2 / (3.14159265 * d * d + 1e-5);
      }

      // High-contrast dual-strip photographic studio softbox environment (LINEAR space)
      vec3 sampleStudioEnv(vec3 R, float roughness) {
        float blur = mix(0.035, 0.28, roughness);
        // Primary overhead-left softbox strip
        float sb1 = smoothstep(0.32 - blur, 0.68 + blur, dot(R, normalize(vec3(-0.54, 0.58, 0.61))));
        // Secondary cool right vertical rim strip
        float sb2 = smoothstep(0.44 - blur, 0.78 + blur, dot(R, normalize(vec3(0.76, 0.14, 0.63))));
        // Crisp narrow overhead studio catchlight strip (gives laminated polymer clearcoat snap!)
        float overhead = exp(-pow((R.y - 0.56) * 3.8, 2.0)) * smoothstep(-0.25, 0.7, R.z) * 0.48;
        // Subtle warm bounce card below
        float bounce = smoothstep(-0.45, 0.25, R.y) * 0.068;
        vec3 studio = vec3(0.020, 0.026, 0.036) + vec3(bounce);
        studio += sb1 * vec3(1.14, 1.08, 0.99) * 0.95;
        studio += sb2 * vec3(0.72, 0.88, 1.10) * 0.56;
        studio += overhead * vec3(1.0, 0.98, 0.96);
        return studio;
      }

      // Vibrant luminous pearl-iridescent holographic foil dispersion (fresh brand-new collector pack sheen!)
      vec3 naturalThinFilm(float phase) {
        vec3 srgb = 0.60 + 0.40 * cos(6.28318 * (phase * vec3(1.0, 1.14, 1.30) + vec3(0.05, 0.30, 0.62)));
        vec3 pearly = mix(vec3(0.92, 0.94, 0.98), srgb, 0.68);
        return pow(max(pearly, vec3(0.0)), vec3(2.2));
      }

      void main() {
        if (uIsCap > 0.5 && vTearDist < 0.0) discard;
        if (uIsCap < 0.5 && vTearDist > 0.0) discard;

        // Authentic fine sawtooth pinked edges along very top & bottom of foil booster pack!
        float toothWave = abs(fract(vUv.x * 38.0) - 0.5) * 2.0;
        bool topToothCut = vUv.y > (0.9935 + toothWave * 0.0062);
        bool botToothCut = vUv.y < (0.0065 - toothWave * 0.0062);
        if (topToothCut || botToothCut) discard;

        // Physical V-notch tear cutouts on left & right seam
        bool leftNotch = (vUv.x < 0.034) && (abs(vTearDist) < (0.034 - vUv.x) * 0.62);
        bool rightNotch = (vUv.x > 0.966) && (abs(vTearDist) < (vUv.x - 0.966) * 0.62);
        if (leftNotch || rightNotch) discard;

        vec2 sampleUv = uIsBack > 0.5 ? vec2(1.0 - vUv.x, vUv.y) : vUv;
        vec3 baseColor = texture2D(uMap, sampleUv).rgb;
        float foilStamp = texture2D(uFoilMask, sampleUv).r;

        // Inside face of torn Mylar is authentic brushed silver aluminum foil lining + rarity cavity light spill!
        bool isOuterFace = (uIsBack > 0.5) ? (!gl_FrontFacing) : gl_FrontFacing;
        if (!isOuterFace) {
          vec3 N = normalize(-vNormalView);
          vec3 V = normalize(vViewPos);
          vec3 R = reflect(-V, N);
          float fineBrushIn = sin(vUv.y * 420.0) * 0.015;
          vec3 inner = vec3(0.16, 0.18, 0.21) + sampleStudioEnv(normalize(R + vec3(0.0, fineBrushIn, 0.0)), 0.26) * 0.54;
          float mouthGlowZone = smoothstep(0.54, 0.85, vUv.y) * smoothstep(0.04, 0.32, uTearProgress);
          inner += uInnerGlowColor * uInnerGlowStrength * mouthGlowZone * 0.92;
          gl_FragColor = vec4(inner, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          return;
        }

        // Anisotropic brushed aluminum grain (subtle directional satin sheen)
        float brush = sin(vUv.x * 320.0) * 0.011 + sin(vUv.y * 190.0) * 0.006;
        vec3 N = normalize(vNormalView + vec3(brush, brush * 0.45, 0.0));
        vec3 V = normalize(vViewPos);
        float NoV = max(dot(N, V), 0.001);
        vec3 R = reflect(-V, N);

        // Fresh pristine luminous studio lighting: keeps vibrant jewel cover art vivid & radiant!
        // Lobe 1: Velvety luminous foil print + holographic pearl-prism sheen on stamped filigree & crimp flanges
        // Lobe 2: Crisp glassy clear polymer film softbox catchlight sliding smoothly over the taut belly
        float baseRough = mix(0.28, 0.14, max(foilStamp, vCrimpZone));
        vec3 envMetal = sampleStudioEnv(R, baseRough);
        vec3 envClearCoat = sampleStudioEnv(R, 0.10);

        vec3 L1 = normalize(vec3(-0.48, 0.58, 0.85));
        vec3 L2 = normalize(vec3(0.66, -0.18, 0.75));
        float NoL1 = max(dot(N, L1), 0.0);
        float NoL2 = max(dot(N, L2), 0.0);
        float specMetal = D_GGX(max(dot(N, normalize(L1 + V)), 0.0), baseRough) * 0.12 +
                          D_GGX(max(dot(N, normalize(L2 + V)), 0.0), baseRough * 1.15) * 0.06;
        float specCoat = D_GGX(max(dot(N, normalize(L1 + V)), 0.0), 0.11) * 0.075;

        // Schlick Fresnel grazing reflectance
        float F0 = mix(0.10, 0.64, max(foilStamp, vCrimpZone * 0.85));
        float fresnel = F0 + (1.0 - F0) * pow(1.0 - NoV, 3.8);
        float coatFresnel = 0.04 + 0.34 * pow(1.0 - NoV, 4.2);

        // Clean crisp micro-fluting AO strictly inside heat-seal crimp valleys (bright, never muddy!)
        float crimpAO = 1.0 - vCrimpValley * 0.22;

        float phase = (1.0 - NoV) * 1.45 + R.x * 0.68 + R.y * 0.42 + (vUv.x * 0.2 - vUv.y * 0.15);
        vec3 prism = naturalThinFilm(phase);
        // Clean gleaming metallic tint for stamped hot-foil & crimp flanges (champagne/pearl/iridescent)
        vec3 metalTint = mix(baseColor * 1.15 + vec3(0.18), uAccent, 0.36 + 0.46 * max(foilStamp, vCrimpZone));
        vec3 crimpSheen = mix(uAccent, prism, 0.48) * vCrimpZone;

        // Luminous true-color diffuse so vibrant illustrated pack cover glows fresh & crisp!
        vec3 diffuse = baseColor * (0.68 + 0.36 * NoL1 + 0.14 * NoL2) * (1.0 - foilStamp * 0.22) * crimpAO;
        vec3 reflection = envMetal * mix(metalTint, prism, 0.42 * foilStamp + 0.38 * vCrimpZone) * fresnel * (0.36 + 0.64 * max(foilStamp, vCrimpZone)) * crimpAO;
        vec3 clearcoat = envClearCoat * coatFresnel * (0.24 + 0.20 * (1.0 - vCrimpZone));
        vec3 specular = (specMetal * mix(metalTint, prism, 0.35 * foilStamp) * (0.38 + 0.72 * max(foilStamp, vCrimpZone)) + specCoat * vec3(1.0, 0.99, 0.97)) * crimpAO;

        vec3 color = diffuse + reflection + clearcoat + specular + crimpSheen * envMetal * 0.16 * crimpAO;

        // Exposed bright raw silver-aluminum fibrous cut edge along the freshly torn jagged lip!
        float edgeBand = smoothstep(0.009, 0.0, abs(vTearDist));
        float tornHere = smoothstep(vUv.x - 0.025, vUv.x + 0.035, uTearProgress) * smoothstep(0.0, 0.025, uTearProgress);
        vec3 cutEdgeCol = vec3(0.62, 0.67, 0.74) + envClearCoat * 0.36 + uInnerGlowColor * uInnerGlowStrength * 0.95;
        color = mix(color, cutEdgeCol, edgeBand * tornHere * 0.94);

        gl_FragColor = vec4(color, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  })
}

/**
 * Physically-Based Thin-Film Iridescent Holographic Card ShaderMaterial
 * - Central-difference smooth emboss normal sampling (zero 2x2 dFdx staircasing!)
 * - Analytic studio softbox reflections + Schlick Fresnel grazing clearcoat
 * - Natural, restrained optical thin-film color shift that only comes alive as you tilt
 * - Artwork window preserves crystal-clear, un-washed-out museum print tones
 */
export function createHoloCardMaterial({
  albedoMap,
  foilMaskMap,
  rarity = 'SR'
}) {
  const tier = rarity === 'SSR' ? 2.0 : rarity === 'SR' ? 1.0 : 0.0
  const holoIntensity = rarity === 'SSR' ? 1.15 : rarity === 'SR' ? 0.85 : 0.25
  return new THREE.ShaderMaterial({
    transparent: false,
    uniforms: {
      uAlbedo: { value: albedoMap },
      uFoilMask: { value: foilMaskMap },
      uHoloStrength: { value: holoIntensity },
      uRarityTier: { value: tier },
      uTime: { value: 0.0 }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;

      void main() {
        vUv = uv;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPosition.xyz;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uAlbedo;
      uniform sampler2D uFoilMask;
      uniform float uHoloStrength;
      uniform float uRarityTier;
      uniform float uTime;

      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;

      float hash21(vec2 p) {
        p = fract(p * vec2(234.34, 435.345));
        p += dot(p, p + 34.23);
        return fract(p.x * p.y);
      }

      float noise2D(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
          mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }

      float D_GGX(float NoH, float roughness) {
        float a = roughness * roughness;
        float a2 = a * a;
        float d = (NoH * NoH * (a2 - 1.0) + 1.0);
        return a2 / (3.14159265 * d * d + 1e-5);
      }

      // Studio softbox reflection environment in LINEAR space
      vec3 sampleCardStudio(vec3 R, float roughness) {
        float b = mix(0.03, 0.26, roughness);
        float bar1 = smoothstep(0.28 - b, 0.72 + b, dot(R, normalize(vec3(-0.46, 0.56, 0.68))));
        float bar2 = smoothstep(0.45 - b, 0.82 + b, dot(R, normalize(vec3(0.66, -0.18, 0.72))));
        float diag = exp(-pow((R.x * 1.35 + R.y * 0.82) * 3.1, 2.0)) * 0.52;
        vec3 env = vec3(0.018, 0.024, 0.034);
        env += bar1 * vec3(1.15, 1.09, 1.00) * 0.92;
        env += bar2 * vec3(0.70, 0.88, 1.12) * 0.48;
        env += diag * vec3(0.96, 0.98, 1.04);
        return env;
      }

      // Tier 1 (SR): Polar Sapphire Prism (glacier cyan -> cobalt indigo -> soft violet)
      vec3 coolSapphirePrism(float phase) {
        vec3 spectral = 0.54 + 0.46 * cos(6.28318 * (phase * vec3(0.85, 1.05, 1.22) + vec3(0.52, 0.68, 0.86)));
        vec3 coolTint = mix(vec3(0.72, 0.86, 0.98), spectral * vec3(0.82, 0.96, 1.12), 0.68);
        return pow(max(coolTint, vec3(0.0)), vec3(2.2));
      }

      // Tier 2 (SSR): Sovereign 24K Gold & Full-Spectrum Museum Prism
      vec3 sovereignGoldPrism(float phase) {
        vec3 spectral = 0.55 + 0.45 * cos(6.28318 * (phase * vec3(1.0, 1.16, 1.34) + vec3(0.02, 0.24, 0.52)));
        vec3 goldRich = mix(vec3(0.98, 0.86, 0.56), spectral, 0.72);
        return pow(max(goldRich, vec3(0.0)), vec3(2.2));
      }

      void main() {
        vec3 albedo = texture2D(uAlbedo, vUv).rgb;
        // R = selective foil stamp mask, G = clearcoat smoothness, B = embossed height
        vec3 mask = texture2D(uFoilMask, vUv).rgb;
        float foilMask = mask.r;
        float smoothMask = mask.g;

        // Smooth central-difference emboss micro-bevel normals
        vec2 texel = vec2(1.5 / 1024.0, 1.5 / 1436.0);
        float hL = texture2D(uFoilMask, vUv - vec2(texel.x, 0.0)).b;
        float hR = texture2D(uFoilMask, vUv + vec2(texel.x, 0.0)).b;
        float hD = texture2D(uFoilMask, vUv - vec2(0.0, texel.y)).b;
        float hU = texture2D(uFoilMask, vUv + vec2(0.0, texel.y)).b;
        float embossScale = uRarityTier > 1.5 ? 2.1 : (uRarityTier > 0.5 ? 1.55 : 0.9);
        float dHx = (hR - hL) * embossScale;
        float dHy = (hU - hD) * embossScale;

        // Fine satin paper / brushed foil micro-texture
        float micro = (noise2D(vUv * vec2(260.0, 360.0)) - 0.5) * mix(0.018, 0.036, foilMask);
        float fineBrush = (noise2D(vec2(vUv.x * 420.0, vUv.y * 38.0)) - 0.5) * 0.036 * foilMask;

        vec3 N = normalize(vNormalView + vec3(-dHx + fineBrush + micro, -dHy + micro, 0.0));
        vec3 V = normalize(vViewPos);
        float NoV = max(dot(N, V), 0.001);
        vec3 R = reflect(-V, N);

        float roughness = mix(0.52, uRarityTier > 1.5 ? 0.13 : (uRarityTier > 0.5 ? 0.17 : 0.28), foilMask);
        roughness = mix(roughness, 0.34, smoothMask * (1.0 - foilMask));

        vec3 L1 = normalize(vec3(-0.44, 0.54, 0.90));
        vec3 L2 = normalize(vec3(0.62, -0.24, 0.78));
        float NoL1 = max(dot(N, L1), 0.0);
        float NoL2 = max(dot(N, L2), 0.0);
        float spec1 = D_GGX(max(dot(N, normalize(L1 + V)), 0.0), roughness) * 0.14;
        float spec2 = D_GGX(max(dot(N, normalize(L2 + V)), 0.0), roughness * 1.2) * 0.07;

        float tiltFactor = clamp((1.0 - NoV) * 2.5 + abs(R.x) * 0.72, 0.0, 1.0);
        float fresnel = pow(1.0 - NoV, 3.2);
        vec3 studioEnv = sampleCardStudio(R, roughness);
        vec3 litDiffuse = albedo * (0.72 + 0.30 * NoL1 + 0.10 * NoL2);

        float stampOnly = smoothstep(0.42, 0.85, foilMask);
        vec3 color = vec3(0.0);

        if (uRarityTier < 0.5) {
          // === R TIER: Museum Satin Paper & Quiet Brushed Platinum Silver (NO rainbow!) ===
          vec3 silverRefl = studioEnv * vec3(0.76, 0.80, 0.84) * foilMask * (0.14 + 0.36 * tiltFactor);
          vec3 artCoat = studioEnv * (1.0 - foilMask) * (0.015 + 0.11 * fresnel) * smoothMask;
          vec3 specHL = (spec1 * vec3(1.0, 0.98, 0.96) + spec2 * vec3(0.88, 0.92, 0.98)) * mix(0.08, 0.42, foilMask);
          vec3 embossRim = vec3(0.95, 0.97, 1.0) * (abs(dHx) + abs(dHy)) * 0.12 * foilMask;
          color = litDiffuse * (1.0 - foilMask * 0.10) + silverRefl + artCoat + specHL + embossRim;
        } else if (uRarityTier < 1.5) {
          // === SR TIER: Polar Sapphire Prism & Crisp Ice-Silver Celestial Foil ===
          float filmPhase = (1.0 - NoV) * 1.95 + R.x * 0.92 + R.y * 0.52 + (vUv.x * 0.24 - vUv.y * 0.16) + fineBrush * 2.4;
          vec3 prism = coolSapphirePrism(filmPhase);

          // Crisp diagonal sapphire sheen sweep
          float sweepBand = exp(-pow((vUv.x * 0.9 + vUv.y * 0.6 - 0.75 + R.x * 0.65) * 4.2, 2.0)) * stampOnly;

          vec2 flakeGrid = floor(vUv * vec2(150.0, 210.0));
          float flakeSeed = hash21(flakeGrid);
          float flakePhase = hash21(flakeGrid + vec2(31.7, 19.3)) * 6.283;
          float flakeAlign = smoothstep(0.958, 0.996, sin(R.x * 5.2 + R.y * 4.4 + flakePhase) * 0.5 + 0.5);
          float sparkle = flakeAlign * step(0.70, flakeSeed) * stampOnly * tiltFactor;

          vec3 foilRefl = studioEnv * prism * foilMask * uHoloStrength * (0.18 + 0.88 * tiltFactor);
          vec3 sweepGlow = vec3(0.45, 0.76, 1.05) * sweepBand * (0.14 + 0.35 * tiltFactor);
          vec3 artCoat = studioEnv * (1.0 - foilMask) * (0.02 + 0.16 * fresnel) * smoothMask;
          vec3 specHL = (spec1 * vec3(0.96, 0.98, 1.0) + spec2 * vec3(0.72, 0.88, 1.08)) * mix(0.14, 0.92, foilMask);
          vec3 embossRim = vec3(0.84, 0.94, 1.0) * (abs(dHx) + abs(dHy)) * (0.18 + 0.38 * spec1) * (0.35 + 0.65 * foilMask);
          vec3 sparkleHL = vec3(0.85, 0.96, 1.0) * sparkle * 0.55;

          color = litDiffuse * (1.0 - foilMask * 0.24) + foilRefl + sweepGlow + artCoat + specHL + embossRim + sparkleHL;
        } else {
          // === SSR TIER: Sovereign Forged 24K Gold + Full-Spectrum Prism + Animated Golden Sheen + Starbursts ===
          float filmPhase = (1.0 - NoV) * 2.15 + R.x * 1.05 + R.y * 0.62 + (vUv.x * 0.28 - vUv.y * 0.18) + fineBrush * 3.0 + sin(uTime * 0.55) * 0.08;
          vec3 prism = sovereignGoldPrism(filmPhase);

          // Living slow-breathing golden light ribbon gliding across the forged gold frame & astrolabe
          float ribbonPos = fract(uTime * 0.18) * 2.4 - 0.7;
          float diagCoord = vUv.x * 0.85 + vUv.y * 0.55;
          float goldRibbon = exp(-pow((diagCoord - ribbonPos) * 5.2, 2.0)) * stampOnly;
          float tiltRibbon = exp(-pow((diagCoord - 0.7 + R.x * 0.75) * 4.4, 2.0)) * stampOnly;

          // Rich micro-sparkle + starburst gold flakes on hot-stamped areas
          vec2 flakeGrid = floor(vUv * vec2(140.0, 196.0));
          float flakeSeed = hash21(flakeGrid);
          float flakePhase = hash21(flakeGrid + vec2(31.7, 19.3)) * 6.283;
          float flakeAlign = smoothstep(0.948, 0.995, sin(R.x * 5.6 + R.y * 4.8 + uTime * 0.6 + flakePhase) * 0.5 + 0.5);
          float sparkle = flakeAlign * step(0.64, flakeSeed) * stampOnly * (0.25 + 0.85 * tiltFactor);

          vec3 foilRefl = studioEnv * prism * foilMask * uHoloStrength * (0.28 + 1.02 * tiltFactor);
          vec3 ribbonHL = vec3(1.18, 0.92, 0.48) * (goldRibbon * 0.28 + tiltRibbon * 0.34 * (0.3 + tiltFactor));
          vec3 artCoat = studioEnv * (1.0 - foilMask) * (0.025 + 0.20 * fresnel) * smoothMask;
          vec3 specHL = (spec1 * vec3(1.08, 0.96, 0.76) + spec2 * vec3(0.95, 0.88, 1.0)) * mix(0.16, 1.15, foilMask);
          vec3 embossRim = vec3(1.15, 0.96, 0.62) * (abs(dHx) + abs(dHy)) * (0.26 + 0.48 * spec1) * (0.35 + 0.65 * foilMask);
          vec3 sparkleHL = mix(vec3(1.15, 0.98, 0.68), prism, 0.45) * sparkle * 0.72;

          color = litDiffuse * (1.0 - foilMask * 0.28) + foilRefl + ribbonHL + artCoat + specHL + embossRim + sparkleHL;
        }

        gl_FragColor = vec4(color, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  })
}

/**
 * Calibrated Matte Archival Cotton-Paper Postcard Back ShaderMaterial
 * - Zero blown-out specular glare so ink typography & coordinate postmark stay razor-legible at EVERY angle!
 * - Subtle tactile linen micro-grain + delicate metallic border sheen matching the card's R / SR / SSR rim
 */
export function createPostcardBackMaterial({ albedoMap, rarity = 'SR' }) {
  const rimTint =
    rarity === 'SSR'
      ? new THREE.Color('#f0cf82')
      : rarity === 'SR'
        ? new THREE.Color('#9ed0f7')
        : new THREE.Color('#c2cccf')
  return new THREE.ShaderMaterial({
    transparent: false,
    uniforms: {
      uAlbedo: { value: albedoMap },
      uRimColor: { value: rimTint },
      uBorderWidth: { value: rarity === 'SSR' ? 0.032 : rarity === 'SR' ? 0.026 : 0.016 }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;

      void main() {
        vUv = uv;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPosition.xyz;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uAlbedo;
      uniform vec3 uRimColor;
      uniform float uBorderWidth;

      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;

      float hash21(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 34.12);
        return fract(p.x * p.y);
      }

      void main() {
        vec3 albedo = texture2D(uAlbedo, vUv).rgb;
        vec3 N = normalize(vNormalView);
        vec3 V = normalize(vViewPos);
        float NoV = max(dot(N, V), 0.001);

        // Gentle museum-gallery lighting calibrated so cream paper NEVER washes out dark ink!
        vec3 L = normalize(vec3(-0.35, 0.45, 0.92));
        float NoL = max(dot(N, L), 0.0);
        float shade = 0.78 + 0.20 * NoL;

        // Subtle tactile fine cotton paper micro-grain
        float grain = (hash21(floor(vUv * vec2(420.0, 580.0))) - 0.5) * 0.012;

        // Subtle metallic rim catchlight strictly along the outer metallic frame edge
        float edgeDist = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
        float isRim = 1.0 - smoothstep(uBorderWidth * 0.85, uBorderWidth * 1.15, edgeDist);
        float fresnel = pow(1.0 - NoV, 3.0);
        vec3 rimSheen = uRimColor * isRim * (0.10 + 0.36 * fresnel);

        vec3 color = albedo * shade + vec3(grain) + rimSheen;

        gl_FragColor = vec4(color, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  })
}

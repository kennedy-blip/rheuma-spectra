#version 300 es
precision highp float;

out vec4 fragColor;

uniform vec2 u_resolution;
uniform float u_time;
uniform int u_phaseMode;        // 0: Normothermic, 1: Pallor, 2: Cyanosis, 3: Rubor, 4: SSc Megacapillary
uniform float u_arterioleRadiusRatio; // r / r0 in [0.25, 1.35] (Poiseuille r^4 perfusion)
uniform float u_tempFingerC;    // 18.0 -> 37.0 degC
uniform vec2 u_magnifierPos;    // normalized [0, 1] nailfold capillaroscopy lens
uniform float u_showGoniometer; // 0.0 or 1.0 vector overlay

float sdCapsule(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - r;
}

float sdCircle(vec2 p, vec2 c, float r) {
  return length(p - c) - r;
}

void main() {
  vec2 uv = gl_FragCoord.xy / max(u_resolution.xy, vec2(1.0));
  float aspect = u_resolution.x / max(u_resolution.y, 1.0);
  vec2 p = (uv - 0.5) * vec2(aspect, 1.0);

  // Dark optical inspection background with calibration grid
  vec2 grid = abs(fract(p * 16.0) - 0.5);
  float gridLine = smoothstep(0.48, 0.50, max(grid.x, grid.y));
  vec3 bg = vec3(0.032, 0.055, 0.092) + vec3(0.03, 0.08, 0.12) * gridLine * 0.45;

  // Construct anatomical palmar/dorsal hand silhouette from capsules (Wrist + Palm + 5 Digits)
  vec2 wrist = vec2(0.0, -0.36);
  vec2 palmCenter = vec2(0.0, -0.14);

  vec2 mcp[5];
  mcp[0] = vec2(-0.22, -0.16);
  mcp[1] = vec2(-0.13, -0.02);
  mcp[2] = vec2(-0.03,  0.01);
  mcp[3] = vec2( 0.07, -0.01);
  mcp[4] = vec2( 0.16, -0.05);

  vec2 tip[5];
  tip[0] = vec2(-0.34,  0.05);
  tip[1] = vec2(-0.17,  0.30);
  tip[2] = vec2(-0.03,  0.35);
  tip[3] = vec2( 0.10,  0.31);
  tip[4] = vec2( 0.22,  0.22);

  float dHand = sdCapsule(p, wrist, palmCenter, 0.155);
  dHand = min(dHand, sdCircle(p, vec2(-0.02, -0.10), 0.175));

  for (int i = 0; i < 5; i++) {
    float rFinger = (i == 0) ? 0.044 : ((i == 4) ? 0.033 : 0.039);
    float dDigit = sdCapsule(p, mcp[i], tip[i], rFinger);
    // Smooth union
    float k = 0.045;
    float h = clamp(0.5 + 0.5 * (dDigit - dHand) / k, 0.0, 1.0);
    dHand = mix(dDigit, dHand, h) - k * h * (1.0 - h);
  }

  float handMask = smoothstep(0.008, -0.006, dHand);

  // Proximal-to-distal phalangeal zone coordinate z in [0 = palm, 1 = distal pulp]
  float distalCoord = clamp((p.y + 0.06) / 0.39, 0.0, 1.0);
  float poiseuilleFlow = clamp(pow(u_arterioleRadiusRatio, 4.0), 0.02, 2.2);
  float pulse = 0.5 + 0.5 * sin(u_time * 5.2 - distalCoord * 3.0);

  // Baseline normothermic CIELAB-equivalent RGB skin perfusion
  vec3 palmHealthy = vec3(0.84, 0.58, 0.50);
  vec3 pallorWhite = vec3(0.95, 0.93, 0.88);
  vec3 cyanosisBlue = vec3(0.36, 0.34, 0.62);
  vec3 ruborCrimson = vec3(0.96, 0.22, 0.24);
  vec3 sscIschemic = vec3(0.46, 0.40, 0.58);

  // Sharp vasospastic demarcation line around PIP/MIP (distalCoord ~ 0.36)
  float demarcation = smoothstep(0.30, 0.42, distalCoord + 0.02 * sin(p.x * 28.0));

  vec3 distalColor = palmHealthy;
  if (u_phaseMode == 0) {
    distalColor = palmHealthy + vec3(0.05, -0.02, -0.02) * distalCoord * pulse * poiseuilleFlow * 0.4;
  } else if (u_phaseMode == 1) {
    // Phase 1: Acute Ischemic Pallor ("Dead-White" demarcated fingers)
    distalColor = mix(palmHealthy, pallorWhite, demarcation);
  } else if (u_phaseMode == 2) {
    // Phase 2: Deoxygenated Venous Cyanosis
    distalColor = mix(palmHealthy, cyanosisBlue, demarcation * 0.94);
  } else if (u_phaseMode == 3) {
    // Phase 3: Reactive Hyperemia Reperfusion ("Fiery Red Rubor")
    distalColor = mix(palmHealthy, ruborCrimson, demarcation * (0.85 + 0.15 * pulse));
  } else {
    // Systemic Sclerosis (CREST): Cyanotic-pallor patchwork + apical digital pitting
    float patchNoise = 0.5 + 0.5 * sin(p.x * 34.0 + p.y * 27.0);
    distalColor = mix(palmHealthy, mix(sscIschemic, pallorWhite, patchNoise * 0.55), demarcation);
  }

  // Modulate slightly by live arteriole radius slider & temperature slider
  float coldFactor = clamp((32.0 - u_tempFingerC) / 14.0, 0.0, 1.0);
  distalColor = mix(distalColor, mix(pallorWhite, cyanosisBlue, 0.35), coldFactor * demarcation * 0.35);

  // Subsurface scattering & palmar crease shading
  float edgeShade = smoothstep(-0.08, 0.0, dHand);
  vec3 tissueCol = distalColor * (1.0 - 0.22 * edgeShade);

  // Zone boundary iso-contours (Zone 0 -> Zone 3)
  float zoneLines = smoothstep(0.96, 1.0, abs(sin(distalCoord * 3.14159 * 3.0)));
  tissueCol = mix(tissueCol, vec3(0.15, 0.92, 0.96), zoneLines * 0.24 * step(0.05, distalCoord));

  // Optional 21-Joint Goniometric Vector Skeleton Overlay
  if (u_showGoniometer > 0.5) {
    float skelMask = 0.0;
    float nodeMask = smoothstep(0.015, 0.008, sdCircle(p, wrist, 0.0));
    for (int i = 0; i < 5; i++) {
      vec2 pip = mix(mcp[i], tip[i], 0.45);
      vec2 dip = mix(mcp[i], tip[i], 0.76);
      skelMask = max(skelMask, smoothstep(0.005, 0.001, abs(sdCapsule(p, wrist, mcp[i], 0.0))));
      skelMask = max(skelMask, smoothstep(0.005, 0.001, abs(sdCapsule(p, mcp[i], tip[i], 0.0))));
      nodeMask = max(nodeMask, smoothstep(0.013, 0.007, length(p - mcp[i])));
      nodeMask = max(nodeMask, smoothstep(0.011, 0.006, length(p - pip)));
      nodeMask = max(nodeMask, smoothstep(0.010, 0.005, length(p - dip)));
      nodeMask = max(nodeMask, smoothstep(0.009, 0.004, length(p - tip[i])));
    }
    tissueCol = mix(tissueCol, vec3(0.06, 0.96, 0.76), skelMask * 0.72);
    tissueCol = mix(tissueCol, vec3(1.0, 0.92, 0.28), nodeMask);
  }

  vec3 color = mix(bg, tissueCol, handMask);

  // Nailfold Capillaroscopy Box-Magnifier Lens (interactive at u_magnifierPos)
  vec2 lensCenter = (u_magnifierPos - 0.5) * vec2(aspect, 1.0);
  vec2 lensDelta = p - lensCenter;
  float lensDist = max(abs(lensDelta.x), abs(lensDelta.y));
  if (lensDist < 0.165) {
    vec2 capUv = lensDelta / 0.165; // [-1, 1] inside nailfold magnifier
    vec3 nailBedBg = vec3(0.92, 0.74, 0.74);
    if (u_phaseMode == 1) nailBedBg = vec3(0.94, 0.92, 0.89);
    if (u_phaseMode == 2) nailBedBg = vec3(0.68, 0.66, 0.84);

    // Render hairpin capillary loops along nailfold row
    float loopX = fract((capUv.x + 1.0) * 4.5) - 0.5;
    float loopIdx = floor((capUv.x + 1.0) * 4.5);
    float isSSc = (u_phaseMode == 4) ? 1.0 : 0.0;

    // In SSc: giant dilated megacapillaries + avascular dropout + microhemorrhage
    float dropout = (isSSc > 0.5 && mod(loopIdx, 3.0) == 1.0) ? 0.0 : 1.0;
    float loopWidth = mix(0.11, 0.31, isSSc * step(0.5, mod(loopIdx, 2.0)));
    float hairpin = smoothstep(0.06 + isSSc * 0.07, 0.01, abs(abs(loopX) - loopWidth)) * step(-0.55, capUv.y) * step(capUv.y, 0.35);
    float apex = smoothstep(0.08 + isSSc * 0.09, 0.01, length(vec2(loopX, capUv.y - 0.35) * vec2(1.0, 0.85)));
    float capMask = max(hairpin, apex) * dropout;

    vec3 loopCol = (u_phaseMode == 2) ? vec3(0.24, 0.16, 0.58) : vec3(0.84, 0.08, 0.18);
    vec3 magCol = mix(nailBedBg, loopCol, capMask * clamp(poiseuilleFlow * 0.9 + 0.35, 0.25, 1.0));

    // Apical micro-hemorrhage hemosiderin deposits in SSc mode
    if (isSSc > 0.5) {
      float hemo = smoothstep(0.11, 0.03, length(capUv - vec2(-0.22, 0.62)));
      hemo = max(hemo, smoothstep(0.09, 0.02, length(capUv - vec2(0.35, 0.58))));
      magCol = mix(magCol, vec3(0.42, 0.06, 0.10), hemo * 0.88);
    }

    float border = smoothstep(0.156, 0.163, lensDist);
    color = mix(magCol, vec3(0.06, 0.88, 0.96), border);
  }

  fragColor = vec4(clamp(color, 0.0, 1.0), 1.0);
}

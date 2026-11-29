#version 300 es
precision highp float;

out vec4 fragColor;

uniform vec2 u_resolution;
uniform float u_time;
uniform float u_das28Score;           // 0.0 -> 9.0 (synovitis erythematous thermal bloom)
uniform float u_urateSupersaturation; // 0.3 -> 2.5 (beta_MSU birefringent needle density)
uniform float u_jointFrictionVag;     // 0.0 -> 1.0 (vibroarthrographic shear ripple amplitude)
uniform vec2 u_pointer;               // normalized [0, 1]
uniform vec2 u_gyroTilt;              // [-1, 1] pitch & roll
uniform int u_themeMode;              // 0: Obsidian, 1: Daylight, 2: Polarized Red-Plate, 3: Eco-Glass

float hash21(vec2 p) {
  p = fract(p * vec2(234.34, 435.345));
  p += dot(p, p + 34.23);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i + vec2(0.0, 0.0)), hash21(i + vec2(1.0, 0.0)), u.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm(vec2 p) {
  float value = 0.0;
  float amp = 0.5;
  mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
  for (int i = 0; i < 5; i++) {
    value += amp * noise(p);
    p = rot * p * 2.02 + vec2(0.13 * u_time, -0.09 * u_time);
    amp *= 0.5;
  }
  return value;
}

// Signed distance to a slender Monosodium Urate (MSU) acicular needle crystal
float sdNeedleCrystal(vec2 p, float halfLen, float thickness) {
  vec2 q = abs(p);
  float taper = clamp(1.0 - q.x / max(halfLen, 0.001), 0.0, 1.0);
  float dSeg = length(vec2(max(q.x - halfLen, 0.0), q.y));
  return dSeg - thickness * taper;
}

void main() {
  vec2 uv = gl_FragCoord.xy / max(u_resolution.xy, vec2(1.0));
  float aspect = u_resolution.x / max(u_resolution.y, 1.0);
  vec2 p = (uv - 0.5) * vec2(aspect, 1.0);

  vec2 ptr = (u_pointer - 0.5) * vec2(aspect, 1.0);
  vec2 tiltShift = u_gyroTilt * 0.18;

  // Non-Newtonian Hyaluronic Acid shear-thinning flow field
  float pointerDist = length(p - ptr);
  float shearRate = exp(-pointerDist * 3.4) * (0.45 + u_jointFrictionVag * 1.35);
  vec2 flowCoord = p * 2.6 + tiltShift;
  float viscA = fbm(flowCoord + vec2(u_time * 0.06, -u_time * 0.04));
  float viscB = fbm(flowCoord * 1.45 + vec2(viscA * 1.35) - ptr * 0.45);
  float hyaluronicWave = fbm(flowCoord + vec2(viscB * (1.2 + shearRate)));

  // Acoustic VAG friction shear ripples radiating from center/pointer
  float vagRipple = sin(pointerDist * 38.0 - u_time * 7.5) * exp(-pointerDist * 2.8) * u_jointFrictionVag;

  // Palette base per clinical optical mode
  vec3 baseBg = vec3(0.027, 0.051, 0.094);      // Obsidian Rheumatology (#070d18)
  vec3 fluidCyan = vec3(0.024, 0.714, 0.831);   // Synovial Cyan
  vec3 emeraldHeal = vec3(0.063, 0.725, 0.506); // Remission Emerald
  vec3 flareCoral = vec3(0.957, 0.247, 0.369);  // DAS28 Synovitis Flare Coral

  if (u_themeMode == 1) {
    // Daylight Orthopedic Clinic
    baseBg = vec3(0.945, 0.965, 0.988);
    fluidCyan = vec3(0.008, 0.518, 0.780);
    emeraldHeal = vec3(0.051, 0.580, 0.533);
    flareCoral = vec3(0.882, 0.114, 0.282);
  } else if (u_themeMode == 2) {
    // First-Order Red (lambda = 550nm) Compensated Polarized Light Microscopy
    baseBg = vec3(0.220, 0.028, 0.165);
    fluidCyan = vec3(0.140, 0.560, 0.980);
    emeraldHeal = vec3(0.980, 0.840, 0.120);
    flareCoral = vec3(0.990, 0.280, 0.540);
  } else if (u_themeMode == 3) {
    // Eco-Glass Matte Low-GPU
    baseBg = vec3(0.051, 0.086, 0.141);
  }

  float inflammNorm = clamp((u_das28Score - 1.8) / 5.2, 0.0, 1.0);
  vec3 synovialTint = mix(emeraldHeal, fluidCyan, smoothstep(0.15, 0.75, hyaluronicWave));
  synovialTint = mix(synovialTint, flareCoral, inflammNorm * 0.58 * smoothstep(0.35, 0.92, viscB));

  float fluidLuminance = (u_themeMode == 1) ? 0.13 : 0.24;
  vec3 color = baseBg + synovialTint * (hyaluronicWave * fluidLuminance + vagRipple * 0.12);

  // Birefringent Monosodium Urate (MSU) acicular needle lattice
  // Compensated polarized rule: Strong NEGATIVE birefringence ->
  // Yellow when parallel to slow axis (45 deg), Blue when perpendicular (135 deg)
  float crystalActivation = clamp((u_urateSupersaturation - 0.65) / 1.15, 0.05, 1.0);
  if (u_themeMode != 3) {
    vec2 gridScale = p * 5.8 + tiltShift * 1.4 + vec2(u_time * 0.018, -u_time * 0.014);
    vec2 cellId = floor(gridScale);
    vec2 cellUv = fract(gridScale) - 0.5;

    float rnd = hash21(cellId);
    if (rnd < crystalActivation * 0.78) {
      float angle = rnd * 3.14159265 + sin(u_time * 0.35 + rnd * 12.0) * 0.18;
      float ca = cos(angle);
      float sa = sin(angle);
      vec2 rotUv = mat2(ca, -sa, sa, ca) * cellUv;

      float needleLen = mix(0.18, 0.42, fract(rnd * 13.7)) * (0.65 + 0.5 * crystalActivation);
      float needleD = sdNeedleCrystal(rotUv, needleLen, 0.014);

      // Slow compensator axis at +45 deg (pi/4)
      float compensatorAlign = abs(cos(angle - 0.785398));
      vec3 birefringentYellow = vec3(1.00, 0.87, 0.18);
      vec3 birefringentBlue = vec3(0.16, 0.68, 1.00);
      vec3 needleColor = mix(birefringentBlue, birefringentYellow, smoothstep(0.25, 0.78, compensatorAlign));

      float coreMask = smoothstep(0.012, -0.004, needleD);
      float haloMask = exp(-max(needleD, 0.0) * 26.0) * 0.35;
      float intensity = (u_themeMode == 2) ? 0.92 : ((u_themeMode == 1) ? 0.42 : 0.62);
      color = mix(color, needleColor, clamp(coreMask * intensity, 0.0, 1.0));
      color += needleColor * haloMask * intensity * crystalActivation * 0.45;
    }
  }

  // Subtle vignette for clinical workstation contrast
  float vignette = 1.0 - smoothstep(0.45, 1.35, length(p));
  if (u_themeMode != 1) {
    color *= mix(0.74, 1.04, vignette);
  }

  fragColor = vec4(clamp(color, 0.0, 1.0), 1.0);
}

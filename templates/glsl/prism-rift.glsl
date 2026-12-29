// ============================================================================
// WebGL-Wallpaper-Craft :: Single-Pass -45deg Prism Rift GLSL Library (MIT)
// ============================================================================
// Include this snippet in WebGL2 / GLSL ES 3.00 fragment shaders (or adapt
// `out` -> `gl_FragColor` for GLSL ES 1.00).
//
// Uniform contract:
//   uniform vec4  u_Rift;   // xy = anchor in top-left physical px,
//                           //  z = resolution scale (0.0 = inactive, else max(0.5, W / 1920.0)),
//                           //  w = bass shimmer energy (0.0 when silent!)
//   uniform vec2  u_Screen; // drawingBuffer (width, height) in physical pixels
//   uniform float u_Time;   // scene clock in seconds

const float INV_SQRT2 = 0.70710678;

// Computes signed perpendicular distance from the -45deg diagonal passing
// through `u_Rift.xy`, with a focal safe zone around the anchor (s = 0)
// so bass-driven waves never wiggle across sensitive focal details.
float riftDistance(vec4 rift, vec2 screen, float time, out float focalSafe) {
  vec2 pt  = vec2(gl_FragCoord.x, screen.y - gl_FragCoord.y);
  vec2 rel = pt - rift.xy;
  float scale = rift.z;
  float d = (rel.x + rel.y) * INV_SQRT2; // < 0: Realm A (top-left), > 0: Realm B (bottom-right)
  float s = (rel.x - rel.y) * INV_SQRT2; // tangent coordinate along the seam

  focalSafe = smoothstep(75.0 * scale, 175.0 * scale, abs(s));
  float wave = sin(s / (26.0 * scale) - time * 7.2)
             + 0.45 * sin(s / (11.0 * scale) + time * 11.4);
  return d + wave * (2.5 * scale) * rift.w * focalSafe;
}

// Smooth anti-aliased realm weight: 0.0 = Realm A, 1.0 = Realm B
float riftBlend(float dRift, float scale) {
  return smoothstep(-1.35 * scale, 1.35 * scale, dRift);
}

// Cross-seam ember/spark rim for floating particles (leaves, petals, motes)
vec3 applyCrossSeamIgnition(
  vec3 realmAColor,
  vec3 realmBColor,
  vec3 sparkColor,
  float dRift,
  float scale
) {
  float blend = riftBlend(dRift, scale);
  vec3 base = mix(realmAColor, realmBColor, blend);
  float spark = exp(-abs(dRift) / (3.6 * scale));
  return base + sparkColor * spark * 0.75;
}

// Single-pass FBO audio-ring color remapper (avoids running multi-pass FBO twice)
vec3 remapAudioBarAcrossRift(
  vec3 realmABarRgb,
  vec3 realmBAccentRgb,
  float dRift,
  float scale,
  float alpha
) {
  float blend = riftBlend(dRift, scale);
  float energy = max(realmABarRgb.g, max(realmABarRgb.r, realmABarRgb.b));
  float hot = clamp((realmABarRgb.r - realmABarRgb.g * 0.55) * 1.6, 0.0, 1.0);
  vec3 realmBRgb = min(
    vec3(1.0),
    realmBAccentRgb * (energy * 1.08) + vec3(0.28, 0.18, 0.04) * (hot + pow(energy, 2.4))
  );
  vec3 glint = vec3(1.0, 0.94, 0.72) * exp(-abs(dRift) / (4.0 * scale)) * 0.35 * alpha;
  return mix(realmABarRgb, realmBRgb, blend) + glint;
}

// Full-screen 1-quad living golden seam overlay with dual aura & bass chromatic tremor
// Output is premultiplied RGBA ready for gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA).
vec4 shadeLivingRiftSeam(
  vec4 rift,
  vec2 screen,
  float time,
  vec3 realmAGlowRgb,
  vec3 realmBGlowRgb
) {
  if (rift.z <= 0.0) return vec4(0.0);
  float scale = rift.z;
  float focalSafe;
  float dRift = riftDistance(rift, screen, time, focalSafe);

  // Taper seam brightness softly near the outermost screen corners
  vec2 uv = gl_FragCoord.xy / max(vec2(1.0), screen);
  float edgeTaper = 0.65 + 0.35 * sin(clamp((uv.x + uv.y) * 0.5, 0.0, 1.0) * 3.14159265);

  // Crisp champagne-gold core
  float core = exp(-abs(dRift) / (1.05 * scale)) * edgeTaper;
  vec3 coreRgb = mix(vec3(1.0, 0.918, 0.741), vec3(1.0, 0.980, 0.855), core);

  // Asymmetric dual aura (top-left Realm A glow, bottom-right Realm B glow)
  float auraA = exp(-max(0.0, -dRift) / (5.2 * scale)) * 0.34 * edgeTaper;
  float auraB = exp(-max(0.0,  dRift) / (5.2 * scale)) * 0.28 * edgeTaper;

  // Bass-reactive chromatic micro-tremor (strictly 0 when rift.w == 0)
  float shift = (2.2 * scale) * rift.w * focalSafe;
  float caA = rift.w * focalSafe * exp(-abs(dRift + shift) / (1.4 * scale)) * 0.42;
  float caB = rift.w * focalSafe * exp(-abs(dRift - shift) / (1.4 * scale)) * 0.42;

  vec3 rgb = coreRgb * core
           + realmAGlowRgb * (auraA + caA)
           + realmBGlowRgb * (auraB + caB);
  float alpha = clamp(core + (auraA + auraB) * 0.55 + (caA + caB) * 0.4, 0.0, 1.0);
  return vec4(rgb, alpha);
}

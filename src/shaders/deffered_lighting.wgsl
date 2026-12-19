//#region Vertex
struct VSOutput {
    @builtin(position) position: vec4f,
    @location(0) texcoord: vec2f,
};

@vertex fn vs(
    @builtin(vertex_index) vertexIndex : u32,
) -> VSOutput {
    var pos = array(
        vec2f(-1.0, -1.0),
        vec2f(-1.0,  3.0),
        vec2f( 3.0, -1.0),
    );

    var vsOutput: VSOutput;
    let xy = pos[vertexIndex];
    vsOutput.position = vec4f(xy, 0.0, 1.0);
    vsOutput.texcoord = xy * vec2f(0.5, -0.5) + vec2f(0.5);
    return vsOutput;
}
//#endregion

//#region Fragment
@group(0) @binding(0) var g0: texture_2d<f32>;
@group(0) @binding(1) var g1: texture_2d<f32>;
@group(0) @binding(2) var depthTex: texture_depth_2d;

// Order MUST match LightingKey in lightingState.ts
struct Uniforms {
    display: f32,
    tone_map: f32,
    exposure: f32,
    specular: f32,
    shininess: f32,
    rim_strength: f32,
    rim_power: f32,
    time_of_day: f32,
    day_speed: f32,   // CPU only (declared to keep the layout in sync)
    auto_cycle: f32,  // CPU only
}
@group(0) @binding(3) var<uniform> uniforms: Uniforms;

// Layout MUST match CAMERA_UNIFORM_BYTES in LightingPass.ts
// (invView, invProj, position) = 64 + 64 + 16 bytes
struct Camera {
    invView: mat4x4f,
    invProj: mat4x4f,
    position: vec4f,
}
@group(0) @binding(4) var<uniform> camera: Camera;

// Layout MUST match computeLight() in scene/light.ts
struct Light {
    sun_dir: vec4f,      // xyz
    sun_color: vec4f,    // rgb, unscaled (sun disc)
    light_dir: vec4f,    // xyz = active light direction, w = 1 if moon
    light_color: vec4f,  // rgb, linear, intensity included
}
@group(0) @binding(5) var<uniform> light: Light;

struct Shadow {
    view_proj: mat4x4f,
    params: vec4f, // x: texel world size, y: normal bias (texels), z: pcf radius (texels), w: depth bias
    flags: vec4f, // x: enabled
}
@group(0) @binding(6) var<uniform> shadow: Shadow;
@group(0) @binding(7) var shadowTex: texture_depth_2d;
@group(0) @binding(8) var shadowSampler: sampler_comparison;

const DEFAULT = 0.;
const ALBEDO = 1.;
const NORMAL = 2.;
const DEPTH = 3.;
const SHADOW = 4.;

const TM_CLAMP = 0.;
const TM_REINHARD = 1.;
const TM_ACES = 2.;
const TM_FAERY = 3.;

const GAMMA = 2.2;
const TAU = 6.28318530718;

//#region Color helpers
fn luminance(c: vec3f) -> f32 {
  return dot(c, vec3f(0.2126, 0.7152, 0.0722));
}

fn srgb_to_linear(c: vec3f) -> vec3f {
  return pow(c, vec3f(GAMMA));
}

fn linear_to_srgb(c: vec3f) -> vec3f {
  return pow(max(c, vec3f(0.)), vec3f(1. / GAMMA));
}
//#endregion

//#region Tone mapping (input: linear HDR, output: linear [0:1])
// Extended Reinhard: soft shoulder, `white` is the value mapped to 1
fn tonemap_reinhard(c: vec3f) -> vec3f {
  const white = 4.;
  return clamp(c * (1. + c / (white * white)) / (1. + c), vec3f(0.), vec3f(1.));
}

// Narkowicz ACES fit
fn tonemap_aces(c: vec3f) -> vec3f {
  let a = 2.51;
  let b = 0.03;
  let d = 2.43;
  let e = 0.59;
  let f = 0.14;
  return clamp((c * (a * c + b)) / (c * (d * c + e) + f), vec3f(0.), vec3f(1.));
}

// Reinhard on luminance only (keeps hue), highlights bleed toward white
fn tonemap_soft(c: vec3f) -> vec3f {
  const white = 3.;
  let l = luminance(c);
  let ml = l * (1. + l / (white * white)) / (1. + l);
  var mapped = c * (ml / max(l, 1e-4));

  let highlight = smoothstep(0.5, 2., l);
  mapped = mix(mapped, vec3f(ml), highlight * 0.6);
  return clamp(mapped, vec3f(0.), vec3f(1.));
}
//#endregion

// Color grade for the Faery mode (input: gamma-encoded [0:1])
fn faery_grade(g: vec3f) -> vec3f {
  const saturation = 0.8;                       // < 1: pastel
  const shadow_tint = vec3f(0.80, 0.72, 0.95);  // lavender
  const shadow_amount = 0.12;
  const highlight_tint = vec3f(1.0, 0.92, 0.95); // soft pink-white
  const black_lift = 0.06;
  const contrast = 0.9;

  let l = luminance(g);
  var c = mix(vec3f(l), g, saturation);
  c = mix(c, shadow_tint, shadow_amount * (1. - l));
  c = mix(c, highlight_tint, 0.1 * smoothstep(0.7, 1., l));
  return c * contrast + black_lift;
}

// Exposure -> tone map -> gamma (-> grade)
fn finish(hdr: vec3f) -> vec3f {
  let c = hdr * uniforms.exposure;
  let mode = uniforms.tone_map;

  if (mode == TM_REINHARD) { return linear_to_srgb(tonemap_reinhard(c)); }
  if (mode == TM_ACES)     { return linear_to_srgb(tonemap_aces(c)); }
  if (mode == TM_FAERY)    { return faery_grade(linear_to_srgb(tonemap_soft(c))); }

  // TM_CLAMP
  return linear_to_srgb(clamp(c, vec3f(0.), vec3f(1.)));
}

//#region Atmosphere (everything that depends on the time of day)
struct Atmosphere {
  sun_dir: vec3f,
  sun_color: vec3f,       // unscaled, used for the sun disc
  light_dir: vec3f,       // direction of the active light (sun or moon)
  light_color: vec3f,     // linear, intensity included
  horizon: vec3f,         // linear
  zenith: vec3f,          // linear
  ambient: vec3f,         // linear
  night: f32,             // 0 = day, 1 = night
  exposure_boost: f32,
}

// t: 0 = midnight, 0.25 = sunrise, 0.5 = noon, 0.75 = sunset
fn atmosphere(_t: f32) -> Atmosphere {
  var a: Atmosphere;

  // let angle = (t - 0.25) * TAU;
  // Light comes from the CPU: single source of truth (shadows use it too)
  a.sun_dir = light.sun_dir.xyz;
  a.sun_color = light.sun_color.xyz;
  a.light_dir = light.light_dir.xyz;
  a.light_color = light.light_color.xyz;
  let e = a.sun_dir.y; // sun elevation [-1:1]

  let day = smoothstep(-0.1, 0.35, e);
  const sunset_speed = 8.;
  let twilight = exp(-e * e * sunset_speed); // peaks when the sun is at the horizon
  a.night = 1. - day;

  // Sky palette (authored in sRGB)
  let day_h   = srgb_to_linear(vec3f(0.75, 0.85, 0.95));
  let day_z   = srgb_to_linear(vec3f(0.25, 0.50, 0.90));
  let dusk_h  = srgb_to_linear(vec3f(1.00, 0.65, 0.55)); // peach
  let dusk_z  = srgb_to_linear(vec3f(0.45, 0.40, 0.75)); // lavender
  let night_h = srgb_to_linear(vec3f(0.12, 0.14, 0.30));
  let night_z = srgb_to_linear(vec3f(0.02, 0.03, 0.12));

  a.horizon = mix(mix(night_h, day_h, day), dusk_h, twilight * 0.85);
  a.zenith  = mix(mix(night_z, day_z, day), dusk_z, twilight * 0.6);

  // Ambient follows the sky, tinted by the twilight glow
  let night_amb = vec3f(0.04, 0.05, 0.10);
  a.ambient = mix(night_amb, vec3f(0.3), day);
  a.ambient = mix(a.ambient, a.horizon * 0.35, twilight * 0.4);

  a.exposure_boost = mix(1.8, 1.0, day); // keep nights readable
  return a;
}
//#endregion

fn hash3(p: vec3f) -> f32 {
  return fract(sin(dot(p, vec3f(12.9898, 78.233, 37.719))) * 43758.5453);
}

// World-space direction of the view ray going through this pixel
fn view_ray(fragCoord: vec2f) -> vec3f {
  let size = vec2f(textureDimensions(g0));
  let ndc = vec2f(
    fragCoord.x / size.x * 2. - 1.,
    1. - fragCoord.y / size.y * 2.,
  );
  let v = camera.invProj * vec4f(ndc, 1., 1.);
  let dir = camera.invView * vec4f(v.xyz / v.w, 0.);
  return normalize(dir.xyz);
}

// Returns LINEAR HDR color
fn sky_color(dir: vec3f, a: Atmosphere) -> vec3f {
  var col = mix(a.horizon, a.zenith, pow(clamp(dir.y, 0., 1.), 0.5));

  // Sun: wide glow + small bright disc (fades out under the horizon)
  let sun_vis = smoothstep(-0.05, 0.05, a.sun_dir.y);
  let s = max(dot(dir, a.sun_dir), 0.);
  col += a.sun_color * (pow(s, 8.) * 0.25 + pow(s, 256.) * 8.) * sun_vis;

  // Moon (opposite the sun) and stars, only visible at night and above the horizon
  let up = smoothstep(0., 0.1, dir.y);
  let m = max(dot(dir, -a.sun_dir), 0.);
  col += vec3f(0.7, 0.8, 1.0) * (pow(m, 2048.) * 5. + pow(m, 64.) * 0.1)
         * a.night * up;

  let star = step(0.9985, hash3(floor(dir * 256.)));
  col += vec3f(1.) * star * a.night * up;

  return col;
}

// ------ Shadows helper functions ----------
// World-space position of the surface seen at this pixel
fn world_position(fragCoord: vec2f, depth: f32) -> vec3f {
  let size = vec2f(textureDimensions(g0));
  let ndc = vec2f(
    fragCoord.x / size.x * 2. - 1.,
    1. - fragCoord.y / size.y * 2.,
  );
  let v = camera.invProj * vec4f(ndc, depth, 1.);
  return (camera.invView * vec4f(v.xyz / v.w, 1.)).xyz;
}

// 1 = fully lit, 0 = fully shadowed
fn shadow_factor(world_pos: vec3f, N: vec3f, L: vec3f) -> f32 {
  if (shadow.flags.x == 0.) { return 1.; }

  let texel_world = shadow.params.x;

  // Normal offset: push the lookup point off the surface, more at grazing angles
  let NdotL = clamp(dot(N, L), 0., 1.);
  let slope = sqrt(1. - NdotL * NdotL);
  let p = world_pos + N * texel_world * shadow.params.y * slope;

  let ls = shadow.view_proj * vec4f(p, 1.);
  let proj = ls.xyz / ls.w;
  let uv = vec2f(proj.x * 0.5 + 0.5, 0.5 - proj.y * 0.5);

  // Outside the shadow map: assume lit
  if (uv.x < 0. || uv.x > 1. || uv.y < 0. || uv.y > 1. || proj.z > 1. || proj.z < 0.) {
    return 1.;
  }

  let ref_depth = proj.z - shadow.params.w;

  // The moon (light_dir.w = 1) gets a wider kernel, so softer shadows
  let radius = shadow.params.z * (1. + light.light_dir.w);
  let texel_uv = 1. / vec2f(textureDimensions(shadowTex));

  // 3x3 taps, each one already a 2x2 hardware-filtered comparison
  var sum = 0.;
  for (var i = -1; i <= 1; i++) {
    for (var j = -1; j <= 1; j++) {
      let offset = vec2f(f32(i), f32(j)) * radius * texel_uv;
      sum += textureSampleCompareLevel(shadowTex, shadowSampler, uv + offset, ref_depth);
    }
  }
  return sum / 9.;
}

@fragment
fn fs_main(@builtin(position) fragCoord: vec4<f32>)
  -> @location(0) vec4<f32> {

  let coord = vec2<i32>(fragCoord.xy);
  let g0v = textureLoad(g0, coord, 0);
  let g1v = textureLoad(g1, coord, 0);
  let depth = textureLoad(depthTex, coord, 0);

  let albedo = g0v.rgb;
  let normal = normalize(g1v.rgb);

  // Debug views: raw values, no tone mapping
  if (uniforms.display == ALBEDO) {
    return vec4f(albedo, 1.);
  }

  if (uniforms.display == NORMAL) {
    return vec4f(normal, 1.);
  }

  if (uniforms.display == DEPTH) {
    return vec4f(vec3f(depth), 1.);
  }

  // (uniforms.display == DEFAULT) or Unknown
  let atmo = atmosphere(uniforms.time_of_day);
  let dir = view_ray(fragCoord.xy);

  // Nothing was drawn here: sky
  if (depth >= 1.0) {
    return vec4f(finish(sky_color(dir, atmo) * atmo.exposure_boost), 1.);
  }

  let N = normal;
  let L = atmo.light_dir;

  // Compute Fragment's world position and compute its shadowing
  let world_pos = world_position(fragCoord.xy, depth);
  let sh = shadow_factor(world_pos, N, L);

  if (uniforms.display == SHADOW) {
    return vec4f(vec3f(sh), 1.);
  }

  let V = -dir;                 // surface -> camera
  let specMask = g0v.a;         // material: 0 = matte, 1 = shiny

  // Linear lighting, HDR (no clamp)
  let NdotL = max(dot(N, L), 0.0);
  var color = srgb_to_linear(albedo) * (atmo.ambient + NdotL * atmo.light_color * sh);

  // --- Specular (Blinn-Phong) ---
  let H = normalize(L + V);
  let NdotH = max(dot(N, H), 0.0);
  let VdotH = max(dot(V, H), 0.0);
  let fresnel = mix(0.3, 1.0, pow(1.0 - VdotH, 5.0));
  let spec = pow(NdotH, uniforms.shininess)
           * fresnel
           * smoothstep(0.0, 0.1, NdotL);   // no highlight on the shadowed side
  color += atmo.light_color * spec * uniforms.specular * specMask * sh;

  // --- Rim light (sky light grazing the silhouette) ---
  let NdotV = max(dot(N, V), 0.0);
  let rim = pow(1.0 - NdotV, uniforms.rim_power);
  let skyFacing = 0.5 + 0.5 * N.y;          // upward faces catch more sky
  color += atmo.horizon * rim * skyFacing * uniforms.rim_strength * specMask;

  // Fog toward the horizon color so the terrain blends into the sky
  let fog = sky_color(normalize(vec3f(dir.x, 0., dir.z)), atmo);
  color = fade_background(depth, color, fog);

  return vec4<f32>(finish(color * atmo.exposure_boost), 1.0);
}

// Fade with background color based on distance
fn fade_background(depth: f32, color: vec3f, bg_color: vec3f)
  -> vec3f {
  const threshold = .995;

  if (depth > threshold) {
    let factor = (depth - threshold) * (1. / (1. - threshold));
    return mix(color, bg_color, factor);
  }

  return color;
}
//#endregion
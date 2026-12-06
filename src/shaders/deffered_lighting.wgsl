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

struct Uniforms {
    display: f32,
}
@group(0) @binding(3) var<uniform> uniforms: Uniforms;

struct Camera {
  invView : mat4x4f,
  invProj : mat4x4f,
  position : vec3f,
}
@group(0) @binding(4) var<uniform> camera : Camera;

const DEFAULT = 0.;
const ALBEDO = 1.;
const NORMAL = 2.;
const DEPTH = 3.;

@fragment
fn fs_main(@builtin(position) fragCoord: vec4<f32>) 
  -> @location(0) vec4<f32> {

  let coord = vec2<i32>(fragCoord.xy);
  let g0v = textureLoad(g0, coord, 0);
  let g1v = textureLoad(g1, coord, 0);
  let depth = textureLoad(depthTex, coord, 0);

  let albedo = g0v.rgb;
  let normal = normalize(g1v.rgb);

  // let pos = reconstructPos(uv, depth);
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
  // Compute default color
  let lightDir = normalize(vec3<f32>(0.5, 0.5, 0.3));
  let dir = view_ray(fragCoord.xy);

  // Nothing was drawn here, return sky color
  if (depth >= 1.0) {
    return vec4f(sky_color(dir, lightDir), 1.);
  }

  let diff = max(dot(normal, lightDir), 0.0);
  let ambient = 0.4;

  var color = albedo * min((ambient + diff), 1.0);

  // Fog towards the horizon for smoother transition to sky color
  let fog = sky_color(normalize(vec3f(dir.x, 0., dir.z)), lightDir);
  color = fade_background(depth, color, fog);

  return vec4<f32>(color, 1.0);
}

// Fade with sky color based on distance
fn fade_background(depth: f32, color: vec3f, fog: vec3f)
  -> vec3f {
  const threshold = .995;

  if (depth > threshold) {
    let factor = (depth - threshold) * (1. / (1. - threshold));
    return mix(color, fog, factor); 
  }

  return color;
}

fn view_ray(fragCoord: vec2f) -> vec3f {
  let size = vec2f(textureDimensions(g0));
  let ndc = vec2f(fragCoord.x / size.x * 2. - 1., 1. - fragCoord.y / size.y * 2.);
  let v = camera.invProj * vec4f(ndc, 1., 1.);
  let dir = camera.invView * vec4f(v.xyz / v.w, 0.);
  return normalize(dir.xyz);
}

fn sky_color(dir: vec3f, sunDir: vec3f) -> vec3f {
  let horizon = vec3f(0.75, 0.85, 0.95);
  let zenith  = vec3f(0.25, 0.50, 0.90);
  var col = mix(horizon, zenith, pow(clamp(dir.y, 0., 1.), 0.5));

  let s = max(dot(dir, sunDir), 0.);
  col += vec3f(1.0, 0.8, 0.5) * (pow(s, 8.) * 0.25 + pow(s, 512.) * 2.);
  return col;
}
//#endregion
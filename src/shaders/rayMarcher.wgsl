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

//#region Fragment Ray Marcher
@group(0) @binding(0) var depthTex: texture_depth_2d;

struct Uniforms {
  InvViewMatrix : mat4x4f,
  InvProjMatrix : mat4x4f,
  ViewProj : mat4x4f,
  CameraPos : vec3f,
}
@group(0) @binding(1) var<uniform> uniforms : Uniforms;

struct Surface {
	signed_distance: f32, // Signed Distance (can be negative)
	color: vec3f,
}

struct Result {
	position: vec3<f32>, // Position x, y, z
	distance: f32, // Signed Distance
	color: vec3f,
}

struct FragOut {
  @location(0) g0: vec4<f32>,
  @location(1) g1: vec4<f32>,
  @builtin(frag_depth) depth: f32,
};


@fragment
fn fs_main(in: VSOutput) -> FragOut {
  var output: FragOut;

  // read raster depth
  let rasterDepth = textureLoad(depthTex, vec2<i32>(in.position.xy), 0);

  // Turns pixels coorindate into normalised -1 to 1 space
  let px_NDS = in.texcoord.xy * 2. - 1.;
  let point_NDSH = vec4(px_NDS.x, -px_NDS.y, -1., 1.);  // To adapt regarding Width / Height Ratio
  var eye_direction = uniforms.InvProjMatrix * point_NDSH;
  eye_direction.w = 0;
  var ray_direction = (uniforms.InvViewMatrix * eye_direction).xyz;

  // Initialising
  let ray_origin = uniforms.CameraPos;
  ray_direction = normalize(ray_direction);

  let hit : Result = raymarch(ray_origin, ray_direction);

  if (hit.distance == 0.0) {
    discard;
  }

  let hitPos = hit.position;

  // compute depth of raymarch hit
  var clip = uniforms.ViewProj * vec4<f32>(hitPos, 1.0);
  let rayDepth = clip.z / clip.w;

  if (rayDepth > rasterDepth) {
	  discard;
  }

  let normal = getNormalFast(hitPos);
  // let normal = terrain_normal(hitPos.x, hitPos.z);

  // write depth
  output.g0 = vec4(hit.color, 0.1); // terrain color : almost matte
  output.g1 = vec4(normal, 1.0);
  output.depth = rayDepth;

  return output;
}

fn raymarch(origin: vec3<f32>, dir: vec3<f32>) -> Result {
  var t = 0.0;
  var surface: Surface;
  var res: Result;

  for (var i = 0; i < 64; i++) {
    res.position = origin + dir * t;

	  // Get Nearest Surface from Point
	  surface = map(res.position);
    if (surface.signed_distance < 0.001) { break; }

    t += surface.signed_distance;
    if (t > 170.0) { discard; }
  }
  res.distance = t; 
  res.color = surface.color;// - min(max(getNormalFast(res.position).g, 0.0), 0.1); // Shades bottom half darker than top half

  return res;
}


//#region Terrain Generation Noise
fn hash(p: vec2<f32>) -> f32 {
  return fract(sin(dot(p, vec2<f32>(127.1, 311.7))) * 43758.5453);
}

fn noise(p: vec2<f32>) -> f32 {
  let i = floor(p);
  let f = fract(p);

  // Smooth interpolation (Hermite curve)
  let u = f * f * (3.0 - 2.0 * f);

  let a = hash(i + vec2<f32>(0.0, 0.0));
  let b = hash(i + vec2<f32>(1.0, 0.0));
  let c = hash(i + vec2<f32>(0.0, 1.0));
  let d = hash(i + vec2<f32>(1.0, 1.0));

  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

fn fbm(p: vec2<f32>) -> f32 {
  var value = 0.0;
  var amplitude = 2.;
  var freq = 0.125;

  for (var i = 0; i < 5; i++) {
    value += amplitude * noise(p * freq);
    freq *= 2.0;
    amplitude *= 0.25;
  }

  return value;
}

fn ridgeNoise(p: vec2<f32>) -> f32 {
  return abs(fbm(p) * 2.0 - 1.0);
}

fn terrainHeight(p: vec2<f32>) -> f32 {
  // If near 0 0 coord smooth it down (like a valley)
  var h = fbm(p) * .5;
  // h = h * max(min(length(p), 10.) / 10., 0.1);

  return h - 0.75;
}

fn distanceToWalls(p: vec2<f32>) -> f32 {
	return 10.;
}

fn map(p: vec3<f32>) -> Surface {
  var res : Surface; 

  // Distance
  let height = terrainHeight(p.xz);
  let terrain = p.y - height;
  let wall_dist = distanceToWalls(p.xz);

  // flatten terrain near walls
  let flatten = smoothstep(0.0, 1.5, wall_dist);

  res.signed_distance = mix(0.0, terrain, flatten);

  let max_height = 0.5;
  let min_height = -0.5;
  let height_factor = (height - min_height) / (max_height - min_height); // Normalize height to [0, 1] range

  // Color
  res.color = vec3f(0.4, 0.9, 0.5) * height_factor + vec3f(0.3, 0.7, 0.3) * (1. - height_factor);

  return res;
}

fn getNormalFast(p: vec3<f32>) -> vec3<f32> {
  let e = 0.002;

  let h  = terrainHeight(p.xz);
  let hx = terrainHeight(p.xz + vec2<f32>(e, 0.0));
  let hz = terrainHeight(p.xz + vec2<f32>(0.0, e));

  return normalize(vec3<f32>(
    h - hx,
    e,
    h - hz
  ));
}
//#endregion
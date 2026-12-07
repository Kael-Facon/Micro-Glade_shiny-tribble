struct Uniforms {
  modelViewProjectionMatrix : mat4x4f,
}
@binding(0) @group(0) var<uniform> uniforms : Uniforms;

struct VertexInput {
  @location(0) position : vec3f,
  @location(1) normal : vec3f,
}

struct InstanceInput {
  @location(2) model_matrix_0 : vec4f,
  @location(3) model_matrix_1 : vec4f,
  @location(4) model_matrix_2 : vec4f,
  @location(5) model_matrix_3 : vec4f,
}

struct VertexOutput {
  @builtin(position) Position : vec4f,
  @location(0) fragNormal : vec4f,
  @location(1) fragPosition: vec4f,
  @location(2) @interpolate(flat) instanceIdx: u32,
}

fn displacement_map(pos: vec3f) -> vec3f {
  let scale = 0.1;
  let frequency = 10.0;
  let displacement = sin(pos.x * frequency) * cos(pos.z * frequency) * scale;
  return pos + vec3f(0.0, displacement, 0.0);
}

@vertex
fn vs_main(
  @builtin(instance_index) instanceIdx : u32,
  vertex: VertexInput,
  instance: InstanceInput,
) -> VertexOutput {
  let model_matrix = mat4x4<f32>(
        instance.model_matrix_0,
        instance.model_matrix_1,
        instance.model_matrix_2,
        instance.model_matrix_3,
    );

  var model_rotation = model_matrix;
  model_rotation[3] = vec4f(0.);

  var output : VertexOutput;

  let model_position = model_matrix * vec4f(vertex.position, 1.);
  // var model_position = model_matrix * vec4f(vertex.position, 1.);
  // let displacement = displacement_map(model_position.xyz);
  // model_position += vec4f(displacement, 0.);
  let pos = uniforms.modelViewProjectionMatrix * model_position;

  output.Position = pos;

  output.fragNormal = (vec4f(normalize(model_rotation * vec4f(vertex.normal, 1.)).xyz, 1.));
  output.fragPosition = 0.5 * (vec4f((model_position).xyz, 1.) + vec4(1.0, 1.0, 1.0, 1.0));
  output.instanceIdx = instanceIdx;
  
  return output;
}

struct FragOut {
  @location(0) g0: vec4<f32>,
  @location(1) g1: vec4<f32>,
};

//#region Per-brick variation
// PCG hash: good avalanche, no visible period or banding
fn pcg(v: u32) -> u32 {
  let state = v * 747796405u + 2891336453u;
  let word = ((state >> ((state >> 28u) + 4u)) ^ state) * 277803737u;
  return (word >> 22u) ^ word;
}

fn rand01(h: u32) -> f32 {
  return f32(h) * (1.0 / 4294967295.0);
}

const palette = array<vec3f, 5>(
  vec3f(0.70, 0.66, 0.64), // warm pastel stone
  vec3f(0.78, 0.66, 0.66), // rose
  vec3f(0.70, 0.66, 0.78), // lavender
  vec3f(0.78, 0.72, 0.62), // sand
  vec3f(0.62, 0.72, 0.72), // sage
);

// Returns sRGB albedo (the lighting pass converts to linear)
fn brick_albedo(h0: u32, h1: u32, h2: u32, h3: u32) -> vec3f {
  let base = palette[h1 % 5u];
  let lightness = mix(0.9, 1.05, rand01(h0));  // brick-to-brick brightness
  let tint = (vec3f(rand01(h1), rand01(h2), rand01(h3)) - 0.5) * 0.10;
  return clamp(base * lightness + tint, vec3f(0.), vec3f(1.));
}
//#endregion

@fragment
fn fs_main(
  @location(0) fragNormal: vec4f,
  @location(1) fragPosition: vec4f,
  @location(2) @interpolate(flat) instanceIdx: u32,
) -> FragOut {
  var output: FragOut;

  /*
  var color = hashed_color(instanceIdx) * 0.12 + 0.65; // Magic numbers to make the colors more pastel and less saturated
  output.g0 = vec4(color, 0.6); // brick color, brick fairly shiny material
  */

  // Chain the hashes: each channel gets an independent random value
  let h0 = pcg(instanceIdx);
  let h1 = pcg(h0);
  let h2 = pcg(h1);
  let h3 = pcg(h2);
  let h4 = pcg(h3);

  let color = brick_albedo(h0, h1, h2, h3);
  let shininess_mask = mix(0.35, 0.80, rand01(h4)); // some bricks glossier

  output.g0 = vec4(color, shininess_mask);
  output.g1 = fragNormal;

  return output;
}
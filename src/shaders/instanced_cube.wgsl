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
  let pos = uniforms.modelViewProjectionMatrix * model_position;
            
  output.Position = pos;
  output.instanceIdx = instanceIdx;

  output.fragNormal = (vec4f(normalize(model_rotation * vec4f(vertex.normal, 1.)).xyz, 1.));
  output.fragPosition = 0.5 * (vec4f((model_position).xyz, 1.) + vec4(1.0, 1.0, 1.0, 1.0));
  return output;
}


struct FragOut {
  @location(0) g0: vec4<f32>,
  @location(1) g1: vec4<f32>,
};


fn hashed_color(instanceIdx: u32) -> vec3f {
  let r = f32((instanceIdx * 17u) % 256u) / 255.0;
  let g = f32((instanceIdx * 31u) % 256u) / 255.0;
  let b = f32((instanceIdx * 47u) % 256u) / 255.0;
  return vec3f(r, g, b);
}

@fragment
fn fs_main(
  @location(0) fragNormal: vec4f,
  @location(1) fragPosition: vec4f,
  @location(2) @interpolate(flat) instanceIdx: u32,
) -> FragOut {
  var output: FragOut;

  var color = hashed_color(instanceIdx) * 0.12 + 0.65; // Magic numbers to make the colors more pastel and less saturated

  output.g0 = vec4(color, 1.);
  output.g1 = fragNormal;

  return output;
}
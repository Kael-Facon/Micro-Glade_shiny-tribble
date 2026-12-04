struct Uniforms {
  viewProj: mat4x4f,
}

@group(0) @binding(0)
var<uniform> uniforms: Uniforms;

struct VertexInput {
  @location(0) position: vec3f,
  @location(1) normal: vec3f,
}

struct InstanceInput {
  @location(2) model0: vec4f,
  @location(3) model1: vec4f,
  @location(4) model2: vec4f,
  @location(5) model3: vec4f,
}

struct VertexOutput {
  @builtin(position) position: vec4f,
}

@vertex
fn vs_main(
  vertex: VertexInput,
  instance: InstanceInput,
) -> VertexOutput {
  let model = mat4x4f(
    instance.model0,
    instance.model1,
    instance.model2,
    instance.model3,
  );

  var output: VertexOutput;
  output.position = uniforms.viewProj * model * vec4f(vertex.position, 1.0);
  return output;
}

@fragment
fn fs_main() -> @location(0) vec4f {
  // Slightly transparent and blueish material.
  return vec4f(0.35, 0.8, 1.0, 0.38);
}
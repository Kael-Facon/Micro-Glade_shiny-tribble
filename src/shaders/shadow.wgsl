struct Uniforms {
  lightViewProj: mat4x4f,
}
@group(0) @binding(0) var<uniform> uniforms: Uniforms;

struct VertexInput {
  @location(0) position: vec3f,
}

struct InstanceInput {
  @location(2) model0: vec4f,
  @location(3) model1: vec4f,
  @location(4) model2: vec4f,
  @location(5) model3: vec4f,
}

@vertex
fn vs_main(vertex: VertexInput, instance: InstanceInput) -> @builtin(position) vec4f {
  let model = mat4x4f(
    instance.model0,
    instance.model1,
    instance.model2,
    instance.model3,
  );
  return uniforms.lightViewProj * model * vec4f(vertex.position, 1.0);
}
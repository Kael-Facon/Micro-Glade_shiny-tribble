struct Uniforms {
  modelViewProjectionMatrix : mat4x4f,
}
@binding(0) @group(0) var<uniform> uniforms : Uniforms;

struct VertexOutput {
  @builtin(position) Position : vec4f,
  @location(0) fragNormal : vec4f,
  @location(1) fragPosition: vec4f,
}

@vertex
fn vs_main(
  @builtin(instance_index) instanceIdx : u32,
  @location(0) position : vec4f,
  @location(1) normal : vec4f,
) -> VertexOutput {
  var output : VertexOutput;

  output.Position = uniforms.modelViewProjectionMatrix * position;
  output.fragNormal = normal;
  output.fragPosition = 0.5 * (position + vec4(1.0, 1.0, 1.0, 1.0));
  return output;
}

@fragment
fn fs_main(
  @location(0) fragNormal: vec4f,
  @location(1) fragPosition: vec4f
) -> @location(0) vec4f {
  let light_direction = vec3f(0.3, 0.6, 0.1); // Should be normalized
  let coef = max(0., dot(light_direction, fragNormal.xyz));
  
  var color = vec3f(
    sin(fragPosition.x * 3.14) / 2. + .5,
    sin(fragPosition.y * 3.14) / 2. + .5,
    sin(fragPosition.z * 3.14) / 2. + .5,
  );
  // color = vec3f(0.75);
  return vec4(color * coef, 1.);
}
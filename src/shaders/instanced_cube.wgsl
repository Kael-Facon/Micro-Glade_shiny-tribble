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

  var output : VertexOutput;
  output.Position = uniforms.modelViewProjectionMatrix * 
                    model_matrix *
                    vec4f(vertex.position, 1.);

  output.fragNormal = vec4f(vertex.normal, 1.);
  output.fragPosition = 0.5 * (vec4f(vertex.position, 1.) + vec4(1.0, 1.0, 1.0, 1.0));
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
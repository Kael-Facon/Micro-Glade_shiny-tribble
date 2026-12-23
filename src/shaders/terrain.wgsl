
struct Uniforms {
    viewProj: mat4x4f,
}

@group(0) @binding(0)
var<uniform> uniforms: Uniforms;

struct VertexInput {
    @location(0) position: vec3f,
    @location(1) normal: vec3f,
}

struct VertexOutput {
    @builtin(position) position: vec4f,
    @location(0) normal: vec3f,
    @location(1) worldPosition: vec3f,
}

@vertex
fn vs_main(input: VertexInput) -> VertexOutput {
    var output: VertexOutput;

    output.position = uniforms.viewProj * vec4f(input.position, 1.0);
    output.normal = normalize(input.normal);
    output.worldPosition = input.position;

    return output;
}

struct FragmentOutput {
    @location(0) albedo: vec4f,
    @location(1) normal: vec4f,
}

@fragment
fn fs_main(input: VertexOutput) -> FragmentOutput {
    var output: FragmentOutput;

    // Initial grass color. We'll improve this later.
    let grassColor = vec3f(0.48, 0.62, 0.38);

    output.albedo = vec4f(grassColor, 0.0);
    output.normal = vec4f(normalize(input.normal), 1.0);

    return output;
}

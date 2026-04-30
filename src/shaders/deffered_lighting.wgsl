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

/*
fn reconstructPos(uv: vec2<f32>, depth: f32) -> vec3<f32> {
  let ndc = vec4<f32>(uv * 2.0 - 1.0, depth, 1.0);
  let world = camera.invViewProj * ndc;
  return world.xyz / world.w;
}
*/

@fragment
fn fs_main(@builtin(position) fragCoord: vec4<f32>) 
  -> @location(0) vec4<f32> {

  // let uv = fragCoord.xy / resolution;

  let g0v = textureLoad(g0, vec2<i32>(fragCoord.xy), 0);
  let g1v = textureLoad(g1, vec2<i32>(fragCoord.xy), 0);
  let depth = textureLoad(depthTex, vec2<i32>(fragCoord.xy), 0);

  let albedo = g0v.rgb;
  let normal = normalize(g1v.rgb * 2.0 - 1.0);

  // let pos = reconstructPos(uv, depth);

  let lightDir = normalize(vec3<f32>(0.5, 1.0, 0.3));
  let diff = max(dot(normal, lightDir), 0.0);

  let ambient = 0.3;

  let color = albedo * (ambient + diff * 2.);

  return vec4f(vec3f(1. - depth), 1.);
  // return vec4<f32>(color, 1.0);
}
//#endregion
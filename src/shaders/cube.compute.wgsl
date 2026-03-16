@group(0) @binding(0) var<storage, read> pointsIn: array<Point>;
@group(0) @binding(1) var<storage, read_write> pointsOut: array<Point>;
@group(0) @binding(2) var<uniform> params: SimParams;

struct Particle {
  position: vec3<f32>,
}

struct PointParams {
  geom_type: f32,
}

// Much like a Geometry shader each point should
// return some proceduraly generated geometry/mesh
@compute @workgroup_size(256)
fn main(@builtin(global_invocation_id) global_id: vec3<u32>) {
  let index = global_id.x;
  
  // Exit if beyond point count
  if (index >= params.pointCount) { return; }
  
  let point = pointsIn[index];

  let cube_size = 0.2;

  // Front/Back, Bottom/Up, Left/Right
  /*let bbl = point.position - cube_size;
  let bbl = point.position - cube_size;
  */
/*

  pointsOut[index + 0] = bbl;
  pointsOut[index + 1] = bbr;
  pointsOut[index + 2] = bul;
  pointsOut[index + 3] = bur;
  pointsOut[index + 4] = fbl;
  pointsOut[index + 5] = fbr;
  pointsOut[index + 6] = ful;
  pointsOut[index + 7] = fur;*/
}
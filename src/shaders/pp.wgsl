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
@group(0) @binding(0) var postTexture2d: texture_2d<f32>;
@group(0) @binding(1) var postSampler: sampler;

struct Uniforms {
    opacity: f32,
    grid_size: f32,
    refraction_depth: f32,
    glass_curviness: f32,
    glass_sharpness: f32,
    show_normal_map: f32,
    compute_method: f32,
}
@group(0) @binding(2) var<uniform> uniforms: Uniforms;

struct Point {
    // Vec3 -> (pos.x, pos.y, Distance from point)
    nearest: vec3f,
    nearest_neighbour: vec3f,
}

fn pixelize(coord: vec2f) -> vec2f {
    let grid_size = 20.;

    var grid = coord * grid_size;
    let uv = grid % 1.;
    grid -= uv;

    return grid / grid_size;
}

// Hash -> vec2f -> [0, 1]
fn hash(p: vec2f) -> vec2f {
    var n1 = u32(p.x) * 1597 + u32(p.y) * 3571;
    var n2 = u32(p.x) * 2179 + u32(p.y) * 5231;
    
    var state1: u32 = n1 * 875768127u + 7587601u;
    state1 = ((state1 >> ((state1 >> 28u) + 4u)) ^ state1) * 4357645u;

    var state2: u32 = n2 * 619970986u + 108757u;
    state1 = ((state1 >> ((state1 >> 5u) + 7u)) ^ state2) * 1917235u;

    var x = f32(state1) / f32(0xffffffffu);
    var y = f32(state2) / f32(0xffffffffu);

    let displacex = sin(p.x/* + postTest.time*/) * 0.25;
    let displacey = cos(p.x/* + postTest.time*/) * 0.25;

    x += displacex;
    y += displacey;

    return vec2f(x, y);
}

fn dist_vec2f(a: vec2f, b: vec2f) -> f32 {
    let v = b - a;
    return sqrt(v.x * v.x + v.y * v.y);
}

fn norm_vec2f(a: vec2f) -> vec2f {
    if (a.x == 0 && a.y == 0) {
        return a; 
    }
    return a / dist_vec2f(a, vec2f(0.));
}

fn dist_vec3f(a: vec3f, b: vec3f) -> f32 {
    let v = b - a;
    return sqrt(v.x * v.x + v.y * v.y + v.z * v.z);
}

fn norm_vec3f(a: vec3f) -> vec3f {
    if (a.x == 0 && a.y == 0 && a.z == 0) {
        return a; 
    }
    return a / dist_vec3f(a, vec3f(0.));
}

fn get_nearest(grid: vec2f, uv: vec2f) -> Point {
    // Should be greatly larger than real distances between points
    var p = Point(vec3f(10.0), vec3f(10.));

    for (var i = -1; i <= 1; i++) {
        for (var j = -1; j <= 1; j++) {
            let offset = vec2f(f32(i) , f32(j));
            let neighbour = hash(grid + offset);
            let d = dist_vec2f(uv - offset, neighbour);

            // If Neighbour closer than all update : 
            // - 1rst -> 2nd
            // - Neighbour -> 1rst
            if (d < p.nearest.z) {
                p.nearest_neighbour = p.nearest; 
                p.nearest = vec3f(neighbour + grid + offset, d);
            }
            // If Neighbour closer than 2nd update :
            // - Neighbour -> 2nd
            else {
                if (d < p.nearest_neighbour.z) {
                    p.nearest_neighbour = vec3f(neighbour + grid + offset, d);
                }
            }
        }            
    }

    return p;
}

fn get_neighbours_normal(voro_point: Point, grid: vec2f, uv: vec2f) -> vec2f {
    let near = voro_point.nearest;
    let far = voro_point.nearest_neighbour;
    
    var d = (2. * near.z) / (near.z + far.z); // [0:1]

    let sharp_distortion = norm_vec2f(near.xy - far.xy);
    let smooth_distortion = norm_vec2f(near.xy - (grid + uv));

    // Distance from center define smoothness
    var v = (uniforms.glass_sharpness * sharp_distortion +
            (1. - uniforms.glass_sharpness) * smooth_distortion);

    // v = v * uniforms.glass_sharpness + smooth_distortion * (1. - uniforms.glass_sharpness);

    d = pow(d, uniforms.glass_curviness - uniforms.glass_sharpness); // [0:1]

    // v = 0.5 - (0.5 - d) * -v * .5; // Fun One
    v = d * v * .5; // Center and normalize

    // NormalMap Vec (left: [0:1], up: [0:1])
    return v;
}

fn get_balanced_normal(voro_point: Point, grid: vec2f, uv: vec2f) -> vec2f {
    let near = voro_point.nearest;
    var p = vec2f(0.);

    for (var i = -1; i <= 1; i++) {
        for (var j = -1; j <= 1; j++) {
            let offset = vec2f(f32(i) , f32(j));
            let neighbour = hash(grid + offset);
            let neighbour_direction = neighbour - (uv - offset);
            let neighbour_distance = dist_vec2f(uv - offset, neighbour);
    
            var normalized_distance = (2. * near.z) / (near.z + neighbour_distance); // [0:1]
            if (normalized_distance >= 0.99999) { continue; }
            if (normalized_distance < 0.75) { continue; }
            
            p += neighbour_direction * pow(normalized_distance, 20.);
        }            
    }
    return -p;
}

fn voronoi(coord: vec2f) -> vec2f {
    // Compute Grid and Grid-UV
    let grid_size = uniforms.grid_size;
    var grid = coord * grid_size;
    let uv = grid % 1.;
    grid -= uv;

    let voro_point = get_nearest(grid, uv);
    
    // Compute Normal from nearest neighbours
    var normal: vec2f;
    if (uniforms.compute_method == 0) {
        normal = get_neighbours_normal(voro_point, grid, uv);
    }
    // Compute Normal from all neighbours (Balanced)
    else {
        normal = get_balanced_normal(voro_point, grid, uv);
    }

    // Add Refraction Depth
    return normal * uniforms.refraction_depth;
}

@fragment fn fs2d(fsInput: VSOutput) -> @location(0) vec4f {
    // Normal Map Mode
    if (uniforms.show_normal_map == 1) {
        return vec4f(0.5 - (voronoi(fsInput.texcoord)), 1., 1.);
    }

    // Get texture color
    var color = textureSample(postTexture2d, postSampler, fsInput.texcoord);

    // If Post Process is not blend with base render return base render
    if (uniforms.opacity == 0) { return color; }

    // Else Compute Glass effect
    let offset = voronoi(fsInput.texcoord);
    var reflected = textureSample(postTexture2d, postSampler, fsInput.texcoord + offset);  

    return color * (1. - uniforms.opacity) +
           reflected * uniforms.opacity; 
}
//#endregion
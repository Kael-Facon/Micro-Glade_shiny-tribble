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

//#region Fragment Ray Marcher
struct Uniforms {
  InvViewMatrix : mat4x4f,
  InvProjMatrix : mat4x4f,
  CameraPos : vec3f,
}
@binding(0) @group(0) var<uniform> uniforms : Uniforms;

struct Surface {
	signed_distance: f32,
	colour: vec3f,
}

@fragment
fn fs_main(in: VSOutput) -> @location(0) vec4f {
	// Turns pixels coorindate into normalised -1 to 1 space
  let px_NDS = in.texcoord.xy * 2. - 1.;
	let point_NDSH = vec4(px_NDS.x, -px_NDS.y, -1., 1.);  // To adapt regarding Width / Height Ratio
  var eye_direction = uniforms.InvProjMatrix * point_NDSH;
  eye_direction.w = 0;
  var ray_direction = (uniforms.InvViewMatrix * eye_direction).xyz;

	// Initialising
	let ray_origin =  uniforms.CameraPos;//uniforms.modelViewProjectionMatrix[3].xyz; // Rays at camera Position
	// var ray_direction = (uniforms.modelViewProjectionMatrix * vec4(uv.x, uv.y, -1., 1)).xyz; // Current pixel's ray direction is at the x/y of the UV and pointing forwards, then normalised.
  ray_direction = normalize(ray_direction);

	// Raymarching
	var colour = vec3f(0.0,0.0,0.0);
	var distance_travelled = 0.0; // A mutable variable that stores how far the ray has travelled
	for(var i: f32 = 0; i < 80.0; i+=1) {
		var point = ray_origin + ray_direction * distance_travelled; // Position along the ray
		let surface = map(point); // How far away the nearest object is, and its cololur
		distance_travelled += surface.signed_distance;; // "March" the ray by the distance to the nearest object
		
		colour = surface.colour; // Sets base colour
		// colour = (1.0 - i/80.0) * colour; // Darkens around the edges
		colour = colour - min(max(calculate_normal(point).g, 0.0), 0.1); // Shades bottom half darker than top half
		// colour = colour*(0.5 + (1.0 - calculate_normal(point).g)*0.5); // Smoothly shades from top to bottom 

		if surface.signed_distance < 0.001 {
			break;
		}
		if distance_travelled > 100 {
      discard;
			// colour = vec3f(0.1);	
			break;
		}
	}
	
  // colour = vec3f(distance_travelled/5.0);
	return vec4f(colour, 1.0);
}

fn map(point: vec3f) -> Surface {
	let head = sdCircle(point - vec3f(0.0, -1.0, 0.0), 0.7, vec3f(0.9,0.7,0.6));
	let body = sdCircle(point, 1.0, vec3f(1.0, 0.2, 0.1));

	var q = vec3f(point.xy * rot2D(-0.3), point.z);
	let left_arm = sdVerticalCapsule(q - vec3f(-1.2, 0.0, 0.0), 1.0, 0.3, vec3f(1.0, 0.2, 0.1));
	q = vec3f(point.xy * rot2D(0.3), point.z);
	let right_arm = sdVerticalCapsule(q - vec3f(1.2, 0.0, 0.0), 1.0, 0.3, vec3f(1.0, 0.2, 0.1));
	let arms = min_with_colour(left_arm, right_arm);

	let torso = min_with_colour(arms, body);

	let left_leg = sdVerticalCapsule(point - vec3f(-0.4, 0.6, 0.0), 1.0, 0.3, vec3f(1.0, 0.2, 0.1));
	let right_leg = sdVerticalCapsule(point - vec3f(0.4, 0.6, 0.0), 1.0, 0.3, vec3f(1.0, 0.2, 0.1));
	let legs = min_with_colour(left_leg, right_leg);

	var human = min_with_colour(torso, legs);
	human = min_with_colour(head, human);

	let floor = sdPlane(point, -0.1, vec3(0.3, 0.2, 0.8));

	return min_with_colour(floor, human);
}

fn calculate_normal(point: vec3f) -> vec3f {
	// I dont understand this shit I just copied from google
	let epsilon = 0.001; // small number
	let centerDistance = map(point).signed_distance;
	let xDistance = map(point + vec3f(epsilon, 0, 0)).signed_distance;
	let yDistance = map(point + vec3f(0, epsilon, 0)).signed_distance;
	let zDistance = map(point + vec3f(0, 0, epsilon)).signed_distance;
	return (vec3f(xDistance, yDistance, zDistance) - centerDistance) / epsilon;
}

fn min_with_colour(object1: Surface, object2: Surface) -> Surface {
	if object2.signed_distance < object1.signed_distance {
		return object2;
	}
	return object1;
}

fn rot2D(angle: f32) -> mat2x2f {
	let s = sin(angle);
	let c = cos(angle);
	return mat2x2f(c, -s, s, c);
}

fn sdCircle(point: vec3f, radius: f32, colour: vec3f) -> Surface {
	return Surface(length(point) - radius, colour);
}

fn sdVerticalCapsule(point_immutable: vec3f, height: f32, radius: f32, colour: vec3f) -> Surface {
	var point = point_immutable;
	point.y -= clamp(point.y, 0.0, height);
	return Surface(length(point) - radius, colour);
}

fn sdPlane(point: vec3f, height: f32, colour: vec3f) -> Surface {
	return Surface(point.y - height, colour);
}
//#endregion
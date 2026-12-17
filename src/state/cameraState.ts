/*

    Camera Code from : https://webgpu.github.io/webgpu-samples/?sample=cameras#main.ts

*/

// Note: The code in this file does not use the 'dst' output parameter of functions in the
// 'wgpu-matrix' library, so produces many temporary vectors and matrices.
// This is intentional, as this sample prefers readability over performance.
import { type Mat4, type Vec3, type Vec4, mat4, vec3 } from "wgpu-matrix";
import type Input from "../inputs/inputs";

// Common interface for camera implementations
export default interface Camera {
  // update updates the camera using the user-input and returns the view matrix.
  update(delta_time: number, input: Input): Mat4;

  // The camera matrix.
  // This is the inverse of the view matrix.
  matrix: Mat4;
  // Alias to column vector 0 of the camera matrix.
  right: Vec4;
  // Alias to column vector 1 of the camera matrix.
  up: Vec4;
  // Alias to column vector 2 of the camera matrix.
  back: Vec4;
  // Alias to column vector 3 of the camera matrix.
  position: Vec4;
}

// The common functionality between camera implementations
class CameraBase {
  // The camera matrix
  private matrix_ = new Float32Array([
    1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1,
  ]);

  // The calculated view matrix
  private readonly view_ = mat4.create();

  // Aliases to column vectors of the matrix
  private right_ = new Float32Array(this.matrix_.buffer, 4 * 0, 4);
  private up_ = new Float32Array(this.matrix_.buffer, 4 * 4, 4);
  private back_ = new Float32Array(this.matrix_.buffer, 4 * 8, 4);
  private position_ = new Float32Array(this.matrix_.buffer, 4 * 12, 4);

  // Returns the camera matrix
  get matrix() {
    return this.matrix_;
  }
  // Assigns `mat` to the camera matrix
  set matrix(mat: Mat4) {
    mat4.copy(mat, this.matrix_);
  }

  // Returns the camera view matrix
  get view() {
    return this.view_;
  }
  // Assigns `mat` to the camera view
  set view(mat: Mat4) {
    mat4.copy(mat, this.view_);
  }

  // Returns column vector 0 of the camera matrix
  get right() {
    return this.right_;
  }
  // Assigns `vec` to the first 3 elements of column vector 0 of the camera matrix
  set right(vec: Vec3) {
    vec3.copy(vec, this.right_);
  }

  // Returns column vector 1 of the camera matrix
  get up() {
    return this.up_;
  }
  // Assigns `vec` to the first 3 elements of column vector 1 of the camera matrix
  set up(vec: Vec3) {
    vec3.copy(vec, this.up_);
  }

  // Returns column vector 2 of the camera matrix
  get back() {
    return this.back_;
  }
  // Assigns `vec` to the first 3 elements of column vector 2 of the camera matrix
  set back(vec: Vec3) {
    vec3.copy(vec, this.back_);
  }

  // Returns column vector 3 of the camera matrix
  get position() {
    return this.position_;
  }
  // Assigns `vec` to the first 3 elements of column vector 3 of the camera matrix
  set position(vec: Vec3) {
    vec3.copy(vec, this.position_);
  }
}

// WASDCamera is a camera implementation that behaves similar to first-person-shooter PC games.
export class WASDCamera extends CameraBase implements Camera {
  // The camera absolute pitch angle
  private pitch = 0;
  // The camera absolute yaw angle
  private yaw = 0;

  // The movement veloicty
  private readonly velocity_ = vec3.create();

  // Speed multiplier for camera movement
  movementSpeed = 10;

  // Speed multiplier for camera rotation
  rotationSpeed = 0.5;

  // Movement velocity drag coeffient [0 .. 1]
  // 0: Continues forever
  // 1: Instantly stops moving
  frictionCoefficient = 0.99;

  // Returns velocity vector
  get velocity() {
    return this.velocity_;
  }
  // Assigns `vec` to the velocity vector
  set velocity(vec: Vec3) {
    vec3.copy(vec, this.velocity_);
  }

  // Construtor
  constructor(options?: {
    // The initial position of the camera
    position?: Vec3;
    // The initial target of the camera
    target?: Vec3;
  }) {
    super();
    if (options && (options.position || options.target)) {
      const position = options.position ?? vec3.create(0, 0, -5);
      const target = options.target ?? vec3.create(0, 0, 0);
      const back = vec3.normalize(vec3.sub(position, target));
      this.recalculateAngles(back);
      this.position = position;
    }
  }

  // Returns the camera matrix
  get matrix() {
    return super.matrix;
  }

  // Assigns `mat` to the camera matrix, and recalcuates the camera angles
  set matrix(mat: Mat4) {
    super.matrix = mat;
    this.recalculateAngles(this.back);
  }

  update(deltaTime: number, input: Input): Mat4 {
    const sign = (positive: boolean, negative: boolean) =>
      (positive ? 1 : 0) - (negative ? 1 : 0);

    // Apply the delta rotation to the pitch and yaw angles
    this.yaw -= input.analog.x * deltaTime * this.rotationSpeed;
    this.pitch -= input.analog.y * deltaTime * this.rotationSpeed;

    // Wrap yaw between [0° .. 360°], just to prevent large accumulation.
    this.yaw = mod(this.yaw, Math.PI * 2);
    // Clamp pitch between [-90° .. +90°] to prevent somersaults.
    this.pitch = clamp(this.pitch, -Math.PI / 2, Math.PI / 2);

    // Save the current position, as we're about to rebuild the camera matrix.
    const position = vec3.copy(this.position);

    // Reconstruct the camera's rotation, and store into the camera matrix.
    super.matrix = mat4.rotateX(mat4.rotationY(this.yaw), this.pitch);

    // Calculate the new target velocity
    const digital = input.digital;
    const deltaRight = sign(digital.right, digital.left);
    const deltaUp = sign(digital.up, digital.down);
    const targetVelocity = vec3.create();
    const deltaBack = sign(digital.backward, digital.forward);
    vec3.addScaled(targetVelocity, this.right, deltaRight, targetVelocity);
    vec3.addScaled(targetVelocity, this.up, deltaUp, targetVelocity);
    vec3.addScaled(targetVelocity, this.back, deltaBack, targetVelocity);
    vec3.normalize(targetVelocity, targetVelocity);
    vec3.mulScalar(targetVelocity, this.movementSpeed, targetVelocity);

    // Mix new target velocity
    this.velocity = lerp(
      targetVelocity,
      this.velocity,
      Math.pow(1 - this.frictionCoefficient, deltaTime),
    );

    // Integrate velocity to calculate new position
    this.position = vec3.addScaled(position, this.velocity, deltaTime);

    // Invert the camera matrix to build the view matrix
    this.view = mat4.invert(this.matrix);
    // console.log(this.view);
    return this.view;
  }

  // Recalculates the yaw and pitch values from a directional vector
  recalculateAngles(dir: Vec3) {
    this.yaw = Math.atan2(dir[0], dir[2]);
    this.pitch = -Math.asin(dir[1]);
  }
}

// ArcballCamera is an orbit camera designed for inspecting and building a scene.
// Mouse movement is applied directly (without inertia) so the camera stops
// exactly when the user releases the orbit/pan button.
export class ArcballCamera extends CameraBase implements Camera {
  private target_: Vec3 = vec3.create(0, 0, 0);
  private distance_: number;
  private yaw: number;
  private elevation: number;

  // ------ Speed ------
  private readonly rotationSpeed = 0.003; // Radians of orbit per CSS pixel.
  private readonly zoomSpeed = 0.12; // Exponential zoom amount per normalized wheel unit
  private readonly panSpeed = 1.0; // World-space pan scale, relative to camera distance and canvas height
  private readonly movementSpeed = 6; // WASD movement speed at the reference distance
  private readonly movementReferenceDistance = 15; // Reference distance (at distance 15 of target speed = Arcball.movementSpeed (6))

  // ------ Min and Max Values ------
  // Minimum and maximum WASD movement speeds
  private readonly minMovementSpeed = 2;
  private readonly maxMovementSpeed = 18;

  private readonly minDistance = 3;
  private readonly maxDistance = 45;
  private readonly minElevation = (10 * Math.PI) / 180;
  private readonly maxElevation = (85 * Math.PI) / 180;

  constructor(options?: {
    target: Vec3;
    distance?: number;
    yaw?: number;
    elevation?: number;
  }) {
    super();
    this.target_ = vec3.clone(options?.target ?? vec3.create(1, 0, -0.5));
    this.distance_ = clamp(
      options?.distance ?? 15,
      this.minDistance,
      this.maxDistance,
    );
    this.yaw = options?.yaw ?? 0.65;
    this.elevation = clamp(
      options?.elevation ?? 0.6,
      this.minElevation,
      this.maxElevation,
    );
    this.rebuildCameraMatrix();
  }

  get target(): Vec3 {
    return this.target_;
  }

  set target(value: Vec3) {
    this.target_ = vec3.clone(value);
    this.target_[1] = 0;
    this.rebuildCameraMatrix();
  }

  get distance(): number {
    return this.distance_;
  }

  set distance(value: number) {
    this.distance_ = clamp(value, this.minDistance, this.maxDistance);
    this.rebuildCameraMatrix();
  }

  /** Updates orbit, pan and zoom, then returns the view matrix. */
  update(deltaTime: number, input: Input): Mat4 {
    this.updateAnalog(input);
    this.upadteDigital(deltaTime, input);

    this.rebuildCameraMatrix();
    this.view = mat4.invert(this.matrix);
    return this.view;
  }

  private updateAnalog(input: Input) {
    const { analog } = input;

    // Orbiting
    if (analog.orbiting) {
      this.yaw -= analog.x * this.rotationSpeed;
      this.elevation = clamp(
        this.elevation + analog.y * this.rotationSpeed,
        this.minElevation,
        this.maxElevation,
      );
      // Panning
    } else if (analog.panning) {
      const viewportHeight = Math.max(analog.canvasHeight, 1);
      const worldUnitsPerPixel =
        (this.distance_ * this.panSpeed) / viewportHeight;

      // Horizontal movement along the ground plane.
      const groundRight = vec3.normalize(
        vec3.create(this.right[0], 0, this.right[2]),
      );

      // Forward direction projected onto the ground plane.
      const groundForward = vec3.normalize(
        vec3.create(-this.back[0], 0, -this.back[2]),
      );

      // Dragging the scene moves the target in the opposite direction.
      vec3.addScaled(
        this.target_,
        groundRight,
        -analog.x * worldUnitsPerPixel,
        this.target_,
      );

      vec3.addScaled(
        this.target_,
        groundForward,
        analog.y * worldUnitsPerPixel,
        this.target_,
      );

      this.target_[1] = 0;
    }

    if (analog.zoom !== 0) {
      // Positive wheel delta means scrolling down, so move the camera away.
      this.distance_ = clamp(
        this.distance_ * Math.exp(analog.zoom * this.zoomSpeed),
        this.minDistance,
        this.maxDistance,
      );
    }
  }

  private upadteDigital(deltaTime: number, input: Input) {
    // Camera-relative WASD movement on the ground plane.
    const { digital } = input;

    const forwardInput = Number(digital.forward) - Number(digital.backward);

    const rightInput = Number(digital.right) - Number(digital.left);

    if (forwardInput !== 0 || rightInput !== 0) {
      const groundForward = vec3.normalize(
        vec3.create(-this.back[0], 0, -this.back[2]),
      );

      const groundRight = vec3.normalize(
        vec3.create(this.right[0], 0, this.right[2]),
      );

      const movement = vec3.create();

      vec3.addScaled(movement, groundForward, forwardInput, movement);

      vec3.addScaled(movement, groundRight, rightInput, movement);

      // Prevent faster diagonal movement.
      vec3.normalize(movement, movement);

      // Scale speed with the current orbit distance.
      const speed = clamp(
        this.movementSpeed * (this.distance_ / this.movementReferenceDistance),
        this.minMovementSpeed,
        this.maxMovementSpeed,
      );

      // Avoid large movement jumps after a stalled frame.
      const dt = Math.min(Math.max(deltaTime, 0), 0.1);

      vec3.addScaled(this.target_, movement, speed * dt, this.target_);
    }
  }

  private rebuildCameraMatrix() {
    const cosElevation = Math.cos(this.elevation);
    const back = vec3.create(
      Math.sin(this.yaw) * cosElevation,
      Math.sin(this.elevation),
      Math.cos(this.yaw) * cosElevation,
    );

    // Keep target to ground level
    this.target_[1] = 0;

    // A world-up reference keeps the camera upright as it orbits.
    const worldUp = vec3.create(0, 1, 0);
    const right = vec3.normalize(vec3.cross(worldUp, back));
    const up = vec3.normalize(vec3.cross(back, right));
    const position = vec3.add(this.target_, vec3.scale(back, this.distance_));

    this.back = back;
    this.right = right;
    this.up = up;
    this.position = position;
  }
}

// Returns `x` clamped between [`min` .. `max`]
function clamp(x: number, min: number, max: number): number {
  return Math.min(Math.max(x, min), max);
}

// Returns `x` float-modulo `div`
function mod(x: number, div: number): number {
  return x - Math.floor(Math.abs(x) / div) * div * Math.sign(x);
}

/*
// Returns `vec` rotated `angle` radians around `axis`
function rotate(vec: Vec3, axis: Vec3, angle: number): Vec3 {
  return vec3.transformMat4Upper3x3(vec, mat4.rotation(axis, angle));
}
  */

// Returns the linear interpolation between 'a' and 'b' using 's'
function lerp(a: Vec3, b: Vec3, s: number): Vec3 {
  return vec3.addScaled(a, vec3.sub(b, a), s);
}

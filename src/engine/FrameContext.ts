/** Everything a pass may need to know about the current frame. */
export interface CameraFrame {
  viewProj: Float32Array;
  invView: Float32Array;
  invProj: Float32Array;
  position: Float32Array; // vec4 (xyz + w)
}

export interface LightFrame {
  /** Unit vector from the surface TOWARD the active light (sun or moon). */
  lightDir: Float32Array;
  /** True when the active light is the moon (useful later for softer shadows). */
  isMoon: boolean;
  /** Packed uniform data (16 floats), ready to upload to the lighting shader. */
  data: Float32Array;
}

export interface ShadowFrame {
  // World -> light clip space (orthographic, WebGPU depth range 0..1)
  viewProj: Float32Array;
  // Packed uniform (20 floats) for the lighting shader
  data: Float32Array;
}

export interface FrameContext {
  dt: number;
  camera: CameraFrame;
  light: LightFrame;
  shadow: ShadowFrame;
}

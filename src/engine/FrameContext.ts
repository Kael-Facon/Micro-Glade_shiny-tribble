/** Everything a pass may need to know about the current frame. */
export interface CameraFrame {
  viewProj: Float32Array;
  invView: Float32Array;
  invProj: Float32Array;
  position: Float32Array; // vec4 (xyz + w)
}

export interface FrameContext {
  dt: number;
  camera: CameraFrame;
}

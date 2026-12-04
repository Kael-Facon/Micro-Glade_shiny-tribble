import { mat4, vec3 } from "wgpu-matrix";

import { WASDCamera } from "../state/cameraState";
import type Input from "../inputs/inputs";
import type { InputHandler } from "../inputs/inputs";
import type { PostProcessState } from "../state/postProcessState";
import type { LightingState } from "../state/lightingState";

import { Scene } from "../scene/scene";
import { BrickWall } from "../scene/brickWall";
import { Renderer } from "./renderPass/Render";
import { configureContext } from "./initWebGPU";
import { screenToGround } from "./ScreenToGround";
import type { FrameContext } from "./FrameContext";

/**
 * Owns the render loop, the scene and the camera.
 * Lifecycle: `new Engine(...)` -> `start()` -> `dispose()`.
 */
export class Engine {
  private readonly device: GPUDevice;
  private readonly context: GPUCanvasContext;
  private readonly renderer: Renderer;

  private readonly camera = new WASDCamera();
  private readonly scene: Scene;
  private readonly wall: BrickWall;
  private previewWall: BrickWall | undefined;
  private previewAnchor: Float32Array | undefined;

  private readonly lState: LightingState;
  private readonly readInput: InputHandler;

  private rafId = 0;
  private disposed = false;
  private lastTimestamp = 0;
  private accumulatedTime = 0;

  constructor(
    device: GPUDevice,
    context: GPUCanvasContext,
    format: GPUTextureFormat,
    lState: LightingState,
    ppState: PostProcessState,
    readInput: InputHandler,
  ) {
    this.device = device;
    this.context = context;
    this.lState = lState;
    this.readInput = readInput;
    configureContext(device, context, format);

    this.wall = new BrickWall([
      vec3.create(-1, 0, -3),
      vec3.create(-1, 0, -1),
      vec3.create(1, 0, 1),
      vec3.create(4, 0, 2),
    ]);

    this.scene = new Scene();
    this.scene.brickWall = this.wall;

    this.renderer = new Renderer(
      device,
      this.scene,
      context,
      format,
      lState,
      ppState,
    );
  }

  start() {
    this.lastTimestamp = performance.now();
    this.rafId = requestAnimationFrame(this.frame);
  }

  /** Stops the loop and releases the GPU. Safe to call more than once. */
  dispose() {
    if (this.disposed) return;
    this.disposed = true;

    cancelAnimationFrame(this.rafId);
    this.renderer.dispose();
    this.context.unconfigure();
    this.device.destroy();
  }

  private frame = (now: number) => {
    if (this.disposed) return;

    const dt = (now - this.lastTimestamp) / 1000;
    this.lastTimestamp = now;

    // Read inputs ONCE per frame and share the snapshot
    const input = this.readInput();

    // The canvas size may have changed since the last frame, so we need to resize the renderer
    // The canvas size is driven by the DOM (useCanvasResize); follow it here,
    // between frames, so a resize can never happen in the middle of one.
    const { width, height } = this.context.canvas;
    this.renderer.resize(width, height);

    const frame = this.buildFrame(dt, input);
    this.handleInput(input, frame);

    this.accumulatedTime += dt;
    if (this.accumulatedTime > 0.1) this.accumulatedTime = 0;

    this.renderer.render(frame);

    this.rafId = requestAnimationFrame(this.frame);
  };

  private buildFrame(dt: number, input: Input): FrameContext {
    const { canvas } = this.context;
    const aspect = canvas.width / canvas.height;
    const projection = mat4.perspective((2 * Math.PI) / 5, aspect, 1, 100.0);

    const view = this.camera.update(dt, input);

    return {
      dt,
      camera: {
        viewProj: mat4.multiply(projection, view),
        invView: mat4.invert(view),
        invProj: mat4.invert(projection),
        position: this.camera.position,
      },
    };
  }

  private handleInput(input: Input, frame: FrameContext) {
    const { wall } = this;

    // --- Non throttled inputs ---

    // Adjust the wall curvature with keyboard input
    if (input.digital.incCurvature) wall.adjustCurvature(0.05);
    if (input.digital.decCurvature) wall.adjustCurvature(-0.05);

    // Change the display mode with keyboard input
    if (input.digital.changeDisplay) {
      this.lState.set("display", (this.lState.get("display") + 1) % 4);
    }

    // Toggle wall preview with keyboard input
    if (input.digital.toggleWallPreview) {
      this.scene.previewEnabled = !this.scene.previewEnabled;
    }

    // Add a new wall part with mouse click
    if (input.analog.clicked) {
      const worldPosition = screenToGround(
        this.context.canvas,
        input.analog.cx,
        input.analog.cy,
        frame,
      );

      if (
        worldPosition !== null &&
        !isNaN(worldPosition[0]) &&
        !isNaN(worldPosition[1]) &&
        !isNaN(worldPosition[2])
      ) {
        wall.addWallPart(
          vec3.create(worldPosition[0], worldPosition[1], worldPosition[2]),
        );
      }
    }

    // --- Throttled inputs ---

    // Add a new wall part with keyboard input (throttled)
    if (this.accumulatedTime !== 0) return;
    if (input.digital.addCube) {
      const t = Date.now() / 2000;
      const dist = 10;
      wall.addWallPart(vec3.create(Math.sin(t) * dist, 0, Math.cos(t) * dist));
    }

    this.updateWallPreview(input, frame);
  }

  private updateWallPreview(input: Input, frame: FrameContext) {
    if (!this.scene.previewEnabled) {
      this.scene.previewWall = undefined;
      return;
    }

    const cursorPosition = screenToGround(
      this.context.canvas,
      input.analog.cx,
      input.analog.cy,
      frame,
    );

    if (!cursorPosition) {
      this.scene.previewWall = undefined;
      return;
    }

    const anchor = this.wall.points[this.wall.points.length - 1];
    if (!anchor) return;

    // Create a new preview whenever the committed endpoint changes.
    if (
      !this.previewWall ||
      !this.previewAnchor ||
      !vec3.equalsApproximately(this.previewAnchor, anchor)
    ) {
      this.previewAnchor = vec3.clone(anchor, vec3.create());
      this.previewWall = new BrickWall([
        vec3.clone(anchor),
        vec3.clone(cursorPosition),
      ]);
    } else {
      this.previewWall.setEndPoint(cursorPosition);
    }

    this.scene.previewWall = this.previewWall;
  }
}

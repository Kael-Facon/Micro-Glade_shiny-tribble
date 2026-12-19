import { mat4, vec3 } from "wgpu-matrix";

import { ArcballCamera } from "../state/cameraState";
import type { InputController, Action, InputMode } from "../inputs/inputs";
import type Input from "../inputs/inputs";
import type { PostProcessState } from "../state/postProcessState";
import type { LightingState } from "../state/lightingState";
import type { ShadowState } from "../state/shadowState";

import { Scene } from "../scene/scene";
import { BrickWall } from "../scene/brickWall";
import { computeLight } from "../scene/light";
import { computeShadow } from "../scene/shadow";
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

  private readonly camera = new ArcballCamera(); // WASDCamera();
  private readonly scene: Scene;
  private readonly wall: BrickWall;

  private readonly lState: LightingState;
  private readonly sState: ShadowState;

  // Input handling is done in two stages: the InputController emits events,
  // and the Engine polls a snapshot of the current state each frame.
  private readonly input: InputController;
  private viewMode: InputMode = "building";
  private lastframe: FrameContext | undefined;
  private unsubscribers: Array<() => void> = [];
  // private readonly readInput: InputHandler;

  private rafId = 0;
  private disposed = false;
  private lastTimestamp = 0;
  // private accumulatedTime = 0;

  constructor(
    device: GPUDevice,
    context: GPUCanvasContext,
    format: GPUTextureFormat,
    lState: LightingState,
    sState: ShadowState,
    ppState: PostProcessState,
    input: InputController,
  ) {
    this.device = device;
    this.context = context;
    this.lState = lState;
    this.sState = sState;
    this.input = input;
    this.unsubscribers = [
      input.events.on("action", ({ action }) => this.onAction(action)),
      input.events.on("click", ({ x, y }) => this.onClick(x, y)),
    ];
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

    this.unsubscribers.forEach((unsubscribe) => unsubscribe());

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
    const input = this.input.read();

    // The canvas size may have changed since the last frame, so we need to resize the renderer
    // The canvas size is driven by the DOM (useCanvasResize); follow it here,
    // between frames, so a resize can never happen in the middle of one.
    const { width, height } = this.context.canvas;
    this.renderer.resize(width, height);

    // Advance the day cycle FIRST, so the whole frame sees the same time
    if (this.lState.get("autoCycle")) {
      const t = this.lState.get("timeOfDay") + dt * this.lState.get("daySpeed");
      this.lState.set("timeOfDay", t - Math.floor(t)); // wrap to [0, 1)
    }

    const frame = this.buildFrame(dt, input);
    this.lastframe = frame;
    this.updateWallPreview(input, frame);

    this.renderer.render(frame);
    this.rafId = requestAnimationFrame(this.frame);
  };

  private buildFrame(dt: number, input: Input): FrameContext {
    const { canvas } = this.context;
    const aspect = canvas.width / canvas.height;
    const projection = mat4.perspective((2 * Math.PI) / 5, aspect, 0.5, 200.0);

    const view = this.camera.update(dt, input);
    const light = computeLight(this.lState.get("timeOfDay"));
    // Compute shadow radius based on the camera distance to the target
    const shadow = computeShadow(
      light.lightDir,
      this.camera.target,
      this.camera.distance,
      this.sState,
    );

    return {
      dt,
      camera: {
        viewProj: mat4.multiply(projection, view),
        invView: mat4.invert(view),
        invProj: mat4.invert(projection),
        position: this.camera.position,
      },
      light: light,
      shadow: shadow,
    };
  }

  // ------ Input events handling ------
  private onAction(action: Action) {
    switch (action) {
      case "incCurvature":
        this.wall.adjustCurvature(0.05);
        break;
      case "decCurvature":
        this.wall.adjustCurvature(-0.05);
        break;
      case "changeDisplay":
        this.lState.set("display", (this.lState.get("display") + 1) % 5);
        break;
      case "toggleWallPreview":
        this.scene.previewEnabled = !this.scene.previewEnabled;
        break;
      case "changeToneMap":
        this.lState.set("toneMap", (this.lState.get("toneMap") + 1) % 4);
        break;
      case "toggleDayCycle":
        this.lState.set("autoCycle", this.lState.get("autoCycle") === 0);
        break;
      case "switchViewMode": {
        this.viewMode = this.viewMode === "building" ? "visiting" : "building";
        this.scene.previewEnabled = this.viewMode === "building";
        this.input.setMode(this.viewMode);
        break;
      }
      case "addCube": {
        const t = Date.now() / 2000;
        this.wall.addWallPart(
          vec3.create(Math.sin(t) * 10, 0, Math.cos(t) * 10),
        );
        break;
      }
    }
  }

  private onClick(x: number, y: number) {
    if (!this.lastframe) return;
    const worldPosition = screenToGround(
      this.context.canvas,
      x,
      y,
      this.lastframe,
    );
    if (worldPosition && !worldPosition.some(Number.isNaN))
      this.wall.addWallPart(vec3.clone(worldPosition));
  }
  // ------

  private updateWallPreview(input: Input, frame: FrameContext) {
    if (!this.scene.previewEnabled) {
      this.clearWallPreview();
      return;
    }

    const cursorPosition = screenToGround(
      this.context.canvas,
      input.analog.cx,
      input.analog.cy,
      frame,
    );

    if (!cursorPosition) {
      this.scene.previewInstanceData = new Float32Array(0);
      return;
    }

    const previewData = this.wall.getPreviewInstanceData(cursorPosition);

    // Only notify the renderer when the data actually changes.
    if (previewData !== this.scene.previewInstanceData) {
      this.scene.previewInstanceData = previewData;
      this.scene.previewVersion++;
    }
  }

  private clearWallPreview() {
    if (this.scene.previewInstanceData.length === 0) return;

    this.scene.previewInstanceData = new Float32Array(0);
    this.scene.previewVersion++;
  }
}

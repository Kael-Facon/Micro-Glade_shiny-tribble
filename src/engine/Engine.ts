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
  private readonly wall: BrickWall;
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

    const scene = new Scene();
    this.wall = new BrickWall([
      vec3.create(-1, 0, -3),
      vec3.create(-1, 0, -1),
      vec3.create(1, 0, 1),
      vec3.create(4, 0, 2),
    ]);
    scene.brickWall = this.wall;

    this.renderer = new Renderer(
      device,
      scene,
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

    const frame = this.buildFrame(dt, input);
    this.handleInput(input);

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

  private handleInput(input: Input) {
    // Throttle (temporary, see the "event-based inputs" step)
    if (this.accumulatedTime !== 0) return;
    const { wall } = this;

    if (input.digital.addCube) {
      const t = Date.now() / 2000;
      const dist = 10;
      wall.addWallPart(vec3.create(Math.sin(t) * dist, 0, Math.cos(t) * dist));
    }

    if (input.digital.incCurvature) wall.adjustCurvature(0.05);
    if (input.digital.decCurvature) wall.adjustCurvature(-0.05);

    if (input.digital.changeDisplay) {
      this.lState.set("display", (this.lState.get("display") + 1) % 4);
    }

    if (input.analog.clicked && input.analog.touching) {
      wall.addWallPart(
        vec3.create(input.analog.cx / 100, 0, input.analog.cy / 100),
      );
    }
  }
}

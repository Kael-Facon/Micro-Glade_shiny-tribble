import { WASDCamera } from '../state/cameraState';
import { type InputHandler } from '../inputs/inputs';
import { PostProcessState } from '../state/postProcessState';

import { mat4 } from 'wgpu-matrix';
import type Camera from '../state/cameraState';
import { Scene } from '../scene/scene';
import { Point } from '../math/points';
import { BrickWall } from '../scene/brickWall';

function getModelViewProjectionMatrix(
  canvas: HTMLCanvasElement | OffscreenCanvas,
  deltaTime: number,
  camera: Camera,
  inputHandler: InputHandler,
): Float32Array<ArrayBufferLike>[] {
  const aspect = canvas.width / canvas.height;
  const projectionMatrix = mat4.perspective((2 * Math.PI) / 5, aspect, 1, 100.0);
  const modelViewProjectionMatrix = mat4.create();
  const InvViewMatrix = mat4.create();
  const InvProjectionMatrix = mat4.create();

  // const camera = cameras[params.type];
  const viewMatrix = camera.update(deltaTime, inputHandler());
  mat4.multiply(projectionMatrix, viewMatrix, modelViewProjectionMatrix);
  mat4.invert(projectionMatrix, InvProjectionMatrix);
  mat4.invert(viewMatrix, InvViewMatrix);

  return [modelViewProjectionMatrix, InvViewMatrix, InvProjectionMatrix];
}

export function createRenderer(
  device: GPUDevice,
  context: GPUCanvasContext,
  format: GPUTextureFormat,
  PPState: PostProcessState,
  inputHandler: InputHandler,
) 
  {
  console.log("Initialize Renderers and Camera");

  // Init Scene
  const scene = new Scene();
  const wall = new BrickWall([
    new Point(-1., 0., -3.),
    new Point(-1., 0., -1.),
    new Point(1., 0., 1.),
    new Point(4., 0., 2.),
  ]);
  scene.brickWall = wall;

  // Init Renderers
  const renderer = new RendererOld(device, scene, context, format, PPState);

  // Init Camera
  const camera = new WASDCamera();

  // Render
  let time = Date.now();
  let cummulatedT = 0.;
  function frame() {
    // Compute Delta time
    const t = Date.now();
    const deltaTime = (t - time) / 1000;
    time = t;
    
    writeUniformBuffers(
      device,
      context,
      renderer.RPass.uniformBuffer, 
      renderer.RMPass.uniformBuffer, 
      renderer.PPPass.uniformBuffer, 
      PPState,
      camera,
      deltaTime,
      inputHandler
    );

    // renderer.depth.depthA.
        
    // Inputs
    handleInput(inputHandler, cummulatedT, wall);

    cummulatedT += deltaTime;
    if (cummulatedT > .1)
      cummulatedT = 0.;

    renderer.render();
    
    requestAnimationFrame(frame);
  }
  
  frame();
}


import RenderTarget from './buffers/RenderTarget';
import { Renderer, RendererOld } from './renderPass/Render';

export function createRendererNew(
  device: GPUDevice,
  context: GPUCanvasContext,
  format: GPUTextureFormat,
  PPState: PostProcessState,
  inputHandler: InputHandler,
) 
  {
  console.log("Initialize Renderers and Camera");

  // Init Scene
  const scene = new Scene();

  const wall = new BrickWall([
    new Point(-1., 0., -3.),
    new Point(-1., 0., -1.),
    new Point(1., 0., 1.),
    new Point(4., 0., 2.),
  ]);
  scene.brickWall = wall;

  // Init RenderTarget
  const width = context.canvas.width;
  const height = context.canvas.height;
  const renderTarget = new RenderTarget(context);
  
  // Init Renderer
  const renderer = new Renderer(device, renderTarget, scene, width, height);

  // Init Camera
  const camera = new WASDCamera();

  // Render
  let time = Date.now();
  let cummulatedT = 0.;
  function frame() {
    // Compute Delta time
    const t = Date.now();
    const deltaTime = (t - time) / 1000;
    time = t;

    // Write Uniforms Data
    writeUniformBuffers(
      device, 
      context,
      renderer.rasterPass.uniformBuffer,
      renderer.raymarcherPass.uniformBuffer,
      null, //renderer.rasterPass.uniformBuffer,
      null,
      camera, 
      deltaTime, 
      inputHandler);
    // Inputs

    handleInput(inputHandler, cummulatedT, wall);
  
    cummulatedT += deltaTime;
    if (cummulatedT > .1)
      cummulatedT = 0.;

    // Use Pipeline
    renderer.render();

    requestAnimationFrame(frame);
  }
  
  frame();
}


function writeUniformBuffers(
  device: GPUDevice,
  context: GPUCanvasContext,
  // renderer: Renderer,
  SBuffer: GPUBuffer,
  RMBuffer: GPUBuffer,
  PPBuffer: GPUBuffer | null,
  PPState: PostProcessState | null,
  camera: Camera,
  deltaTime: number,
  inputHandler: InputHandler,
) {
  // Get transformation matrix of camera
  const [VPMMatrix, InvView, InvProj] = getModelViewProjectionMatrix(
    context.canvas,
    deltaTime,
    camera,
    inputHandler,
  );

  // Write Uniforms Datas
  // Raster Pass
  device.queue.writeBuffer(
    SBuffer,
    0,
    VPMMatrix.buffer,
    VPMMatrix.byteOffset,
    VPMMatrix.byteLength,
  );

  // RayMarcher Pass
  device.queue.writeBuffer(
    RMBuffer,
    0,
    InvView.buffer,
    InvView.byteOffset,
    InvView.byteLength,
  );
  device.queue.writeBuffer(
    RMBuffer,
    4 * 4 * 4,
    InvProj.buffer,
    InvProj.byteOffset,
    InvProj.byteLength,
  );
  device.queue.writeBuffer(
    RMBuffer,
    4 * 4 * 4 * 2,
    VPMMatrix.buffer,
    VPMMatrix.byteOffset,
    VPMMatrix.byteLength,
  );
  device.queue.writeBuffer(
    RMBuffer,
    4 * 4 * 4 * 3,
    camera.position.buffer,
    camera.position.byteOffset,
    camera.position.byteLength,
  );

  // Post Processing
  if (PPBuffer && PPState) { 
    device.queue.writeBuffer(
      PPBuffer,
      0,
      PPState.uniformBuffer.buffer,
      PPState.uniformBuffer.byteOffset,
      PPState.uniformBuffer.byteLength,
    );
  }
}

function handleInput(
  inputHandler: InputHandler,
  cummulatedT: number,
  wall: BrickWall,
) {
  const input = inputHandler();

  // Udpate Scene regarding inputs
  if (cummulatedT == 0. && input.digital.addCube) {
    const t = Date.now() / 2000;
    const dist = 10.;
    wall.addWallPart(new Point(Math.sin(t) * dist, 0., Math.cos(t) * 10.))
    wall.computeWallGeomSpline();
    wall.changed = true;
  }

  if (cummulatedT == 0. && input.digital.incCurvature) {
    wall.spline.curvature += 0.05;
    wall.computeWallGeomSpline();
    wall.changed = true;
  }
  if (cummulatedT == 0. && input.digital.decCurvature) {
    wall.spline.curvature -= 0.05;
    wall.computeWallGeomSpline();
    wall.changed = true;
  }

  if (cummulatedT == 0. && input.analog.clicked && input.analog.touching) {
    console.log(input.analog.cx);
    console.log(input.analog.cy);
    wall.addWallPart(new Point(input.analog.cx / 100, 0., input.analog.cy / 100));
    wall.computeWallGeomSpline();
    wall.changed = true;
  }
}
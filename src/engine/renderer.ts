import { sceneRenderer } from './renderPass/sceneRenderer';
import { PostProcessRenderer } from './renderPass/postProcessRenderer';
import { RayMarchingRenderer } from './renderPass/RayMarchingRenderer';

import { WASDCamera } from '../state/cameraState';
import { type InputHandler } from '../inputs/inputs';
import { PostProcessState } from '../state/postProcessState';

import { mat4 } from 'wgpu-matrix';
import type Camera from '../state/cameraState';
import { Scene } from '../scene/scene';
import { Object } from '../scene/object';
// import { cubeVertexArray, cubeVertexCount } from '../geometry/simple_cube';
import { floorVertexArray, floorVertexCount } from '../geometry/simple_floor';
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
  /*
  const wall = new Wall(new WallDescriptor([
    new Point(-2., 0., -3.),
    new Point(-1., 0., -1.),
    new Point(1., 0., 1.),
  ]));
  */
 const wall = new BrickWall([
    new Point(-1., 0., -3.),
    new Point(-1., 0., -1.),
    new Point(1., 0., 1.),
    new Point(4., 0., 2.),
  ]);

  // scene.add(new Object(cubeVertexArray, cubeVertexCount));
  scene.brickWall = wall;
  scene.add(new Object(floorVertexArray, floorVertexCount));

  // Init Renderers
  const SRenderer = new sceneRenderer(device, context, scene);
  const RMRenderer = new RayMarchingRenderer(device, context);//, format);//, scene);
  const PPRenderer = new PostProcessRenderer(device, context, format, PPState);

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
    
    // Get transformation matrix of camera
    const [VPMMatrix, InvView, InvProj] = getModelViewProjectionMatrix(
      context.canvas,
      deltaTime,
      camera,
      inputHandler,
    );

    // Write Uniforms Datas
    device.queue.writeBuffer(
      SRenderer.uniformBuffer,
      0,
      VPMMatrix.buffer,
      VPMMatrix.byteOffset,
      VPMMatrix.byteLength,
    );

    device.queue.writeBuffer(
      RMRenderer.uniformBuffer,
      0,
      InvView.buffer,
      InvView.byteOffset,
      InvView.byteLength,
    );
    device.queue.writeBuffer(
      RMRenderer.uniformBuffer,
      4 * 4 * 4,
      InvProj.buffer,
      InvProj.byteOffset,
      InvProj.byteLength,
    );
    device.queue.writeBuffer(
      RMRenderer.uniformBuffer,
      4 * 4 * 4 * 2,
      camera.position.buffer,
      camera.position.byteOffset,
      camera.position.byteLength,
    );


    device.queue.writeBuffer(
      PPRenderer.uniformBuffer,
      0,
      PPState.uniformBuffer.buffer,
      PPState.uniformBuffer.byteOffset,
      PPState.uniformBuffer.byteLength,
    );

    // Create Command and Pass encoders
    const commandEncoder = device.createCommandEncoder();
    
    // Inputs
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

    cummulatedT += deltaTime;
    if (cummulatedT > .1)
      cummulatedT = 0.;

    // Use Pipeline
    // RMRenderer.addPass(commandEncoder, PPRenderer.renderTarget);
    RMRenderer.addPass(commandEncoder, PPRenderer.renderTarget);
    SRenderer.addPass(commandEncoder, PPRenderer.renderTarget);
    // RMRenderer.addPass(commandEncoder, context.getCurrentTexture());
    PPRenderer.addPass(commandEncoder, context.getCurrentTexture());

    device.queue.submit([commandEncoder.finish()]);
    requestAnimationFrame(frame);
  }
  
  frame();
}

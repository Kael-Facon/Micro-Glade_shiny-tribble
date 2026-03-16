import { sceneRenderer } from './renderPass/sceneRenderer';
import { PostProcessRenderer } from './renderPass/postProcessRenderer';
import { WASDCamera } from '../state/cameraState';
import { type InputHandler } from '../inputs/inputs';
import { PostProcessState } from '../state/postProcessState';

import { mat4 } from 'wgpu-matrix';
import type Camera from '../state/cameraState';
import { Scene } from '../scene/scene';
import { Object } from '../scene/object';
// import { cubeVertexArray, cubeVertexCount } from '../geometry/simple_cube';
import { floorVertexArray, floorVertexCount } from '../geometry/simple_floor';
import { Wall, WallDescriptor } from '../scene/wall';
import { Point } from '../math/points';
import { BrickWall } from '../scene/brickWall';

function getModelViewProjectionMatrix(
  canvas: HTMLCanvasElement | OffscreenCanvas,
  deltaTime: number,
  camera: Camera,
  inputHandler: InputHandler,
): Float32Array<ArrayBufferLike> {
  const aspect = canvas.width / canvas.height;
  const projectionMatrix = mat4.perspective((2 * Math.PI) / 5, aspect, 1, 100.0);
  const modelViewProjectionMatrix = mat4.create();
  // const camera = cameras[params.type];
  const viewMatrix = camera.update(deltaTime, inputHandler());
  mat4.multiply(projectionMatrix, viewMatrix, modelViewProjectionMatrix);
  return modelViewProjectionMatrix;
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
  ]);

  // scene.add(new Object(cubeVertexArray, cubeVertexCount));
  scene.brickWall = wall;
  scene.add(new Object(floorVertexArray, floorVertexCount));

  // Init Renderers
  const SRenderer = new sceneRenderer(device, context, scene);
  // const PPState = new PostProcessState();
  const PPRenderer = new PostProcessRenderer(device, context, format, PPState);
  const camera = new WASDCamera();
  // const camera = new Camera(context.canvas.width, context.canvas.height);

  let time = Date.now();
  let cummulatedT = 0.;
  // Render
  function frame() {
    // Compute Delta time
    const t = Date.now();
    const deltaTime = (t - time) / 1000;
    time = t;
    // Get transformation matrix of camera
    const VPMMatrix = getModelViewProjectionMatrix(
      context.canvas,
      deltaTime,
      camera,
      inputHandler,
    );

    device.queue.writeBuffer(
      SRenderer.uniformBuffer,
      0,
      VPMMatrix.buffer,
      VPMMatrix.byteOffset,
      VPMMatrix.byteLength,
    );

    /*
    if (scene.brickWall) { 
      const instanceViews = scene.brickWall.getModelView();
      device.queue.writeBuffer(
        SRenderer.uniformBuffer,
        16 * 4,
        instanceViews.buffer,
        instanceViews.byteOffset,
        instanceViews.byteLength,
      );
    }*/
    device.queue.writeBuffer(
      PPRenderer.uniformBuffer,
      0,
      PPState.uniformBuffer.buffer,
      PPState.uniformBuffer.byteOffset,
      PPState.uniformBuffer.byteLength,
    );

    // Create Command and Pass encoders
    const commandEncoder = device.createCommandEncoder();
    
    // Udpate Scene regarding inputs
    if (cummulatedT == 0. && inputHandler().digital.addCube) {
      console.log("test");
      // const obj = new Object(cubeVertexArray, cubeVertexCount);
      // obj.addRandomOffset();
      // scene.add(obj);
      const t = Date.now() / 2000;
      const dist = 10.;
      wall.addWallPart(new Point(Math.sin(t) * dist, 0., Math.cos(t) * 10.))
      wall.computeWallGeom();
      
      /*
      wall.buildWallAngles();
      scene.objects[0].geometry = wall.geometry;
      scene.objects[0].vertexCount = wall.vertexCount;
      scene.changed = true;
      */
    }
    cummulatedT += deltaTime;
    if (cummulatedT > .1)
      cummulatedT = 0.;

    // Use Pipeline
    SRenderer.addPass(commandEncoder, PPRenderer.renderTarget);
    PPRenderer.addPass(commandEncoder, context.getCurrentTexture());

    device.queue.submit([commandEncoder.finish()]);
    requestAnimationFrame(frame);
  }
  
  frame();
}

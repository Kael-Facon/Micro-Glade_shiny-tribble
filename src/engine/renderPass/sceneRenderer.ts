import { 
  instanceMatrixOffset0, 
  instanceMatrixOffset1, 
  instanceMatrixOffset2, 
  instanceMatrixOffset3, 
  instanceMatrixSize, 
  vertexNormalOffset,
  vertexPositionOffset,
  vertexSize 
} from '../../scene/object';
import type { Scene } from '../../scene/scene';
import type { Object } from '../../scene/object';

import shader from "../../shaders/instanced_cube.wgsl";

function createVertexBuffer(device: GPUDevice, vertexArray: Float32Array<ArrayBuffer>) {
  const verticesBuffer = device.createBuffer({
    label: "Cell vertices",
    size: vertexArray.byteLength,
    usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
    mappedAtCreation: true,
  });
  new Float32Array(verticesBuffer.getMappedRange()).set(vertexArray);
  verticesBuffer.unmap();

  return verticesBuffer;
}

export class sceneRenderer {
    device: GPUDevice;
    pipeline: GPURenderPipeline;
    depthTexture: GPUTexture;
    uniformBuffer: GPUBuffer;
    uniformBindGroup: GPUBindGroup;

    objects: [GPUBuffer, number][];
    scene: Scene;

    constructor(
      device: GPUDevice,
      context: GPUCanvasContext,
      scene: Scene,
    )
    {
      this.device = device;
      this.scene = scene;
      const sceneObject = this.scene.getGeometry();

      this.objects = sceneObject.map(
        (obj: Object) => { 
          return [createVertexBuffer(device, obj.geometry), obj.vertexCount];
      });

      // Shader
      const module = device.createShaderModule({
          label: 'Vert cube shader',
          code: shader,
      });

      // Pipeline
      this.pipeline = device.createRenderPipeline({
          label: "Cube pipeline",
          layout: "auto",

          vertex: {
          module: module,
          entryPoint: "vs_main",
          buffers: [
              {
              arrayStride: vertexSize,
              attributes: [
                // position
                { shaderLocation: 0, offset: vertexPositionOffset, format: "float32x3", },
                // normal
                { shaderLocation: 1, offset: vertexNormalOffset, format: "float32x3", },
              ],
              },
              {
              arrayStride: instanceMatrixSize,
              stepMode: "instance",
              attributes: [
                // Instance Matrix
                { shaderLocation: 2, offset: instanceMatrixOffset0, format: "float32x4", },
                { shaderLocation: 3, offset: instanceMatrixOffset1, format: "float32x4", },
                { shaderLocation: 4, offset: instanceMatrixOffset2, format: "float32x4", },
                { shaderLocation: 5, offset: instanceMatrixOffset3, format: "float32x4", },
              ],
              }
          ],
          },

          fragment: {
          module: module,
          entryPoint: "fs_main",
          targets: [{ format: 'rgba8unorm' }],
          },

          primitive: {
          topology: "triangle-list",
          cullMode: "back",
          },

          depthStencil: {
          depthWriteEnabled: true,
          depthCompare: "less",
          format: "depth24plus",
          },
      });

      this.depthTexture = device.createTexture({
          size: [context.canvas.width, context.canvas.height],
          format: "depth24plus",
          usage: GPUTextureUsage.RENDER_ATTACHMENT,
      });

      // Uniforms
      const uniformBufferSize = 4 * 4 * 4; // 4x4 matrix
      this.uniformBuffer = device.createBuffer({
        size: uniformBufferSize,
        usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
      });

      this.uniformBindGroup = device.createBindGroup({
        layout: this.pipeline.getBindGroupLayout(0),
        entries: [{ binding: 0, resource: this.uniformBuffer }],
      });
    }

    addPass(commandEncoder: GPUCommandEncoder, target: GPUTexture) {
      // Create Descriptors
      //// Render Pass
      const renderPassDescriptor: GPURenderPassDescriptor = {
        label: "Render Pass",
        colorAttachments: [
          {
            view: target.createView(),
            clearValue: [0.5, 0.5, 0.5, 1.0],
            loadOp: "load", // Load to take RayMarching Result
            storeOp: "store",
          },
        ],
        depthStencilAttachment: {
          view: this.depthTexture.createView(),

          depthClearValue: 1.0,
          depthLoadOp: "clear",
          depthStoreOp: "store",
        },
      };

      //// Base Render Pass
      const RenderPassEncoder = commandEncoder.beginRenderPass(renderPassDescriptor);
      RenderPassEncoder.setPipeline(this.pipeline);
      RenderPassEncoder.setBindGroup(0, this.uniformBindGroup);

      if (this.scene.changed) {
        const sceneObject = this.scene.getGeometry();

        this.objects = sceneObject.map(
          (obj: Object) => { 
            return [createVertexBuffer(this.device, obj.geometry),obj.vertexCount];
          });
          
        this.scene.changed = false;
      }

      /*
      for (let i = 0; i < this.objects.length; i++) {
        RenderPassEncoder.setVertexBuffer(0, this.objects[i][0]);
        RenderPassEncoder.draw(this.objects[i][1]);
      }
      */

      // Draw call for instancing
      if (this.scene.brickWall) {
        if (!this.scene.brickWall.vertexBuffer) {
          this.scene.brickWall.vertexBuffer = createVertexBuffer(this.device, this.scene.brickWall.geometry)
        }
        if (this.scene.brickWall.changed || !this.scene.brickWall.instanceBuffer) {
          const views = this.scene.brickWall.getModelView();

          if (this.scene.brickWall.instanceBuffer) {
            this.scene.brickWall.instanceBuffer.destroy();
          }

          this.scene.brickWall.instanceBuffer = createVertexBuffer(this.device, views);
          this.scene.brickWall.changed = false;
        }

        RenderPassEncoder.setVertexBuffer(0, this.scene.brickWall.vertexBuffer);
        RenderPassEncoder.setVertexBuffer(1, this.scene.brickWall.instanceBuffer);
        RenderPassEncoder.draw(this.scene.brickWall.vertexCount, this.scene.brickWall.displacement.length, 0, 0);
        
        // RenderPassEncoder.drawIndexed(); // Better just need to upadte model
      }

      RenderPassEncoder.end();
    }
}
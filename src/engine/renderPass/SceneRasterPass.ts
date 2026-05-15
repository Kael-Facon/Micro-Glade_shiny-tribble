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
import type GBuffer from '../buffers/G-Buffer';
import RenderPass from './RenderPass';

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

export class SceneRasterPass extends RenderPass {
    uniformBuffer: GPUBuffer;
    uniformBindGroup: GPUBindGroup;

    objects: [GPUBuffer, number][];
    scene: Scene;

    constructor(
      device: GPUDevice,
      scene: Scene,
      gbuffer: GBuffer,
    ) {      
				// Shader
      	const module = device.createShaderModule({
          label: 'Scene Raster Shader Module',
          code: shader,
      	});

        // Pipeline
        const pipeline = device.createRenderPipeline({
            label: "Scene Raster pipeline (instancing)",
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
              targets: [
                { format: gbuffer.targets[0].format },
                { format: gbuffer.targets[1].format },
              ],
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

        super(device, pipeline);

        // Uniforms
        const uniformBufferSize = 4 * 4 * 4; // 4x4 matrix
        this.uniformBuffer = device.createBuffer({
          size: uniformBufferSize,
          usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
        });
        
        this.uniformBindGroup = device.createBindGroup({
          layout: pipeline.getBindGroupLayout(0),
          entries: [{ binding: 0, resource: this.uniformBuffer }],
        });

        // Scene
        this.scene = scene;
        const sceneObject = this.scene.getGeometry();

				this.objects = sceneObject.map(
					(obj: Object) => { 
						return [createVertexBuffer(device, obj.geometry), obj.vertexCount];
        });

    }

    render(
      commandEncoder: GPUCommandEncoder,
      gbuffer: GBuffer,
      depthWrite: GPUTexture,
    ) {

      const renderPassDescriptor: GPURenderPassDescriptor = {
        label: "Scene Raster Pass",
        
        colorAttachments: gbuffer.getColorAttachments(),

        depthStencilAttachment: {
          view: depthWrite.createView(),
          depthClearValue: 1.0,
          depthLoadOp: "clear",
          depthStoreOp: "store",
        },
      };

      //// Scene Raster Pass
      const pass = this.begin(commandEncoder, renderPassDescriptor);
      pass.setBindGroup(0, this.uniformBindGroup);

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
      /// TODO Need Refactoring to just call Scene.GetVertexBuffer Here 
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

        pass.setVertexBuffer(0, this.scene.brickWall.vertexBuffer);
        pass.setVertexBuffer(1, this.scene.brickWall.instanceBuffer);
        pass.draw(this.scene.brickWall.vertexCount, this.scene.brickWall.displacement.length, 0, 0);
        
        // RenderPassEncoder.drawIndexed(); // Better just need to upadte model
      }

      pass.end();
    }
}
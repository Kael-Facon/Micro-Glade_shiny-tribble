import rayMarcherShader from "../../shaders/rayMarcher.wgsl";
import type GBuffer from "../buffers/G-Buffer";
// import RenderPass from "./RenderPass";

export class SceneRayMarcherPass {// extends RenderPass {
    pipeline: GPURenderPipeline;
    uniformBuffer: GPUBuffer;
    bindGroup: GPUBindGroup;

    constructor(
      device: GPUDevice,
      gbuffer: GBuffer,
      depthRead: GPUTexture,
    ) {
        // Shader
        const module = device.createShaderModule({
            label: 'Scene RayMarcher Shader Module',
            code: rayMarcherShader,
        });

        // Bind Group Layout
        const bindGroupLayout = device.createBindGroupLayout({
            entries: [
                { binding: 0, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: "depth", viewDimension: "2d" } },//, multisampled: false } },
                { binding: 1, visibility: GPUShaderStage.FRAGMENT, buffer: { type: 'uniform' } },
            ]
        });

        // Pipeline
        this.pipeline = device.createRenderPipeline({
            label: 'Ray-Marching',
            layout: device.createPipelineLayout({bindGroupLayouts: [bindGroupLayout]}),
            vertex: {
                module: module,
                entryPoint: "vs",
                },

            fragment: {
                module: module,
                entryPoint: "fs_main",
                targets: [
                    { format: gbuffer.targets[0].format },
                    { format: gbuffer.targets[1].format },
                ],
            },
            
            depthStencil: {
                // depthWriteEnabled: false,
                depthWriteEnabled: true,
                depthCompare: "less",
                format: "depth24plus",
            },
        });

        // Uniforms
        const matrixSize = 4 * 4 * 4 ;//(16 floats)
        const uniformBufferSize = matrixSize * 3 + 4 * 4; // 4x4 matrix
        this.uniformBuffer = device.createBuffer({
            label:"Raymarcher uniform buffer",
            size: uniformBufferSize,
            usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
        });

        this.bindGroup = device.createBindGroup({
            layout: bindGroupLayout,
            entries: [
                { binding: 0, resource: depthRead },
                { binding: 1, resource: { buffer: this.uniformBuffer } },
            ],
        });
    }

    render(
      commandEncoder: GPUCommandEncoder,
      gbuffer: GBuffer,
      depthWrite: GPUTexture,
    ) {

        const renderPassDescriptor: GPURenderPassDescriptor = {
            label: "Scene RayMarcher Pass",
            
            colorAttachments: gbuffer.getColorAttachments("load"),

            depthStencilAttachment: {
                view: depthWrite.createView(),
                // depthReadOnly: true,
                depthClearValue: 1.0,
                depthLoadOp: "clear",
                depthStoreOp: "store",
            },
        };

        //// Post Process Pass
        // const pass = this.begin(commandEncoder, renderPassDescriptor);
        const pass = commandEncoder.beginRenderPass(renderPassDescriptor);
        pass.setPipeline(this.pipeline);
        pass.setBindGroup(0, this.bindGroup);
        pass.draw(3);

        pass.end();
    }
}
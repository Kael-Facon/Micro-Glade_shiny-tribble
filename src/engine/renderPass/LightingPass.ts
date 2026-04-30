import lightingShader from "../../shaders/deffered_lighting.wgsl";
// import type DepthBuffer from "../buffers/DepthBuffer";

import type GBuffer from "../buffers/G-Buffer";
import type RenderTarget from "../buffers/RenderTarget";
import RenderPass from "./RenderPass";

class SceneLightingPass extends RenderPass {
    // device: GPUDevice;
    // pipeline: GPURenderPipeline;
    bindGroup: GPUBindGroup;

    constructor(
        device: GPUDevice,
        gbuffer: GBuffer,
        depthRead: GPUTexture,
        renderTarget: RenderTarget,
    ) {
        // Shader
        const module = device.createShaderModule({
            label: 'Scene Deffered Lighting Shader Module',
            code: lightingShader,
        });

        // Bind Group Layout
        const bindGroupLayout = device.createBindGroupLayout({
            entries: [
                { binding: 0, visibility: GPUShaderStage.FRAGMENT, texture: {} }, //{ sampleType: "float", viewDimension: "2d", multisampled: false } },
                { binding: 1, visibility: GPUShaderStage.FRAGMENT, texture: {} }, //{ sampleType: "float", viewDimension: "2d", multisampled: false } },
                { binding: 2, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: "depth", viewDimension: "2d"}},//, multisampled: false } },
            ]
        });

        // Pipeline
        const pipeline = device.createRenderPipeline({
            label: 'Lighting Pipeline',
            layout: device.createPipelineLayout({bindGroupLayouts: [bindGroupLayout]}),

            vertex: {
                module: module,
                entryPoint: "vs",
                },

            fragment: {
                module: module,
                entryPoint: "fs_main",
                targets: [
                    { format: renderTarget.format },
                ],
            },
        });

        super(device, pipeline);
        // this.device = device;
        // this.pipeline = pipeline;

        this.bindGroup = device.createBindGroup({
            layout: bindGroupLayout,
            entries: [
                { binding: 0, resource: gbuffer.targets[0].texture },
                { binding: 1, resource: gbuffer.targets[1].texture },
                { binding: 2, resource: depthRead },
            ],
        });
    }

    render(
        commandEncoder: GPUCommandEncoder,
        renderTarget: GPUTexture,
    ) {
        const passDescriptor: GPURenderPassDescriptor = {
            label: "Scene Lighting Pass",
            
            colorAttachments: [
                {
                    view: renderTarget.createView(),
                    loadOp: "clear",
                    storeOp: "store",
                    clearValue: { r: 0, g: 0, b: 0, a: 1 },
                },
            ],
        };

        // const pass = this.begin(commandEncoder, passDescriptor);
        const pass = commandEncoder.beginRenderPass(passDescriptor);
        pass.setPipeline(this.pipeline);
        pass.setBindGroup(0, this.bindGroup);
        pass.draw(3);

        pass.end();
    }
}

export default SceneLightingPass;
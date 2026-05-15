import lightingShader from "../../shaders/deffered_lighting.wgsl";
import type { LightingState } from "../../state/lightingState";
// import type DepthBuffer from "../buffers/DepthBuffer";

import type GBuffer from "../buffers/G-Buffer";
import type RenderTarget from "../buffers/RenderTarget";
import RenderPass from "./RenderPass";

class SceneLightingPass extends RenderPass {
    bindGroup: GPUBindGroup;
    uniformBuffer: GPUBuffer;

    constructor(
        device: GPUDevice,
        gbuffer: GBuffer,
        depthRead: GPUTexture,
        renderTarget: RenderTarget,
        state: LightingState,
    ) {
        // Shader
        const module = device.createShaderModule({
            label: 'Scene Deffered Lighting Shader Module',
            code: lightingShader,
        });

        // Bind Group Layout
        const bindGroupLayout = device.createBindGroupLayout({
            entries: [
                { binding: 0, visibility: GPUShaderStage.FRAGMENT, texture: {} },
                { binding: 1, visibility: GPUShaderStage.FRAGMENT, texture: {} },
                { binding: 2, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: "depth", viewDimension: "2d"}, },
                { binding: 3, visibility: GPUShaderStage.FRAGMENT, buffer: { type: "uniform" }},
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

        // Uniforms
        // const uniformBufferSize = 4 * 4; // 4 float
        this.uniformBuffer = device.createBuffer({
            label: "Post-Process uniform values",
            size: state.uniformBuffer.byteLength,
            usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
        });

        this.bindGroup = device.createBindGroup({
            layout: bindGroupLayout,
            entries: [
                { binding: 0, resource: gbuffer.targets[0].texture },
                { binding: 1, resource: gbuffer.targets[1].texture },
                { binding: 2, resource: depthRead },
                { binding: 3, resource: this.uniformBuffer },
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

        const pass = this.begin(commandEncoder, passDescriptor);
        pass.setBindGroup(0, this.bindGroup);
        pass.draw(3);

        pass.end();
    }
}

export default SceneLightingPass;
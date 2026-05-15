import ppShader from "../../shaders/pp.wgsl";
import { PostProcessState } from "../../state/postProcessState";
import RenderPass from "./RenderPass";

export class PostProcessPass extends RenderPass {
    uniformBuffer: GPUBuffer;
    uniformBindGroup: GPUBindGroup;

    constructor(
        device: GPUDevice,
        state: PostProcessState,
        textureRead: GPUTexture,
        contextFormat: GPUTextureFormat,
    ) {
        // Shader
        const module = device.createShaderModule({
            label: 'PP cube shader',
            code: ppShader,
        });

        const bindGroupLayout = device.createBindGroupLayout({
            entries: [
                { binding: 0, visibility: GPUShaderStage.FRAGMENT, texture: {} },
                { binding: 1, visibility: GPUShaderStage.FRAGMENT, sampler: {} },
                { binding: 2, visibility: GPUShaderStage.FRAGMENT, buffer: { type: 'uniform' } },
            ]
        });

        // Pipeline
        const pipeline = device.createRenderPipeline({
            label: 'Post-Process',
            layout: device.createPipelineLayout({bindGroupLayouts: [bindGroupLayout]}),
            vertex: {
                module: module,
                entryPoint: "vs",
                },
            fragment: {
                module: module,
                entryPoint: "fs2d",
                targets: [{ format: contextFormat }],
            },
        });

        super(device, pipeline);

        // Uniforms
        this.uniformBuffer = device.createBuffer({
            label: "Post-Process uniform values",
            size: state.uniformBuffer.byteLength,
            usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
        });

        // Sampler
        const PPSampler = device.createSampler({
            minFilter: 'linear',
            magFilter: 'linear',
        });

        this.uniformBindGroup = device.createBindGroup({
            layout: bindGroupLayout,
            entries: [
                { binding: 0, resource: textureRead },
                { binding: 1, resource: PPSampler },
                { binding: 2, resource: { buffer: this.uniformBuffer } },
            ],
        });
    }

    addPass(
        commandEncoder: GPUCommandEncoder,
        target: GPUTexture
    ) {
        // Create Post-Process Pass Descriptor
        const passDescriptor: GPURenderPassDescriptor = {
        label: 'Post-process render pass',
        colorAttachments: [
            {
                view: target.createView(), 
                loadOp: 'clear',
                storeOp: 'store'
            },
        ],
        };

        //// Post Process Pass
        const pass = this.begin(commandEncoder, passDescriptor);
        pass.setBindGroup(0, this.uniformBindGroup);
        pass.draw(3);

        pass.end();
    }
}
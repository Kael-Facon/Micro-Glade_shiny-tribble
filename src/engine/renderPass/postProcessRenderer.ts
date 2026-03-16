import ppShader from "../../shaders/pp.wgsl";
import { PostProcessState } from "../../state/postProcessState";

export class PostProcessRenderer {
    pipeline: GPURenderPipeline;
    uniformBuffer: GPUBuffer;
    uniformBindGroup: GPUBindGroup;
    // textureBindGroup: GPUBindGroup;
    renderTarget: GPUTexture;

    constructor(device: GPUDevice,
                context: GPUCanvasContext,
                format: GPUTextureFormat,
                state: PostProcessState,
            )
    {
        // Shader
        const module = device.createShaderModule({
            label: 'PP cube shader',
            code: ppShader,
        });

        // Target
        this.renderTarget = device.createTexture({
            size: [context.canvas.width, context.canvas.height],
            format: 'rgba8unorm',
            usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
        });
        
        // Sampler
        const PPSampler = device.createSampler({
            minFilter: 'linear',
            magFilter: 'linear',
        });
        
        // Uniforms
        this.uniformBuffer = device.createBuffer({
            label: "Post-Process uniform values",
            size: state.uniformBuffer.byteLength,
            usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
        });

        const bindGroupLayout = device.createBindGroupLayout({
            entries: [
                { binding: 0, visibility: GPUShaderStage.FRAGMENT, texture: {} },
                { binding: 1, visibility: GPUShaderStage.FRAGMENT, sampler: {} },
                { binding: 2, visibility: GPUShaderStage.FRAGMENT, buffer: { type: 'uniform' } },
            ]
        });

        this.uniformBindGroup = device.createBindGroup({
            layout: bindGroupLayout,
            entries: [
                { binding: 0, resource: this.renderTarget },
                { binding: 1, resource: PPSampler },
                { binding: 2, resource: { buffer: this.uniformBuffer } },
            ],
        });

                // Pipeline
        this.pipeline = device.createRenderPipeline({
            label: 'Post-Process',
            layout: device.createPipelineLayout({bindGroupLayouts: [bindGroupLayout]}),
            vertex: {
                module: module,
                entryPoint: "vs",
                },
            fragment: {
                module: module,
                entryPoint: "fs2d",
                targets: [{ format: format }],
            },
        });
    }

    addPass(commandEncoder: GPUCommandEncoder, target: GPUTexture) {
        // Create Post-Process Pass Descriptor
        const PPpassDescriptor: GPURenderPassDescriptor = {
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
        const PPpassEncoder = commandEncoder.beginRenderPass(PPpassDescriptor);
        PPpassEncoder.setPipeline(this.pipeline);
        PPpassEncoder.setBindGroup(0, this.uniformBindGroup);
        PPpassEncoder.draw(3);

        PPpassEncoder.end();
    }
}
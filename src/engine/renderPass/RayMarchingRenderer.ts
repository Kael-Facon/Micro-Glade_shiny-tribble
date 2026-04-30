import rayMarcherShader from "../../shaders/rayMarcher.wgsl";

export class RayMarchingRenderer {
    pipeline: GPURenderPipeline;
    uniformBuffer: GPUBuffer;
    uniformBindGroup: GPUBindGroup;
    // textureBindGroup: GPUBindGroup;
    // renderTarget: GPUTexture;
    depthTexture: GPUTexture;

    constructor(device: GPUDevice,
                context: GPUCanvasContext,
                depthTexture: GPUTexture,
                // format: GPUTextureFormat,
                // state: PostProcessState,
            )
    {
        // Shader
        const module = device.createShaderModule({
            label: 'RayMarcher',
            code: rayMarcherShader,
        });

        // Target
        /*
        this.renderTarget = device.createTexture({
            size: [context.canvas.width, context.canvas.height],
            format: 'rgba8unorm',
            usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
        });
        */

        this.depthTexture = depthTexture;

        // Uniforms
        const uniformBufferSize = 4 * 4 * 4 * 3 + 4 * 4; // 4x4 matrix
        this.uniformBuffer = device.createBuffer({
            size: uniformBufferSize,
            usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
        });

        // Bind groups Layout
        const bindGroupLayout = device.createBindGroupLayout({
            entries: [
                { binding: 0, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: "depth", viewDimension: "2d", multisampled: false } },
                { binding: 1, visibility: GPUShaderStage.FRAGMENT, buffer: { type: 'uniform' } },
            ]
        });

        this.uniformBindGroup = device.createBindGroup({
            layout: bindGroupLayout,
            entries: [
                { binding: 0, resource: this.depthTexture },
                { binding: 1, resource: { buffer: this.uniformBuffer } },
            ],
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
                targets: [{ format: "rgba8unorm" }],
            },
            
            depthStencil: {
                depthWriteEnabled: false,
                depthCompare: "less",
                format: "depth24plus",
            },
        });
    }

    addPass(commandEncoder: GPUCommandEncoder, target: GPUTexture) {
        // Create Post-Process Pass Descriptor
        const RMpassDescriptor: GPURenderPassDescriptor = {
        label: 'Ray-Marching render pass',
        colorAttachments: [
            {
            view: target.createView(),
            clearValue: [0.5, 0.5, 0.5, 1.0],
            loadOp: 'clear', // Load Scene Render result
            storeOp: 'store'
            },
        ],
        
        depthStencilAttachment: {
            view: this.depthTexture.createView(),

            depthClearValue: 1.0,
            depthReadOnly: true,
            },
        };

        //// Post Process Pass
        const RMpassEncoder = commandEncoder.beginRenderPass(RMpassDescriptor);
        RMpassEncoder.setPipeline(this.pipeline);
        RMpassEncoder.setBindGroup(0, this.uniformBindGroup);
        RMpassEncoder.draw(3);

        RMpassEncoder.end();
    }
}
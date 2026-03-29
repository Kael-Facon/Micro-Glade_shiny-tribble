import rayMarcherShader from "../../shaders/rayMarcher.wgsl";
// import { PostProcessState } from "../../state/postProcessState";

export class RayMarchingRenderer {
    pipeline: GPURenderPipeline;
    uniformBuffer: GPUBuffer;
    uniformBindGroup: GPUBindGroup;
    // textureBindGroup: GPUBindGroup;
    renderTarget: GPUTexture;

    constructor(device: GPUDevice,
                context: GPUCanvasContext,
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
        this.renderTarget = device.createTexture({
            size: [context.canvas.width, context.canvas.height],
            format: 'rgba8unorm',
            usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
        });

        // Pipeline
        this.pipeline = device.createRenderPipeline({
            label: 'Ray-Marching',
            layout: "auto",//device.createPipelineLayout({bindGroupLayouts: [bindGroupLayout]}),
            vertex: {
                module: module,
                entryPoint: "vs",
                },
            fragment: {
                module: module,
                entryPoint: "fs_main",
                targets: [{ format: "rgba8unorm" }],
            },
        });

        // Uniforms
        const uniformBufferSize = 4 * 4 * 4 * 2 + 4 * 4; // 4x4 matrix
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
        // Create Post-Process Pass Descriptor
        const RMpassDescriptor: GPURenderPassDescriptor = {
        label: 'Ray-Marching render pass',
        colorAttachments: [
            {
            view: target.createView(), 
            loadOp: 'clear',
            storeOp: 'store'
            },
        ],
        };

        //// Post Process Pass
        const RMpassEncoder = commandEncoder.beginRenderPass(RMpassDescriptor);
        RMpassEncoder.setPipeline(this.pipeline);
        RMpassEncoder.setBindGroup(0, this.uniformBindGroup);
        RMpassEncoder.draw(3);

        RMpassEncoder.end();
    }
}
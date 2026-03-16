type PostProcessGlassMethod = number;

export class PostProcessState {
    // time: number; // Temporary should be defined on a more global scope
    opacity: number;
    gridSize: number;
    refractionDepth: number;
    glassCurviness: number;
    glassSharpness: number;
    showNormalMap: number;
    computeMethod: PostProcessGlassMethod;

    uniformBuffer: Float32Array<ArrayBufferLike>;

    constructor() {
        this.opacity = 1.;
        this.gridSize = 50.;
        this.refractionDepth = 0.; // .05;
        this.glassCurviness = 8.;
        this.glassSharpness = .25;
        this.showNormalMap = 0;
        this.computeMethod = 0;

        const values = [
            this.opacity,
            this.gridSize,
            this.refractionDepth,
            this.glassCurviness,
            this.glassSharpness,
            this.showNormalMap,
            this.computeMethod,
        ];
        const valueNumber = values.length;

        this.uniformBuffer = new Float32Array(valueNumber);
        this.uniformBuffer.set([
            this.opacity,
            this.gridSize,
            this.refractionDepth,
            this.glassCurviness,
            this.glassSharpness,
            this.showNormalMap,
            this.computeMethod,
        ], 0);
    }

    setOpacity(value: number) {
        this.opacity = value;
        this.uniformBuffer.set([this.opacity], 0);    
    }

    setGridSize(value: number) {
        this.gridSize = value;
        this.uniformBuffer.set([this.gridSize], 1);
    }

    setRefractionDepth(value: number) {
        this.refractionDepth = value;
        this.uniformBuffer.set([this.refractionDepth], 2);
    }

    setGlassCurviness(value: number) {
        this.glassCurviness = value;
        this.uniformBuffer.set([this.glassCurviness], 3);
    }

    setGlassSharpness(value: number) {
        this.glassSharpness = value;
        this.uniformBuffer.set([this.glassSharpness], 4);
    }

    setNormalMap(value: boolean) {
        this.showNormalMap = value ? 1 : 0;
        this.uniformBuffer.set([this.showNormalMap], 5);
    }

    setGlassComputeMethod(value: boolean) {
        this.computeMethod = value ? 1 : 0;;
        this.uniformBuffer.set([this.computeMethod], 6);
    }
}
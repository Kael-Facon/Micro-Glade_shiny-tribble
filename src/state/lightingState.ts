export class LightingState {
    // time: number; // Temporary should be defined on a more global scope
    display: number;

    uniformBuffer: Float32Array<ArrayBufferLike>;

    constructor() {
        this.display = 2.;

        const values = [
            this.display,
        ];
        const valueNumber = values.length;

        this.uniformBuffer = new Float32Array(valueNumber);
        this.uniformBuffer.set([
            this.display,
        ], 0);
    }

    setDisplay(value: number) {
        this.display = value;
        console.log(`Set display value to : ${this.display}`);
        this.uniformBuffer.set([this.display], 0); 
    }
}
const floatSize = 4;
export const vertexSize = 8 * floatSize; // 8floats (3: position, 3: normals, 2: padding)
export const vertexPositionOffset = 0 * floatSize;
export const vertexNormalOffset = 3 * floatSize;

export const instanceMatrixSize = 16 * floatSize; // 16 floats (mat4x4)
export const instanceMatrixOffset0 = (0 * 4) * floatSize;
export const instanceMatrixOffset1 = (1 * 4) * floatSize;
export const instanceMatrixOffset2 = (2 * 4) * floatSize;
export const instanceMatrixOffset3 = (3 * 4) * floatSize;

export class Object {
    geometry: Float32Array<ArrayBuffer>;
    // modelMatrix: Float32Array<ArrayBufferLike>;
    // vertexSize: number;
    vertexCount: number;

    constructor(
        geometry: Float32Array | number[], 
        // position: Float32Array<ArrayBufferLike>, 
        vertexCount: number) {
            this.geometry = new Float32Array(geometry);
            // this.modelMatrix = position;
            this.vertexCount = vertexCount;
            // this.vertexSize = geometry.length / vertexCount * floatSize;
        }

    addRandomOffset() {
        const vertexComponentCount = vertexSize / floatSize;
        const positionMaxIdx = 2;

        const offsetX = Math.sin(Date.now()) * 4.;
        const offsetZ = Math.cos(Date.now()) * 4.;

        this.geometry = this.geometry.map((value: number, index: number) => {
            // If not position return value
            if (index % vertexComponentCount > positionMaxIdx)
                return value;

            if (index % vertexComponentCount == 1)
                return value;

            // Add random components to position
            if (index)
                return value + offsetX;
            return value + offsetZ;
        });
    }
}
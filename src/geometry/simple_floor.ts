export const floorVertexCount = 6; // 6 for the face

// Vertex: float3 position, float padding
// Bottom/Up, Left/Right
const floorSize = 20.;
const floorHeight = 0.;
const floorVertexBL = [-floorSize,  floorHeight, -floorSize];
const floorVertexBR = [ floorSize,  floorHeight, -floorSize];
const floorVertexUL = [-floorSize,  floorHeight,  floorSize];
const floorVertexUR = [ floorSize,  floorHeight,  floorSize];

const floorNormal = [0, 1, 0];

const padding = [1, 1];

export const floorVertexArray = new Float32Array([
  // Vertex Pos + Padding, Normal + padding
  ...floorVertexBL, ...floorNormal, ...padding,
  ...floorVertexUL, ...floorNormal, ...padding,
  ...floorVertexBR, ...floorNormal, ...padding,

  ...floorVertexBR, ...floorNormal, ...padding,
  ...floorVertexUL, ...floorNormal, ...padding,
  ...floorVertexUR, ...floorNormal, ...padding,
]);
export const cubeVertexCount = 36; // 6 for each faces (2 triangle per face)

// Vertex: float3 position, float padding
// Back/Front, Down/Up, Left/Right
const cubeVertexBDL = [-1, -1, -1];
const cubeVertexBDR = [1, -1, -1];
const cubeVertexBUL = [-1, 1, -1];
const cubeVertexBUR = [1, 1, -1];
const cubeVertexFDL = [-1, -1, 1];
const cubeVertexFDR = [1, -1, 1];
const cubeVertexFUL = [-1, 1, 1];
const cubeVertexFUR = [1, 1, 1];

// const normalB = [ 0,  0,  1];
// const normalF = [ 0,  0, -1];
const normalD = [0, -1, 0];
// const normalU = [ 0,  1,  0];
// const normalL = [-1,  0,  0];
// const normalR = [ 1,  0,  0];

const padding = [1, 1];

export const cubeIndexArray = new Float32Array([
  // Vertex Pos, Normal, Padding
  0, 1, 5, 4, 0, 5, 2, 0, 4, 6, 2, 4, 3, 2, 6, 7, 3, 6,

  1, 3, 7, 5, 1, 7, 2, 3, 1, 1, 0, 2, 4, 5, 7, 6, 4, 7,
]);

export const cubeVertexArray = new Float32Array([
  // Vertex Pos, Normal, Padding
  ...cubeVertexFDR,
  ...normalD,
  ...padding,
  ...cubeVertexFDL,
  ...normalD,
  ...padding,
  ...cubeVertexFUR,
  ...normalD,
  ...padding,
  ...cubeVertexFUL,
  ...normalD,
  ...padding,
  ...cubeVertexBDR,
  ...normalD,
  ...padding,
  ...cubeVertexBDL,
  ...normalD,
  ...padding,
  ...cubeVertexBUR,
  ...normalD,
  ...padding,
  ...cubeVertexBUL,
  ...normalD,
  ...padding,
]);

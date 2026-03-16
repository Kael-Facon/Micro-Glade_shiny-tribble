export const cubeVertexCount = 36; // 6 for each faces (2 triangle per face)

// Vertex: float3 position, float padding
// Back/Front, Down/Up, Left/Right
const cubeVertexBDL = [-0.5, -0.5, -0.5];
const cubeVertexBDR = [ 0.5, -0.5, -0.5];
const cubeVertexBUL = [-0.5,  0.5, -0.5];
const cubeVertexBUR = [ 0.5,  0.5, -0.5];
const cubeVertexFDL = [-0.5, -0.5,  0.5];
const cubeVertexFDR = [ 0.5, -0.5,  0.5];
const cubeVertexFUL = [-0.5,  0.5,  0.5];
const cubeVertexFUR = [ 0.5,  0.5,  0.5];

const normalB = [ 0,  0,  1];
const normalF = [ 0,  0, -1];
const normalD = [ 0, -1,  0];
const normalU = [ 0,  1,  0];
const normalL = [-1,  0,  0];
const normalR = [ 1,  0,  0];

const padding = [1, 1];

export const cubeVertexArray = new Float32Array([
  // Vertex Pos, Normal, Padding
  ...cubeVertexFDR, ...normalD, ...padding,
  ...cubeVertexFDL, ...normalD, ...padding,
  ...cubeVertexBDL, ...normalD, ...padding,
  ...cubeVertexBDR, ...normalD, ...padding,
  ...cubeVertexFDR, ...normalD, ...padding,
  ...cubeVertexBDL, ...normalD, ...padding,

  ...cubeVertexFUR, ...normalR, ...padding,
  ...cubeVertexFDR, ...normalR, ...padding,
  ...cubeVertexBDR, ...normalR, ...padding,
  ...cubeVertexBUR, ...normalR, ...padding,
  ...cubeVertexFUR, ...normalR, ...padding,
  ...cubeVertexBDR, ...normalR, ...padding,

  ...cubeVertexFUL, ...normalU, ...padding,
  ...cubeVertexFUR, ...normalU, ...padding,
  ...cubeVertexBUR, ...normalU, ...padding,
  ...cubeVertexBUL, ...normalU, ...padding,
  ...cubeVertexFUL, ...normalU, ...padding,
  ...cubeVertexBUR, ...normalU, ...padding,

  ...cubeVertexFDL, ...normalL, ...padding,
  ...cubeVertexFUL, ...normalL, ...padding,
  ...cubeVertexBUL, ...normalL, ...padding,
  ...cubeVertexBDL, ...normalL, ...padding,
  ...cubeVertexFDL, ...normalL, ...padding,
  ...cubeVertexBUL, ...normalL, ...padding,

  ...cubeVertexFUR, ...normalF, ...padding,
  ...cubeVertexFUL, ...normalF, ...padding,
  ...cubeVertexFDL, ...normalF, ...padding,
  ...cubeVertexFDL, ...normalF, ...padding,
  ...cubeVertexFDR, ...normalF, ...padding,
  ...cubeVertexFUR, ...normalF, ...padding,

  ...cubeVertexBDR, ...normalB, ...padding,
  ...cubeVertexBDL, ...normalB, ...padding,
  ...cubeVertexBUL, ...normalB, ...padding,
  ...cubeVertexBUR, ...normalB, ...padding,
  ...cubeVertexBDR, ...normalB, ...padding,
  ...cubeVertexBUL, ...normalB, ...padding,
]);
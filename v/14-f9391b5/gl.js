// Small WebGL2 helpers shared by the drawing modules.
export function program(gl, vs, fs) {
  const p = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src); gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
    gl.attachShader(p, sh);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const at = {};
  return { p, u: name => (at[name] ??= gl.getUniformLocation(p, name)) };
}
export function buffer(gl, data, use = gl.STATIC_DRAW, kind = gl.ARRAY_BUFFER) {
  const b = gl.createBuffer(); gl.bindBuffer(kind, b); gl.bufferData(kind, data, use); return b;
}
export function vao(gl, make) { const v = gl.createVertexArray(); gl.bindVertexArray(v); make(); gl.bindVertexArray(null); return v; }
export function attr(gl, loc, n, stride, offset, each = 0, type = gl.FLOAT, norm = false) {
  gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, n, type, norm, stride, offset); gl.vertexAttribDivisor(loc, each);
}

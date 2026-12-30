// The same projected coordinates drive hit testing and both renderers. On a GPU,
// submit just one point cloud. Glow, diffraction rays and falloff live in the shader.
const vertex = `#version 300 es
layout(location=0) in vec3 particle;
layout(location=1) in vec3 light;
uniform vec2 viewport;
uniform float scale;
out vec3 color;
out vec4 shape;
void main() {
 float kind = particle.z;
 float size = kind > 2.5 ? 22. : kind > 1.5 ? 12. : kind > .5 ? 5. : 3.;
 float sigma = kind > 2.5 ? 1.25 : kind > 1.5 ? 1.04 : kind > .5 ? .72 : .45;
 if (kind < 0.) {sigma = .41 / scale;size=2.5/scale;}
 gl_Position=vec4((particle.xy / viewport - .5) * vec2(2., -2.), 0., 1.);
 gl_PointSize = ceil(size * scale) + 1.;
 color = light / 255.;
 shape = vec4(gl_PointSize / scale,1. / (sigma * sigma),float(kind > 1.5),float(kind > 2.5));
}`
const fragment = `#version 300 es
precision highp float;
in vec3 color;
in vec4 shape;
out vec4 pixel;
void main() {
 vec2 q=(gl_PointCoord-.5)*shape.x;
 float d=dot(q,q)*shape.y;
 float halo=shape.z*.21*exp(-d/14.);
 float side=min(abs(q.x),abs(q.y));
 float flare=shape.w*.37*exp(-d/25.-side*side*2.7);
 vec3 emission=color*(exp(-d*.5)+halo+flare);
 pixel=vec4(emission, max(emission.r,max(emission.g,emission.b)));
}`

const options: WebGLContextAttributes = {
  alpha: true,
  antialias: false,
  depth: false,
  stencil: false,
  failIfMajorPerformanceCaveat: true,
}
let available: boolean | undefined
export function hardwareAvailable() {
  if (available !== undefined) return available
  // Software GL can cost more than the sparse CPU rasterizer. Keep only the decision.
  try {
    const gl = document.createElement('canvas').getContext('webgl2', options)
    if (!gl) return (available = false)
    const info = gl.getExtension('WEBGL_debug_renderer_info')
    available =
      !info ||
      !/swiftshader|llvmpipe|software rasterizer|basic render/i.test(
        String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)),
      )
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    return available
  } catch {
    return (available = false)
  }
}

export class Starlight {
  readonly gl: WebGL2RenderingContext
  private readonly program: WebGLProgram
  private readonly buffer: WebGLBuffer
  private readonly vertices: Float32Array
  private cursor = 0
  width = 0
  height = 0
  constructor(
    private readonly canvas: HTMLCanvasElement,
    count: number,
  ) {
    const gl = canvas.getContext('webgl2', options)
    if (!gl) throw Error('webgl2')
    this.gl = gl
    const program = gl.createProgram()!
    this.program = program
    for (const [type, source] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ] as const) {
      const shader = gl.createShader(type)!
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      gl.attachShader(program, shader)
      gl.deleteShader(shader)
    }
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program)
      throw Error('shader')
    }
    gl.useProgram(program)
    this.vertices = new Float32Array(count * 6)
    this.buffer = gl.createBuffer()!
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer)
    gl.bufferData(gl.ARRAY_BUFFER, this.vertices.byteLength, gl.DYNAMIC_DRAW)
    for (const i of [0, 1]) {
      gl.enableVertexAttribArray(i)
      gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 24, 12 * i)
    }
    gl.blendFunc(gl.ONE, gl.ONE)
  }
  resize(width: number, height: number, scale: number) {
    const gl = this.gl
    this.width = this.canvas.width = width
    this.height = this.canvas.height = height
    gl.viewport(0, 0, width, height)
    gl.uniform2f(gl.getUniformLocation(this.program, 'viewport'), width, height)
    gl.uniform1f(gl.getUniformLocation(this.program, 'scale'), scale)
  }
  clear() {
    this.cursor = 0
  }
  grain(x: number, y: number, r: number, g: number, b: number) {
    this.star(x, y, r, g, b, -1)
  }
  star(x: number, y: number, r: number, g: number, b: number, level: number) {
    const a = this.vertices,
      i = this.cursor
    a[i] = x
    a[i + 1] = y
    a[i + 2] = level
    a[i + 3] = r
    a[i + 4] = g
    a[i + 5] = b
    this.cursor += 6
  }
  flush() {
    const gl = this.gl
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.vertices, 0, this.cursor)
    gl.enable(gl.BLEND)
    gl.drawArrays(gl.POINTS, 0, this.cursor / 6)
  }
  dispose() {
    this.gl.deleteBuffer(this.buffer)
    this.gl.deleteProgram(this.program)
  }
}

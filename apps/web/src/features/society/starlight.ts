// The same projected coordinates drive hit testing and both renderers. On a GPU,
// submit just one point cloud. Glow, diffraction rays and falloff live in the shader.
const vertex = `#version 300 es
layout(location=0) in vec3 particle;
layout(location=1) in vec3 light;
uniform vec2 viewport;
uniform float scale;
uniform bool background;
out vec3 color;
out vec2 uv;
out vec4 shape;
void main() {
 if(background) {
   uv = vec2(float((gl_VertexID << 1) & 2),float(gl_VertexID & 2));
   gl_Position=vec4(uv * 2.0 - 1.0, 0., 1.);
   return;
 }
 float kind = particle.z;
 float size = kind > 2.5 ? 22. : kind > 1.5 ? 12. : kind > .5 ? 5. : 3.;
 float sigma = kind > 2.5 ? 1.25 : kind > 1.5 ? 1.04 : kind > .5 ? .72 : .45;
 gl_Position=vec4((particle.xy / viewport - .5) * vec2(2., -2.), 0., 1.);
 gl_PointSize = ceil(size * scale) + 1.;
 color = light / 255.;
 shape = vec4(gl_PointSize / scale,1. / (sigma * sigma),float(kind > 1.5),float(kind > 2.5));
}`
const fragment = `#version 300 es
precision highp float;
uniform bool background;
in vec3 color;
in vec2 uv;
in vec4 shape;
out vec4 pixel;
void main() {
 if(background){
   vec2 p=uv-.5;
   float d=length(vec2(p.x, p.y - p.x * .26)*vec2(1.85,1.76));
   vec3 base=vec3(16.,15.,36.);
   vec3 inner=mix(vec3(66.,42.,114.), vec3(44.,35.,85.),clamp(d/.45,0.,1.));
   pixel=vec4(mix(inner,base,smoothstep(.45,1.,d))/255.,1.);
   return;
 }
 vec2 q=(gl_PointCoord-.5)*shape.x;
 float d=dot(q,q)*shape.y;
 float halo=shape.z*.21*exp(-d/14.);
 float side=min(abs(q.x),abs(q.y));
 float flare=shape.w*.37*exp(-d/25.-side*side*2.7);
 pixel=vec4(color*(exp(-d*.5)+halo+flare),1.);
}`

const options: WebGLContextAttributes = {
  alpha: false,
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
  private readonly pass: WebGLUniformLocation | null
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
    this.pass = gl.getUniformLocation(program, 'background')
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
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.vertices)
    gl.disable(gl.BLEND)
    gl.uniform1i(this.pass, 1)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    gl.enable(gl.BLEND)
    gl.uniform1i(this.pass, 0)
    gl.drawArrays(gl.POINTS, 0, this.cursor / 6)
  }
  dispose() {
    this.gl.deleteBuffer(this.buffer)
    this.gl.deleteProgram(this.program)
  }
}

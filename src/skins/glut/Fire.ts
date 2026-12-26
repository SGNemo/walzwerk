import { Mesh, MeshGeometry, Shader } from 'pixi.js';

const vertex = `#version 300 es
in vec2 aPosition; in vec2 aUV; out vec2 vUV;
uniform mat3 uProjectionMatrix; uniform mat3 uWorldTransformMatrix; uniform mat3 uTransformMatrix;
void main() { vUV = aUV; gl_Position = vec4((uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix * vec3(aPosition, 1.0)).xy, 0.0, 1.0); }`;
const fragment = `#version 300 es
precision highp float;
in vec2 vUV; out vec4 color;
uniform float uTime; uniform float uHeight; uniform float uAspect; uniform float uSolid; uniform float uScale;
float hash(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a * noise(p); p = p * 2.03 + 7.1; a *= 0.5; } return s; }
void main() {
  float y = 1.0 - vUV.y;
  vec2 p = vec2(vUV.x * uAspect, y) * uScale;
  p.x += (fbm(vec2(p.x * 0.7, p.y * 0.8 - uTime * 0.9)) - 0.5) * 0.9 * y * uScale * 0.5;
  float n = fbm(vec2(p.x * 1.5, p.y * 0.75 - uTime * 1.9));
  float big = fbm(vec2(p.x * 0.55 + 3.0, uTime * 0.35));
  float top = uHeight * (0.45 + big * 1.1);
  float heat = clamp((n * 1.55 + 0.12) - y / max(top, 0.001) , 0.0, 1.0);
  heat = smoothstep(0.0, 1.25 - 0.65 * uSolid, heat) * smoothstep(0.0, 0.04, uHeight);
  vec3 c = mix(vec3(0.75, 0.05, 0.0), vec3(1.0, 0.36, 0.02), smoothstep(0.1, 0.45, heat));
  c = mix(c, vec3(1.0, 0.78, 0.22), smoothstep(0.45, 0.8, heat));
  c = mix(c, vec3(1.0, 0.93, 0.6), smoothstep(0.88, 1.0, heat) * (0.35 + 0.4 * uSolid * n * 1.4));
  c = mix(c, c * vec3(1.0, 0.72, 0.5), uSolid * smoothstep(0.35, 0.75, big) );
  float a = smoothstep(0.0, 0.35, heat);
  c *= mix(0.55 + 0.45 * smoothstep(0.0, uHeight * 0.7, y), 1.0, uSolid);
  color = vec4(c * a, a * uSolid);
}`;

/** Burning wall that stands on the lower edge of its rectangle. */
export class Fire {
  readonly mesh: Mesh<MeshGeometry, Shader>;
  private readonly u: { uTime: number; uHeight: number; uAspect: number; uSolid: number; uScale: number };
  /** solid: 0 adds light only, 1 covers what is behind. */
  constructor(solid: number, scale: number) {
    const geometry = new MeshGeometry({ positions: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), uvs: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), indices: new Uint32Array([0, 1, 2, 0, 2, 3]) });
    const f = (value: number) => ({ value, type: 'f32' as const });
    const shader = Shader.from({ gl: { vertex, fragment }, resources: { fire: { uTime: f(Math.random() * 50), uHeight: f(0), uAspect: f(1), uSolid: f(solid), uScale: f(scale) } } });
    this.u = shader.resources.fire.uniforms;
    this.mesh = new Mesh({ geometry, shader });
  }
  place(x: number, y: number, w: number, h: number): void { this.mesh.position.set(x, y); this.mesh.scale.set(w, h); this.u.uAspect = w / h; }
  /** Share of the rectangle that burns. */
  get height(): number { return this.u.uHeight; }
  set height(h: number) { this.u.uHeight = h; this.mesh.visible = h > 0.01; }
  tick(dt: number): void { this.u.uTime += dt; }
}

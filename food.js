/* All food is modelled here in code. Units: a burger is about 1 wide from its middle. */
import * as T from 'three';
import { mergeGeometries } from './vendor/BufferGeometryUtils.js';
import { BRAND } from './brand.js';

const { sin, cos, abs, max, min, PI, pow, sign, floor, hypot } = Math, TAU = PI * 2;
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
export const reseed = n => { seed = n };
const hash = (x, y, z) => { let h = (x * 374761393 + y * 668265263 + z * 1274126177) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 2147483648 - 1 };
const sm = t => t * t * (3 - 2 * t), mix = (a, b, t) => a + (b - a) * t, clamp = (v, a = 0, b = 1) => max(a, min(b, v));
export const noise = (x, y, z) => {
  const X = floor(x), Y = floor(y), Z = floor(z), u = sm(x - X), v = sm(y - Y), w = sm(z - Z), h = (a, b, c) => hash(X + a, Y + b, Z + c);
  return mix(mix(mix(h(0, 0, 0), h(1, 0, 0), u), mix(h(0, 1, 0), h(1, 1, 0), u), v), mix(mix(h(0, 0, 1), h(1, 0, 1), u), mix(h(0, 1, 1), h(1, 1, 1), u), v), w);
};
const fbm = (x, y, z) => noise(x, y, z) * .6 + noise(x * 2.1 + 5, y * 2.1, z * 2.1) * .3 + noise(x * 4.3, y * 4.3 + 9, z * 4.3) * .15;

/* ---------- speed: the same light, worked out with far less effort per pixel ---------- */
{
  const S = T.ShaderChunk, need = (k, a, b) => { if (!S[k].includes(a)) return; S[k] = S[k].replace(a, b) };
  // shadows: look at five points, and only do all seventeen on a soft edge
  need('shadowmap_pars_fragment', 'shadow = (', `vec2 q1 = shadowCoord.xy + vec2(dx0, dy0), q2 = shadowCoord.xy + vec2(dx1, dy1); float s5 = texture2DCompare(shadowMap, q1, shadowCoord.z) + texture2DCompare(shadowMap, q2, shadowCoord.z) + texture2DCompare(shadowMap, vec2(q1.x, q2.y), shadowCoord.z) + texture2DCompare(shadowMap, vec2(q2.x, q1.y), shadowCoord.z) + texture2DCompare(shadowMap, shadowCoord.xy, shadowCoord.z);
			if (s5 < .5 || s5 > 4.5) shadow = s5 * .2; else shadow = (`);
}
// the room's reflections never change: they are drawn once into small square maps, one per surface roughness
const rooms = new Map(); let bake = null;
export const OCT = 'float room(sampler2D t,vec3 n){n/=abs(n.x)+abs(n.y)+abs(n.z);vec2 o=n.y>=0.?n.xz:(1.-abs(n.zx))*vec2(n.x>=0.?1.:-1.,n.z>=0.?1.:-1.);return texture2D(t,o*.5+.5).r;}\n';
export function ROOM(r) { r = +r.toFixed(3); if (!rooms.has(r)) { const u = { value: null }; rooms.set(r, u); bake && bake(r, u) } return rooms.get(r) }
export function bakeRooms(R, env) {
  const h = env.image.height, mip = Math.log2(h) - 2, u = { envMap: { value: env }, r: { value: 1 } }, cam = new T.Camera();
  const m = new T.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, toneMapped: false, defines: { ENVMAP_TYPE_CUBE_UV: '', CUBEUV_TEXEL_WIDTH: 1 / (3 * Math.max(2 ** mip, 112)), CUBEUV_TEXEL_HEIGHT: 1 / h, CUBEUV_MAX_MIP: mip + '.0' }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 v;uniform sampler2D envMap;uniform float r;\n#include <common>\n#include <cube_uv_reflection_fragment>\nvoid main(){vec2 o=v*2.-1.;vec3 n=vec3(o.x,1.-abs(o.x)-abs(o.y),o.y);if(n.y<0.)n.xz=(1.-abs(n.zx))*vec2(n.x>=0.?1.:-1.,n.z>=0.?1.:-1.);gl_FragColor=vec4(textureCubeUV(envMap,normalize(n),r).rgb,1.);}' });
  const s = new T.Scene(); s.add(new T.Mesh(new T.PlaneGeometry(2, 2), m)); s.children[0].frustumCulled = false;
  bake = (r, o) => { const n = r < .4 ? 256 : 128, t = new T.WebGLRenderTarget(n, n, { type: T.HalfFloatType, depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter }), was = R.getRenderTarget(); u.r.value = r; R.setRenderTarget(t); R.render(s, cam); R.setRenderTarget(was); o.value = t.texture };
  rooms.forEach((o, r) => bake(r, o));
}
/* ---------- materials: a little 3D noise in the shader gives crumb, sear and crust ---------- */
// the noise is worked out once into a small 3D picture (slope + height), so each pixel only reads it once
const NT = (() => {
  const N = 64, v = new Float32Array(N * N * N), O = [[8, .55, 0], [16, .3, 91], [32, .15, 177]], d = new Uint8Array(N * N * N * 4), w = N - 1;
  for (const [c, a, o] of O) { const L = new Float32Array(c * c * c), s = c / N, K = [...Array(N).keys()].map(i => { const q = i * s, k = floor(q); return [k, (k + 1) % c, sm(q - k)] }); for (let z = 0, i = 0; z < c; z++) for (let y = 0; y < c; y++) for (let x = 0; x < c; x++) L[i++] = hash(x + o, y, z) * .5 + .5;
    for (let z = 0, i = 0; z < N; z++) { const [z0, z1, tz] = K[z]; for (let y = 0; y < N; y++) { const [y0, y1, ty] = K[y], A = (z0 * c + y0) * c, B = (z0 * c + y1) * c, C = (z1 * c + y0) * c, D = (z1 * c + y1) * c; for (let x = 0; x < N; x++) { const [p, q, t] = K[x]; v[i++] += a * mix(mix(mix(L[A + p], L[A + q], t), mix(L[B + p], L[B + q], t), ty), mix(mix(L[C + p], L[C + q], t), mix(L[D + p], L[D + q], t), ty), tz) } } } }
  const g = (a, b) => max(0, min(255, ((v[a] - v[b]) * 4 / 6 + .5) * 255));
  for (let z = 0, i = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++, i++) { const Y = y * N, Z = z * N * N; d[i * 4] = g(Z + Y + ((x + 1) & w), Z + Y + ((x - 1) & w)); d[i * 4 + 1] = g(Z + ((y + 1) & w) * N + x, Z + ((y - 1) & w) * N + x); d[i * 4 + 2] = g(((z + 1) & w) * N * N + Y + x, ((z - 1) & w) * N * N + Y + x); d[i * 4 + 3] = v[i] * 255 }
  const t = new T.Data3DTexture(d, N, N, N); t.wrapS = t.wrapT = t.wrapR = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
})();
export const GRAIN = (() => { const N = 64, a = NT.image.data, d = new Uint8Array(N * N * 4), z = q => { const p = q * N - .5, k = floor(p); return [k * N * N, (k + 1) * N * N, p - k] }, A = z(.3), G = z(.7); for (let i = 0; i < N * N; i++) { d[i * 4] = mix(a[(A[0] + i) * 4 + 3], a[(A[1] + i) * 4 + 3], A[2]); d[i * 4 + 1] = mix(a[(G[0] + i) * 4 + 3], a[(G[1] + i) * 4 + 3], G[2]); d[i * 4 + 3] = 255 } const t = new T.DataTexture(d, N, N); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t })();
const GLSL = 'varying vec3 vOP;uniform vec4 uN;uniform highp sampler3D uNT;';
function mat(n, o, Phys) {
  const m = new (Phys ? T.MeshPhysicalMaterial : T.MeshStandardMaterial)({ vertexColors: true, ...o });
  const RD = ROOM(1), RR = ROOM(o.roughness), RC = Phys ? ROOM(o.clearcoatRoughness) : null;
  m.onBeforeCompile = s => {
    s.uniforms.uRD = RD; s.uniforms.uRR = RR; if (RC) s.uniforms.uRC = RC;
    s.uniforms.uNT = { value: NT }; s.uniforms.uN = { value: new T.Vector4(...n) };
    s.vertexShader = 'varying vec3 vOP;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvOP=position;');
    s.fragmentShader = GLSL + '\nuniform sampler2D uRD,uRR,uRC;\n' + OCT + s.fragmentShader
      .replace('#include <lights_fragment_maps>', `{ vec3 wn = inverseTransformDirection(geometryNormal, viewMatrix); iblIrradiance += PI * room(uRD, wn) * envMapIntensity; vec3 rv = reflect(-geometryViewDir, geometryNormal); rv = normalize(mix(rv, geometryNormal, material.roughness * material.roughness)); radiance += room(uRR, inverseTransformDirection(rv, viewMatrix)) * envMapIntensity;
#ifdef USE_CLEARCOAT
vec3 cv = reflect(-geometryViewDir, geometryClearcoatNormal); cv = normalize(mix(cv, geometryClearcoatNormal, material.clearcoatRoughness * material.clearcoatRoughness)); clearcoatRadiance += room(uRC, inverseTransformDirection(cv, viewMatrix)) * envMapIntensity;
#endif
}`)
      .replace('#include <color_fragment>', '#include <color_fragment>\nvec4 nt=texture(uNT,vOP*uN.x*.125);float nn=nt.a-.5;vec3 ng=(nt.rgb-.5)*6.*uN.x;diffuseColor.rgb*=max(.05,1.+uN.z*nn*2.);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.25,.16,.12),uN.w*smoothstep(.02,.2,nn));')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition);vec3 r1=cross(sy,normal),r2=cross(normal,sx);float dt=dot(sx,r1)*faceDirection;
vec3 gr=sign(dt)*(dot(ng,dFdx(vOP))*r1+dot(ng,dFdy(vOP))*r2);normal=normalize(abs(dt)*normal-uN.y*gr);}`);
  };
  return m;
}
// n: [grain size, bump, colour variation, char]
export const MAT = {
  bread: mat([5, .035, .16, 0], { roughness: .42 }),
  brioche: mat([4, .03, .14, 0], { roughness: .34, clearcoat: .35, clearcoatRoughness: .4 }, 1),
  crumb: mat([14, .05, .12, 0], { roughness: .85 }),
  meat: mat([9, .16, .5, .62], { roughness: .4 }),
  crisp: mat([8, .13, .36, .1], { roughness: .5 }),
  gloss: mat([3, .02, .12, 0], { roughness: .22, clearcoat: .7, clearcoatRoughness: .2 }, 1),
  cheese: mat([2, .02, .07, 0], { roughness: .33, clearcoat: .35, clearcoatRoughness: .35 }, 1),
  melt: mat([5.5, .06, .3, .05], { roughness: .38 }),
  leaf: mat([6, .06, .28, 0], { roughness: .45, side: T.DoubleSide }),
  fry: mat([7, .03, .1, 0], { roughness: .48 }),
  paper: mat([22, .008, .05, 0], { roughness: .8, side: T.DoubleSide }),
  salami: mat([10, .03, .3, .1], { roughness: .5 }),
  metal: new T.MeshStandardMaterial({ vertexColors: true, metalness: 1, roughness: .28, side: T.DoubleSide })
};

/* ---------- geometry helpers ---------- */
const C = h => new T.Color(h);
const QB = matchMedia('(pointer:coarse)').matches ? .82 : 1; let Q = QB, small = false; // small: for food that is only ever seen tiny
function surf(nu, nv, fn, { wrap = true, flip = false } = {}) {
  if (nu > 40) nu = Math.round(nu * Q); if (nv > 16) nv = Math.round(nv * Q);
  const pos = [], uv = [], idx = [], N = wrap ? nu : nu + 1;
  for (let i = 0; i < N; i++) for (let j = 0; j <= nv; j++) { const u = i / nu, v = j / nv; pos.push(...fn(u, v)); uv.push(u, v) }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const a = i * (nv + 1) + j, b = ((i + 1) % N) * (nv + 1) + j;
    flip ? idx.push(a, b, a + 1, b, b + 1, a + 1) : idx.push(a, a + 1, b, b, a + 1, b + 1);
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function paint(g, f) {
  const p = g.attributes.position, uv = g.attributes.uv, c = new Float32Array(p.count * 3), k = new T.Color(), fixed = typeof f !== 'function' && C(f);
  for (let i = 0; i < p.count; i++) { const q = fixed || f(p.getX(i), p.getY(i), p.getZ(i), uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0, k); c.set([q.r, q.g, q.b], i * 3) }
  g.setAttribute('color', new T.BufferAttribute(c, 3)); return g;
}
const M = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), Array.isArray(s) ? new T.Vector3(...s) : new T.Vector3(s, s, s));
const at = (g, ...a) => g.applyMatrix4(M(...a));
const sp = (v, e) => sign(v) * pow(abs(v), e);
// rounded disc, sitting on y=0
function pill(r, h, { e = .35, e2 = .8, nu = 56, nv = 20, d = null, col = '#fff' } = {}) {
  const g = surf(nu, nv, (u, v) => {
    const a = u * TAU, p = (v - .5) * PI, R = r * sp(cos(p), e), y = h / 2 + h / 2 * sp(sin(p), e2);
    let x = cos(a) * R, z = sin(a) * R, Y = y; if (d) { const k = d(x, y, z, a, v); x *= 1 + k; z *= 1 + k; Y += k * h * .6 } return [x, Y, z];
  }); return paint(g, col);
}
function finish(parts) {
  const by = {};
  for (let [k, g] of parts) { if (!g.index) { const n = g.attributes.position.count; g.setIndex([...Array(n).keys()]) } for (const a of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(a)) g.deleteAttribute(a); g.morphAttributes = {}; (by[k] ??= []).push(g) }
  const G = new T.Group();
  for (const k in by) { const m = new T.Mesh(by[k].length > 1 ? mergeGeometries(by[k]) : by[k][0], MAT[k]); m.castShadow = m.receiveShadow = true; G.add(m) }
  return G;
}

/* ---------- burger layers: each returns { h, parts } with its bottom at y=0 ---------- */
function crown(dark) {
  const top = C('#8f3f10'), mid = C('#c06a1c'), low = C('#e9b167'), cut = C('#f6dfae');
  const g = surf(72, 34, (u, v) => {
    const a = u * TAU, p = (v - .5) * PI, up = p > 0, R = 1.07 * sp(cos(p), up ? .82 : .4), y = .16 + (up ? .62 * pow(sin(p), .93) : .16 * sp(sin(p), .8));
    const k = 1 + .018 * noise(cos(a) * 1.6, y * 2, sin(a) * 1.6); return [cos(a) * R * k, y + .02 * noise(cos(a) * R * 2, 3, sin(a) * R * 2), sin(a) * R * k];
  });
  paint(g, (x, y, z, u, v, k) => { const t = clamp(y / .72 + .12 * fbm(x * 2, y * 2, z * 2)); return y < .02 ? k.copy(cut) : t < .4 ? k.lerpColors(low, mid, sm(t / .4)) : k.lerpColors(mid, top, sm((t - .4) / .6)) });
  const parts = [['brioche', g]]; return { h: .8, parts }; const sd = paint(new T.SphereGeometry(.036, 6, 5), dark ? '#f7ecd0' : '#fbe9bd');
  const q = new T.Quaternion(), up = new T.Vector3(0, 1, 0);
  for (let i = 0; i < 120; i++) {
    const f = Math.sqrt((i + .5) / 120) * .86, a = i * 2.39996 + rnd() * .5, R = 1.07 * f, y = .16 + .62 * pow(1 - pow(f, 2.44), .57);
    const n = new T.Vector3(cos(a) * f * .75, .75, sin(a) * f * .75).normalize(); q.setFromUnitVectors(up, n);
    const m = new T.Matrix4().compose(new T.Vector3(cos(a) * R, y + .008, sin(a) * R), q, new T.Vector3(.72, .5, 1.35)).multiply(new T.Matrix4().makeRotationY(rnd() * 6));
    parts.push(['bread', sd.clone().applyMatrix4(m)]);
  }
  return { h: .8, parts };
}
function heel(dark) {
  const side = C('#c47722'), low = C('#a2561a'), cut = C('#f8e3b6');
  const g = pill(1.04, .36, { e: .3, e2: .7, d: (x, y, z) => .012 * noise(x * 2, y * 2, z * 2), col: (x, y, z, u, v, k) => y > .325 ? k.copy(cut) : k.lerpColors(low, side, clamp(y / .3)) });
  return { h: .34, parts: [['brioche', g]] };
}
const patty = () => ({ h: .29, parts: [['meat', pill(1.09, .33, { e: .3, e2: .6, nu: 110, nv: 26, d: (x, y, z) => .045 * fbm(x * 3, y * 4, z * 3) + .02 * noise(x * 9, y * 9, z * 9), col: (x, y, z, u, v, k) => k.set('#8a4526').lerp(C('#5b2614'), clamp(.5 + fbm(x * 3, y * 3, z * 3))) })]] });
const crusted = (r, h, a, b, s = 1) => pill(r, h, { e: .45, e2: .75, nu: 110, nv: 30, d: (x, y, z) => { const n = 1 - abs(noise(x * 5 * s, y * 5 * s, z * 5 * s)); return .09 * (n - .5) + .035 * noise(x * 13 * s, y * 13 * s, z * 13 * s) }, col: (x, y, z, u, v, k) => k.set(a).lerp(C(b), clamp(.5 + 1.2 * fbm(x * 4 * s, y * 4 * s, z * 4 * s))) });
const chicken = () => ({ h: .36, parts: [['crisp', crusted(1.12, .42, '#e39a35', '#a9561a')]] });
const veg = () => ({ h: .3, parts: [['crisp', crusted(1.06, .34, '#c08b35', '#5f7a2c')]] });
function cheese(col = '#ffab1c', tw = .4) {
  const S = 2.02, n = 34, top = [];
  const f = (x, z) => { const r = hypot(x, z), o = max(0, r - 1.1); return -min(.36, o * o * 2.8 + o * .9) + .012 * noise(x * 3, 1, z * 3) };
  const g = new T.BoxGeometry(S, .06, S, n, 2, n), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { let x = p.getX(i), z = p.getZ(i); const y = p.getY(i), d = f(x, z), r = hypot(x, z); if (r > 1.13) { const k = 1.13 + (r - 1.13) * .22; x *= k / r; z *= k / r } p.setXYZ(i, x, y + .03 + d, z) }
  g.computeVertexNormals(); paint(g, col); at(g, 0, 0, 0, 0, tw); return { h: .055, parts: [['cheese', g]] };
}
function pickles() {
  const parts = []; for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .3, R = .68; parts.push(['gloss', at(pill(.33, .085, { e: .25, nu: 32, nv: 10, d: (x, y, z, a) => .03 * sin(a * 14), col: (x, y, z, u, v, k) => k.set(hypot(x, z) > .29 ? '#3f5c14' : '#93a53a').lerp(C('#c3c566'), hypot(x, z) < .2 ? .5 : 0) }), cos(a) * R, .01 + i % 2 * .03, sin(a) * R, .06 * cos(i), 0, .09 * sin(i * 2))]) }
  return { h: .09, parts };
}
function ring(R, r, h, col, wob = .03, ph = 0) { return paint(surf(48, 8, (u, v) => { const a = u * TAU, b = v * TAU, k = R * (1 + wob * sin(a * 2 + ph) + wob * .5 * sin(a * 5 + ph)); const q = k + r * cos(b); return [cos(a) * q, h / 2 + h / 2 * sp(sin(b), .6), sin(a) * q] }, { flip: false }), col) }
function onion() {
  const parts = [], P = [[-.38, -.3], [.42, -.18], [0, .45]];
  P.forEach(([x, z], i) => { for (let j = 0; j < 4; j++) { const R = .56 - j * .13; parts.push(['gloss', at(ring(R, .05, .1, (X, Y, Z, u, v, k) => k.set(cos(v * TAU) > .3 ? '#a3195f' : '#f7dbe8'), .04, i + j), x, .01 + i * .02, z)]) } });
  return { h: .11, parts };
}
function tomato() {
  const parts = [], P = [[-.42, -.32], [.46, -.2], [.02, .48]];
  P.forEach(([x, z], i) => parts.push(['gloss', at(pill(.6, .13, { e: .22, nu: 44, nv: 16, col: (X, Y, Z, u, v, k) => { const r = hypot(X, Z), a = Math.atan2(Z, X); return k.set(r > .5 ? '#d3200f' : '#ee5a3a').lerp(C('#f0a04a'), r > .18 && r < .45 && abs(sin(a * 3)) > .4 ? .35 : 0) } }), x, .01 + i * .035, z, .05, 0, i ? -.05 : .05)]));
  return { h: .17, parts };
}
function lettuce() {
  const parts = [];
  for (let l = 0; l < 2; l++) {
    const g = surf(300, 14, (u, v) => { const a = u * TAU, r = .25 + v * (.98 + .12 * noise(cos(a) * 2, l * 7, sin(a) * 2)), e = pow(v, 2.6); return [cos(a) * r, .05 + l * .045 + e * (.085 * sin(a * 13 + l * 2 + 3 * noise(cos(a) * 3, l, sin(a) * 3)) + .035 * sin(a * 29 + l + 4 * noise(cos(a) * 4, l + 3, sin(a) * 4)) + .05 * noise(cos(a) * 5, l, sin(a) * 5)) + e * .03, sin(a) * r] });
    paint(g, (x, y, z, u, v, k) => k.set('#dcea9a').lerp(C(l ? '#5fae22' : '#3f8d17'), sm(clamp(v * 1.35 - .3)))); parts.push(['leaf', g]);
  }
  return { h: .13, parts };
}
function sauce(col, R = .98) {
  const g = surf(90, 14, (u, v) => { const a = u * TAU, dr = pow(max(0, noise(cos(a) * 3.2, R * 9, sin(a) * 3.2)), 1.2), r = v * (R + .16 * dr + .04 * sin(a * 7)), o = max(0, r - .95); return [cos(a) * min(r, 1.1), .05 * sp(cos(v * PI / 2), .4) - o * (.4 + dr * 1.6), sin(a) * min(r, 1.1)] }, { flip: true });
  return { h: .045, parts: [['gloss', paint(g, col)]] };
}
function rashers() {
  const parts = [];
  for (let i = 0; i < 4; i++) {
    const g = new T.BoxGeometry(2.9, .05, .42, 50, 1, 6), p = g.attributes.position;
    for (let j = 0; j < p.count; j++) { const x = p.getX(j), z = p.getZ(j), o = max(0, abs(x) - 1); p.setXYZ(j, x, p.getY(j) + .05 + .045 * sin(x * 8 + i * 2 + z * 2) - o * .32, z + .05 * sin(x * 3 + i)) }
    g.computeVertexNormals(); paint(g, (x, y, z, u, v, k) => k.set('#8c2413').lerp(C('#e6a077'), clamp(.5 + .9 * sin(z * 24 + 2 * noise(x * 2, i, z * 3)))));
    parts.push(['gloss', at(g, 0, i % 2 * .05, (i % 2 ? .3 : -.3), 0, i < 2 ? .25 : -.85)]);
  }
  return { h: .15, parts };
}
const smash = () => ({ h: .2, parts: [['meat', pill(1.13, .22, { e: .3, e2: .6, nu: 150, nv: 22, d: (x, y, z, a) => .1 * noise(cos(a) * 4, 1, sin(a) * 4) + .07 * noise(cos(a) * 11, y * 3, sin(a) * 11) + .02 * noise(x * 14, y * 9, z * 14), col: (x, y, z, u, v, k) => k.set('#7d3f22').lerp(C('#3f1a0d'), clamp(.5 + 1.2 * fbm(x * 4, y * 4, z * 4))) })]] });
const cpatty = () => ({ h: .27, parts: [['crisp', pill(1.08, .31, { e: .3, e2: .6, nu: 100, nv: 24, d: (x, y, z) => .05 * fbm(x * 3, y * 4, z * 3) + .02 * noise(x * 9, y * 9, z * 9), col: (x, y, z, u, v, k) => k.set('#cf8a3e').lerp(C('#8a4a1b'), clamp(.4 + fbm(x * 3, y * 3, z * 3))) })]] });
function strands(cols, n, h, thick, spread) { const parts = []; for (let i = 0; i < n; i++) { const a = rnd() * TAU, R = .2 + rnd() * spread, l = .14 + rnd() * .2, c = new T.QuadraticBezierCurve3(new T.Vector3(-l, 0, 0), new T.Vector3(0, .1 + rnd() * .14, rnd() * .8 - .4), new T.Vector3(l, -.05, 0)); parts.push(['gloss', at(paint(new T.TubeGeometry(c, small ? 4 : 7, thick, small ? 4 : 5), cols[i % cols.length]), cos(a) * R, .04 + rnd() * h * (1.25 - R), sin(a) * R, 0, rnd() * TAU, 0, [1, .8, 1])]) } return parts }
const conion = () => ({ h: .13, parts: strands(['#b5762c', '#93521a', '#c98f42', '#7a3d12'], 130, .12, .045, .8) });
const slaw = () => ({ h: .19, parts: strands(['#f4efd2', '#dfe8b0', '#7a2a7c', '#f08a24', '#fff8e4', '#c9dc8c'], 130, .2, .034, .8) });
function mushGeo(s = 1) { const p = new T.Shape(); p.moveTo(-.055, -.16); p.lineTo(.055, -.16); p.lineTo(.05, 0); p.bezierCurveTo(.2, -.03, .21, .17, 0, .18); p.bezierCurveTo(-.21, .17, -.2, -.03, -.05, 0); const g = new T.ExtrudeGeometry(p, { depth: .04, bevelSize: .014, bevelThickness: .014, bevelSegments: 2, curveSegments: 9 }); g.scale(s, s, s); return paint(g, (x, y, z, u, v, k) => k.set(abs(y) < .035 * s && abs(x) > .05 * s ? '#4a2a17' : y > .1 * s ? '#8a5530' : '#c79a68')) }
const mushrooms = () => { const parts = []; for (let i = 0; i < 24; i++) { const a = i * 2.4, R = i < 13 ? .92 : .5 * rnd() + .2; parts.push(['gloss', at(mushGeo(1.35), cos(a) * R, .05 + rnd() * .07, sin(a) * R, -PI / 2 + (rnd() - .5) * .7, 0, rnd() * 6)]) } return { h: .14, parts } };
const jal = (x, y, z, rx = 0, rz = 0) => [['gloss', at(at(paint(new T.TorusGeometry(.1, .038, 7, 16), '#4f8a1c'), 0, 0, 0, PI / 2), x, y, z, rx, 0, rz)], ['gloss', at(paint(new T.CylinderGeometry(.08, .08, .02, 12), '#bccf72'), x, y, z, rx, 0, rz)]];
const jalapeno = () => { const parts = []; for (let i = 0; i < 14; i++) { const a = i * 2.4, R = i < 9 ? .88 : .45; parts.push(...jal(cos(a) * R, .05 + rnd() * .03, sin(a) * R, rnd() * .4 - .2, rnd() * .4 - .2)) } return { h: .08, parts } };
const ham = () => ({ h: .09, parts: [0, 1].map(l => ['gloss', paint(surf(150, 12, (u, v) => { const a = u * TAU, r = v * (1.14 + .07 * noise(cos(a) * 2, l * 5, sin(a) * 2)), e = pow(v, 3); return [cos(a) * r, .04 + l * .035 + e * (.05 * sin(a * 9 + l * 2) + .03 * sin(a * 17)) - e * .05, sin(a) * r] }, { flip: true }), (x, y, z, u, v, k) => k.set('#e58a80').lerp(C('#b84a44'), v > .93 ? .8 : .1 + .2 * noise(x * 5, l, z * 5)))]) });
const egg = () => ({ h: .1, parts: [['gloss', paint(surf(80, 14, (u, v) => { const a = u * TAU, r = v * (1.12 + .14 * noise(cos(a) * 2, 4, sin(a) * 2)); return [cos(a) * r, .07 * sp(cos(v * PI / 2), .5) - max(0, r - 1) * .7, sin(a) * r] }, { flip: true }), (x, y, z, u, v, k) => k.set('#fffdf6').lerp(C('#d9a35a'), v > .95 ? .5 : 0))], ['gloss', at(paint(new T.SphereGeometry(.4, 28, 14), '#ffa80f'), .3, .05, .5, 0, 0, 0, [1, .42, 1])]] });
const LAYER = {
  crown: () => crown(), heel: () => heel(), patty, smash, cpatty, chicken, veg, cheese: () => cheese('#ffa91a', rnd() * 1.5), ooze: () => sauce('#ffb01c', 1.08), island: () => sauce('#f3a868'), mayo: () => sauce('#fdf3d6'), bbq: () => sauce('#4a1509'),
  pickles, onion, tomato, lettuce, rashers, slaw, conion, mushrooms, jalapeno, ham, egg
};
export function burgerLayers(list) { // separate meshes, for the build section
  reseed(11); let y = 0; return list.map(n => { const l = LAYER[n](), g = finish(l.parts); g.userData.y = y; y += l.h; g.userData.top = y; return g });
}
function burger(list) { reseed(11); let y = 0; const all = []; for (const n of list) { const l = LAYER[n](); for (const [k, g] of l.parts) all.push([k, at(g, 0, y)]); y += l.h } return finish(all) }

/* ---------- everything else ---------- */
function tex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t }
export { tex, surf, paint, at, finish, pill };
let logoImg = null; export async function loadLogo() { if (!BRAND.logo) return; const im = new Image(); im.src = BRAND.logo; try { await im.decode(); logoImg = im } catch { } }
export function starPath(c, x, y, r) { c.beginPath(); for (let i = 0; i < 10; i++) { const a = -PI / 2 + i * PI / 5, q = i % 2 ? r * .42 : r; c.lineTo(x + cos(a) * q, y + sin(a) * q) } c.closePath() }
export function checks(c, x, y, w, s, rows, col) { c.fillStyle = col; const n = Math.round(w / s), k = w / n; for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) if ((i + j) % 2 == 0) c.fillRect(x + i * k, y + j * s, k + .5, s + .5) }
// stand-in wordmark until the original logo file is added in brand.js
export function drawLogo(c, x, y, w, col) {
  const h = w * .82; if (logoImg) { const k = min(w / logoImg.width, h * 1.15 / logoImg.height); c.drawImage(logoImg, x - logoImg.width * k / 2, y - logoImg.height * k / 2, logoImg.width * k, logoImg.height * k); return }
  c.save(); c.translate(x - w / 2, y - h / 2); c.fillStyle = col; starPath(c, w / 2, h * .19, h * .19); c.fill(); c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.font = `${h * .5}px Display`; const n = BRAND.name.toUpperCase(), tw = c.measureText(n).width; c.save(); c.translate(w / 2, h * .8); c.scale(w / tw, 1.12); c.fillText(n, 0, 0); c.restore(); checks(c, w * .04, h * .84, w * .92, h * .07, 2, col); c.restore();
}
function fryGeo(l, i) {
  const g = (small ? new T.BoxGeometry(.15, l, .15, 1, 4, 1) : new T.BoxGeometry(.15, l, .15, 2, 8, 2)), p = g.attributes.position, b = (rnd() - .5) * .25;
  for (let j = 0; j < p.count; j++) { const x = p.getX(j), y = p.getY(j), z = p.getZ(j), r = 1 - .16 * pow(abs(y / l * 2), 6), n = .012 * noise(x * 9 + i, y * 5, z * 9); p.setXYZ(j, x * r + b * (y * y) * .5 + n, y, z * r + n) }
  g.computeVertexNormals(); return paint(g, (x, y, z, u, v, k) => k.set('#ffd25e').lerp(C('#d98a26'), clamp(pow(abs(y / l * 2), 5) * .8 + .25 * noise(x * 6 + i, y * 3, z * 6))));
}
const cache = {};
const PAT = {};
const plaid = () => PAT.p ??= (() => { const t = tex(256, 256, (c, w) => { c.fillStyle = '#fbfaf4'; c.fillRect(0, 0, w, w); c.strokeStyle = BRAND.colors.blue; for (const [o, l, a] of [[0, 15, .85], [20, 5, .8], [-20, 5, .8], [32, 3, .6], [-32, 3, .6]]) { c.lineWidth = l; c.globalAlpha = a; for (let k = -1; k < 3; k++) { const q = k * 128 + o * 1.0; c.beginPath(); c.moveTo(q - 10, -10); c.lineTo(q + 276, 276); c.moveTo(q + 266, -10); c.lineTo(q - 20, 276); c.stroke(); c.beginPath(); c.moveTo(q - 256 - 10, -10); c.lineTo(q + 20, 276); c.moveTo(q + 256 + 266, -10); c.lineTo(q + 236, 276); c.stroke() } } }); t.wrapS = t.wrapT = T.RepeatWrapping; return t })();
const std = o => new T.MeshStandardMaterial({ roughness: .7, ...o }), shadow = m => { m.castShadow = m.receiveShadow = true; return m };
// folded paper tray with slanted sides
function boat(w, d, h, fl = .2) {
  const p = [], uv = [], ix = [], a = [[-1, 1], [1, 1], [1, -1], [-1, -1]]; for (let s = 0; s < 4; s++) { const [x0, z0] = a[s], [x1, z1] = a[(s + 1) % 4], L = s % 2 ? d : w, b = p.length / 3; p.push(x0 * w / 2, 0, z0 * d / 2, x1 * w / 2, 0, z1 * d / 2, x1 * (w / 2 + fl), h, z1 * (d / 2 + fl), x0 * (w / 2 + fl), h, z0 * (d / 2 + fl)); uv.push(0, 0, L * .9, 0, L * .9, h * .9, 0, h * .9); ix.push(b, b + 1, b + 2, b, b + 2, b + 3) }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); const G = new T.Group(); G.add(shadow(new T.Mesh(g, PAT.pm ??= std({ map: plaid(), side: T.FrontSide }))), shadow(new T.Mesh(g, PAT.pi ??= std({ color: '#f1ebdc', side: T.BackSide })))); const fl0 = shadow(new T.Mesh(PAT.fg ??= new T.PlaneGeometry(1, 1), PAT.fm ??= std({ color: '#f1ebdc', side: T.DoubleSide }))); fl0.rotation.x = -PI / 2; fl0.scale.set(w, d, 1); fl0.position.y = .012; G.add(fl0);
  const t = PAT.lb ??= tex(256, 160, (c, W, H) => { c.fillStyle = '#fbfaf4'; c.beginPath(); c.ellipse(W / 2, H / 2, W * .48, H * .48, 0, 0, 7); c.fill(); drawLogo(c, W / 2, H / 2, 142, BRAND.colors.blue) }), l = new T.Mesh(new T.PlaneGeometry(h * 1.5, h * .94), PAT.lm ??= std({ map: t, transparent: true, polygonOffset: true, polygonOffsetFactor: -3 })); l.position.set(0, h * .5, d / 2 + fl * .5 + .006); l.rotation.x = -Math.atan2(fl, h) * -1; G.add(l); return G;
}
const drizzle = (col, H, W, D, n, r, ph, lift = .15) => { const p = []; for (let i = 0; i <= n * 6; i++) { const t = i / (n * 6), x = (t - .5) * W, z = sin(t * n * PI + ph) * D / 2; p.push(new T.Vector3(x + .04 * noise(t * 20, ph, 1), H(x, z) + lift, z)) } return ['gloss', paint(new T.TubeGeometry(new T.CatmullRomCurve3(p), n * 14, r, 7), col)] };
function fries(kind) {
  reseed(23); const parts = [], W = 2.0, D = 1.15, h = .5, hot = kind == 'fiery', H = (x, z) => h + .06 + .34 * (1 - pow(abs(x / 1.12), 2.4)) * (1 - pow(abs(z / .72), 2.4));
  for (let i = 0; i < 78; i++) { const a = rnd() * TAU, q = Math.sqrt(rnd()), x = cos(a) * q * .92, z = sin(a) * q * .52, l = .65 + rnd() * .5, top = i > 26, y = top ? H(x, z) - .09 + rnd() * .1 : .2 + rnd() * .3, g = fryGeo(l, i); if (hot) paint(g, (X, Y, Z, u, v, k) => k.set('#f08a2a').lerp(C('#b8330f'), clamp(.4 + 1.2 * fbm(X * 9 + i, Y * 6, Z * 9)))); parts.push(['fry', at(g, x * (1 - l * .16) * (top ? 1 : .8), y, z * (top ? .9 : .45), PI / 2 + (rnd() - .5) * .5, 0, rnd() * PI, .86)]) }
  const scatter = (n, f) => { for (let i = 0; i < n; i++) { const a = rnd() * TAU, q = Math.sqrt(rnd()), x = cos(a) * q * .95, z = sin(a) * q * .55; f(x, H(x, z), z, i) } };
  const mincef = n => scatter(n, (x, y, z, i) => parts.push(['meat', at(paint(new T.IcosahedronGeometry(.06 + rnd() * .055, 1), i % 2 ? '#6e3219' : '#8a4526'), x, y + .03, z, rnd() * 3, rnd() * 3, 0, [1.3, .8, 1])]));
  if (hot) scatter(60, (x, y, z) => parts.push(['gloss', at(paint(new T.SphereGeometry(.018, 5, 4), '#a11408'), x, y + .06, z)]));
  if (kind == 'mushroom') { scatter(20, (x, y, z) => parts.push(['gloss', at(mushGeo(1.05), x, y + .06, z, -PI / 2 + (rnd() - .5), 0, rnd() * 6)])); parts.push(drizzle('#f3a868', H, 1.8, .95, 9, .042, 0)) }
  if (kind == 'cheesy' || kind == 'dynamite') { for (let i = 0; i < 12; i++) { const a = i * 2.4, q = .2 + .6 * (i / 12), x = cos(a) * q * 1.1, z = sin(a) * q * .6; parts.push(['cheese', at(paint(new T.SphereGeometry(.24, 16, 10), '#ffab1a'), x, H(x, z) - .02, z, 0, a, 0, [1.25, .34, .95])]) } parts.push(drizzle('#ffb833', H, 1.9, 1.05, 7, .05, 1)) }
  if (kind == 'cheesy') mincef(70);
  if (kind == 'dynamite') scatter(11, (x, y, z, i) => parts.push(['crisp', at(nug(i, .17), x, y + .1, z, rnd() * 3, rnd() * 3)]));
  if (kind == 'animal') { mincef(110); scatter(26, (x, y, z, i) => parts.push(['gloss', at(paint(new T.BoxGeometry(.2, .035, .11), i % 3 ? '#8c2413' : '#cf7a55'), x, y + .06, z, rnd() - .5, rnd() * 6, rnd() - .5)])); parts.push(drizzle('#fff8e6', H, 1.9, 1.05, 11, .038, .5), drizzle('#ffb02a', H, 1.8, .95, 8, .036, 2), drizzle('#42130a', H, 1.9, 1.05, 12, .028, 3.4)) }
  if (kind != 'plain' && !hot) scatter(kind == 'mushroom' ? 9 : 13, (x, y, z) => parts.push(...jal(x, y + .11, z, (rnd() - .5) * .8, (rnd() - .5) * .8)));
  const g = finish(parts); g.add(boat(W, D, h)); return g;
}
function dog(kind) {
  reseed(41); const parts = [], L = 1.15; const bun = s => { const g = new T.CapsuleGeometry(.3, L * 1.72, 10, 26); g.rotateZ(PI / 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), n = 1 + .03 * noise(x * 2, p.getY(i) * 3, p.getZ(i) * 3 + s); p.setY(i, p.getY(i) * 1.05 * n) } g.computeVertexNormals(); return paint(g, (x, y, z, u, v, k) => z * s < -.12 ? k.set('#f6deac') : k.set('#d08a3a').lerp(C('#a3561a'), clamp(y * 2 + .3 + .3 * noise(x * 3, y * 3, z * 3)))) };
  parts.push(['brioche', at(bun(1), 0, .5, .25, -.12)], ['brioche', at(bun(-1), 0, .53, -.25, .12)]);
  const s = new T.CapsuleGeometry(.2, 2.12, 10, 24); s.rotateZ(PI / 2); parts.push(['gloss', at(paint(s, (x, y, z, u, v, k) => k.set('#96401f').lerp(C('#5e2412'), clamp(.4 + noise(x * 5, y * 5, z * 5)))), 0, .76, 0)]);
  const H = (x, z) => .93 - z * z * 1.2, sc = (n, f, w = .22) => { for (let i = 0; i < n; i++) { const x = (rnd() - .5) * 2.1, z = (rnd() - .5) * w * 2; f(x, H(x, z), z, i) } };
  if (kind == 'classic') sc(40, (x, y, z, i) => parts.push(['gloss', at(paint(new T.BoxGeometry(.09, .035, .035), i % 2 ? '#fff4f6' : '#c0548e'), x, y, z, rnd(), rnd() * 6)]));
  if (kind == 'western') { parts.push(['cheese', at(paint(new T.CapsuleGeometry(.23, 2.0, 8, 20), '#ffb026'), 0, .79, 0, 0, 0, PI / 2, [.8, 1, 1.05])]); sc(15, (x, y, z) => parts.push(['gloss', at(mushGeo(.95), x, y + .07, z, -PI / 2 + (rnd() - .5) * .8, 0, rnd() * 6)])) }
  if (kind == 'chicago') { sc(85, (x, y, z, i) => parts.push(['meat', at(paint(new T.IcosahedronGeometry(.05 + rnd() * .04, 1), i % 2 ? '#6e3219' : '#8a4526'), x, y + .01, z, rnd() * 3, 0, 0, [1.3, .8, 1])]), .26); sc(12, (x, y, z) => parts.push(['gloss', at(paint(new T.BoxGeometry(.18, .03, .1), '#9c2c18'), x, y + .07, z, rnd() - .5, rnd() * 6)])) }
  if (kind != 'western') sc(9, (x, y, z) => parts.push(...jal(x, y + .08, z, (rnd() - .5) * .7, (rnd() - .5) * .7)), .16);
  parts.push(drizzle(kind == 'classic' ? '#f3a868' : kind == 'western' ? '#fff3d8' : '#ffbe1c', (x, z) => H(x, z) + .09, 2.0, .42, 14, .036, 0, .02)); const g = finish(parts); g.add(boat(2.35, .82, .42, .14)); return g;
}
const straw = (col, y = 1.35, a = .2) => { const m = shadow(new T.Mesh(PAT.sg ??= new T.CylinderGeometry(.045, .045, 1.5, 14), std({ color: col, roughness: .5 }))); m.position.set(.1, y, 0); m.rotation.z = -a; return m };
function glass(kind, shake) {
  reseed(kind.length * 7 + 3); const parts = [], prof = v => .33 + .13 * v, HH = 1.5, lv = shake ? .96 : .86, C2 = { mojito: ['#a9d86a', '#e8f3d6'], tota: ['#2f9e3a', '#8fd65a'], straw: ['#d3122a', '#ff5a68'], passion: ['#e79a00', '#ffd640'], peanut: ['#c79257', '#e2ba86'], choco: ['#4a2414', '#8a5a3e'], caramel: ['#c98a45', '#efd0a0'], lotus: ['#c99c6e', '#ecd3ae'] }[kind], c1 = C(C2[0]), c2 = C(C2[1]);
  parts.push([shake ? 'cheese' : 'gloss', paint(surf(48, 16, (u, v) => { const a = u * TAU, t = min(1, v * 1.25), r = v > .8 ? (1 - v) * 5 * prof(lv) : prof(t * lv), y = .07 + t * lv * HH; return [cos(a) * r * .95, y, sin(a) * r * .95] }), (x, y, z, u, v, k) => k.copy(c1).lerp(c2, sm(clamp(y / HH + (shake ? .25 * noise(x * 4, y * 4, z * 4) : .1 * noise(x * 3, y * 3, z * 3))))))]);
  const top = .07 + lv * HH;
  if (shake) { const cr = { lotus: ['#b06a26', '#8a4d18', '#d08a3c'], choco: ['#2a130b', '#4a2414', '#f3e6d2'], peanut: ['#c98b45', '#e8bd80', '#a4682a'], caramel: ['#b5651d', '#f0c37c', '#8f4a12'] }[kind]; for (let i = 0; i < 90; i++) { const a = rnd() * TAU, q = Math.sqrt(rnd()) * .4; parts.push(['crumb', at(paint(new T.IcosahedronGeometry(.035 + rnd() * .045, 0), cr[i % 3]), cos(a) * q, top + .02 + rnd() * .1 * (1.2 - q), sin(a) * q, rnd() * 3, rnd() * 3)]) } if (kind == 'lotus') parts.push(['bread', at(paint(new T.BoxGeometry(.34, .5, .06, 6, 8, 1), (x, y, z, u, v, k) => k.set(abs(sin(x * 40)) * abs(sin(y * 40)) > .3 ? '#b8691f' : '#96500f')), -.2, top + .24, -.05, 0, .3, .22)]); if (kind == 'choco') parts.push(['crumb', at(paint(new T.CylinderGeometry(.19, .19, .08, 22), (x, y, z, u, v, k) => k.set(abs(y) < .025 ? '#f8eedd' : '#23110a')), -.2, top + .17, 0, 1.2, 0, .4)]) }
  else { for (let i = 0; i < 6; i++) parts.push(['gloss', at(paint(new T.BoxGeometry(.2, .2, .2, 2, 2, 2), C('#ffffff').lerp(c2, .35)), cos(i * 2.4) * .2, top + .02 + (i % 2) * .05, sin(i * 2.4) * .2, i, i * 2)]); if (kind == 'mojito' || kind == 'passion') for (let i = 0; i < 6; i++) { const w = .1; parts.push(['leaf', at(paint(surf(8, 8, (u, v) => { const y = (v - .5) * 2, x = (u - .5) * 2 * Math.sqrt(1 - y * y * .98); return [x * w, .05 * (1 - x * x), y * w * 1.7] }, { wrap: false }), i % 2 ? '#2f8a22' : '#4caa30'), -.12 + rnd() * .2, top + .16 + rnd() * .08, rnd() * .3 - .05, rnd() - .5, rnd() * 6, rnd() - .5)]) } if (kind != 'straw') parts.push(['gloss', at(paint(new T.CylinderGeometry(.2, .2, .045, 24), (x, y, z, u, v, k) => k.set(hypot(x, z) > .17 ? '#5aa526' : '#dff0a0')), .22, top + .14, .22, 1.25, .3)]) }
  const g = finish(parts); g.add(straw(shake ? '#f7f3e8' : BRAND.colors.blue, top + .2, .22)); const gp = [[0, .0], [.3, 0], [.33, .05], [.46, HH], [.48, HH + .12], [.455, HH + .12]], m = new T.Mesh(paint(surf(48, 5, (u, v) => { const [r, y] = gp[Math.round(v * 5)], a = u * TAU; return [cos(a) * r, y, sin(a) * r] }), '#ffffff'), PAT.gl ??= new T.MeshStandardMaterial({ color: '#eaf4ff', transparent: true, opacity: .2, roughness: .06, metalness: .1, depthWrite: false })); m.renderOrder = 2; g.add(m); return g;
}
function cup() {
  const G = new T.Group(), b = BRAND.colors, t = tex(1024, 768, (c, w, h) => { c.fillStyle = '#fbf8ee'; c.fillRect(0, 0, w, h); checks(c, 0, 26, w, 34, 4, b.ink); checks(c, 0, h - 128, w, 34, 3, b.ink); for (const x of [w * .25, w * .75]) { c.fillStyle = b.blue; starPath(c, x, h * .52, 232); c.fill(); c.save(); c.translate(x, h * .56); c.rotate(-.16); c.font = '92px Display'; c.textAlign = 'center'; c.lineWidth = 20; c.lineJoin = 'round'; c.strokeStyle = b.ink; c.strokeText(BRAND.name.toUpperCase(), 0, 36, 318); c.fillStyle = '#fbf8ee'; c.fillText(BRAND.name.toUpperCase(), 0, 36, 318); c.restore() } });
  const m = shadow(new T.Mesh(new T.CylinderGeometry(.5, .36, 1.6, 56, 1, true), std({ map: t, roughness: .6, side: T.DoubleSide }))); m.position.y = .8; m.rotation.y = -PI / 2; const r = shadow(new T.Mesh(new T.TorusGeometry(.505, .03, 10, 56), std({ color: '#fbf8ee' }))); r.rotation.x = PI / 2; r.position.y = 1.6; const d = new T.Mesh(new T.CircleGeometry(.48, 40), std({ color: '#5a2410', roughness: .25 })); d.rotation.x = -PI / 2; d.position.y = 1.42; G.add(m, r, d, straw(b.blue, 1.55, .2)); return G;
}
const nug = (i, r = .3) => { const g = surf(34, 20, (u, v) => { const a = u * TAU, p = (v - .5) * PI, x = cos(a) * cos(p), y = sin(p), z = sin(a) * cos(p), n = 1 + .16 * noise(x * 1.7 + i * 3, y * 1.7, z * 1.7) + .07 * (1 - abs(noise(x * 5, y * 5 + i, z * 5))) + .03 * noise(x * 12, y * 12, z * 12 + i); return [x * r * 1.2 * n, y * r * .8 * n, z * r * n] }); return paint(g, (x, y, z, u, v, k) => k.set('#dd8a2c').lerp(C('#a04d14'), clamp(.5 + fbm(x * 9 + i, y * 9, z * 9)))) };
/* ---------- public: food(look) gives a cheap copy that shares its geometry ---------- */
const MAKE = { fries, dog, glass: k => glass(k, 0), shake: k => glass(k, 1), cup };
const key = l => typeof l == 'string' ? l : JSON.stringify(l);
export function food(look, tiny) {
  const k = key(look) + (tiny ? '~' : '');
  if (!cache[k]) { small = !!tiny; Q = tiny ? .5 : QB; const g = look.burger ? burger(look.burger) : MAKE[look.split(':')[0]](look.split(':')[1]); small = false; Q = QB; const b = new T.Box3().setFromObject(g); g.userData = { size: b.getSize(new T.Vector3()), box: b, flat: false }; cache[k] = g }
  const c = cache[k].clone(); c.userData = cache[k].userData; return c;
}
export const foodOf = (id, tiny) => food(id == 'cup' ? 'cup' : BRAND.items[id].look, tiny);

/* ---------- the packing things ---------- */
export function makeBag() {
  const W = 1.9, H = 3.0, D = 1.05, g = new T.BoxGeometry(W, H, D, 16, 26, 8), p0 = g.attributes.position;
  // drop the top face so that the bag is open
  const gi = g.groups[2], idx = [...g.index.array]; idx.splice(gi.start, gi.count); g.setIndex(idx); g.clearGroups(); g.translate(0, H / 2, 0);
  const base = p0.array.slice(); for (let i = 0; i < p0.count; i++) { const x = base[i * 3], y = base[i * 3 + 1], z = base[i * 3 + 2], n = .045 * fbm(x * 1.7, y * 1.7, z * 1.7 + 3); base[i * 3] += n * sign(x || 1) * (y > .1 ? 1 : 0); base[i * 3 + 2] += n * 1.4 * (y > .1 ? sign(z || 1) : 0); if (y > H - .01) base[i * 3 + 1] += (Math.round((x + W) * 8.42) % 2 ? .05 : -.02) }
  paint(g, '#f0e4ca'); const m = new T.Mesh(g, MAT.paper); m.castShadow = m.receiveShadow = true;
  const G = new T.Group(); G.add(m);
  const t = tex(512, 512, (c, w) => drawLogo(c, w / 2, w / 2, w * .9, BRAND.colors.blue)), l = new T.Mesh(new T.PlaneGeometry(1.15, 1.15), new T.MeshStandardMaterial({ map: t, transparent: true, roughness: .85, polygonOffset: true, polygonOffsetFactor: -4 })); l.position.set(0, .92, D / 2 + .05); G.add(l);
  const ct = tex(1024, 128, (c, w, h) => checks(c, 0, 0, w, h / 3, 3, BRAND.colors.ink)), ck = new T.Mesh(new T.PlaneGeometry(W, W / 8), new T.MeshStandardMaterial({ map: ct, transparent: true, roughness: .85, polygonOffset: true, polygonOffsetFactor: -4 })); ck.position.set(0, .16, D / 2 + .05); G.add(ck);
  G.userData.fold = f => { // 0 open, .5 pinched, 1 folded over
    const a = clamp(f * 2), b = clamp(f * 2 - 1), y0 = 2.25; for (let i = 0; i < p0.count; i++) { let x = base[i * 3], y = base[i * 3 + 1], z = base[i * 3 + 2]; const k = clamp((y - 1.45) / (y0 - 1.45)); z = mix(z, sign(z) * .03 * (.3 + abs(z)), sm(k) * a); if (y > y0) { const q = b * 2.95, d = y - y0; z += sin(q) * d; y = y0 + cos(q) * d; z += b * .05 } p0.setXYZ(i, x, y, z) } p0.needsUpdate = true; g.computeVertexNormals();
  };
  return G;
}
export function makeSticker(no) {
  const t = tex(512, 512, (c, w) => { c.translate(256, 256); c.fillStyle = BRAND.colors.ink; c.beginPath(); for (let i = 0; i < 48; i++) { const a = i / 48 * TAU, r = i % 2 ? 232 : 252; c.lineTo(cos(a) * r, sin(a) * r) } c.fill(); c.strokeStyle = c.fillStyle = BRAND.colors.cream; c.lineWidth = 5; c.beginPath(); c.arc(0, 0, 138, 0, 7); c.stroke(); c.font = '92px Display'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(no, 0, 8); c.font = '40px Display'; const s = BRAND.sealed + ' · '; for (let i = 0; i < s.length; i++) { c.save(); c.rotate(i / s.length * TAU); c.fillText(s[i], 0, -184); c.restore() } });
  const m = new T.Mesh(new T.CircleGeometry(.42, 40), new T.MeshStandardMaterial({ map: t, transparent: true, roughness: .5, polygonOffset: true, polygonOffsetFactor: -6 })); return m;
}

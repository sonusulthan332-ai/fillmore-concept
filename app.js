import * as T from 'three';
import * as CANNON from './vendor/cannon-es.js';
import { RoomEnvironment } from './vendor/RoomEnvironment.js';
import { FontLoader } from './vendor/FontLoader.js';
import { TextGeometry } from './vendor/TextGeometry.js';
import { BRAND as B } from './brand.js';
import { food, foodOf, burgerLayers, drawLogo, loadLogo, starPath, checks, tex, noise, makeBag, makeSticker, paint, MAT, GRAIN, ROOM, OCT, bakeRooms } from './food.js';

/* ================= helpers ================= */
const $ = s => document.querySelector(s), { sin, cos, abs, max, min, PI, tan, sqrt, floor, round } = Math;
const clamp = (v, a = 0, b = 1) => max(a, min(b, v)), mix = (a, b, t) => a + (b - a) * t, sm = t => t * t * (3 - 2 * t), damp = (a, b, k, dt) => mix(a, b, 1 - Math.exp(-k * dt));
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const num = n => Math.round(n).toLocaleString('en-IN'), money = n => `<i>${B.currency}</i>${num(n)}`, still = matchMedia('(prefers-reduced-motion:reduce)').matches;
const col = k => B.colors[k] || k;
for (const k in B.colors) document.documentElement.style.setProperty('--' + k, B.colors[k]);
const tweens = new Set();
const tween = (d, f, e = x => x, wait = 0) => new Promise(r => { if (still) { f(1); return r() } tweens.add({ t: -wait, d, f, e, r }) });
const outBack = x => 1 + 2.2 * (x - 1) ** 3 + 1.2 * (x - 1) ** 2, inQ = x => x * x, outC = x => 1 - (1 - x) ** 3;
const land = x => x < .55 ? (x / .55) ** 2 : 1 - .16 * sin((x - .55) / .45 * PI) * (1 - x) * 2.2; // falls, small rebound
const base = id => id.split('|')[0];
const get = id => { const [b, o] = id.split('|'), it = B.items[b]; if (it) return { ...it, id, foods: [b], ...(o ? { name: `${it.name}, ${it.opts[o][0].toLowerCase()}`, price: it.opts[o][1] } : {}) }; const c = B.combos.find(c => c.id == id); return { ...c, desc: c.line, foods: c.items } };

/* ================= sound (made in code, off until asked) ================= */
let ac = null;
function thud(f = 110, d = .16, v = .5) {
  if (!ac) return; const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(f * 1.8, t); o.frequency.exponentialRampToValueAtTime(f * .5, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d);
}
function rip() { if (!ac) return; const n = ac.sampleRate * .5, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (Math.random() > .6 ? 1 : .2) * (1 - i / n) * .3; const s = ac.createBufferSource(), f = ac.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 1400; s.buffer = b; s.connect(f).connect(ac.destination); s.start() }
$('#snd').onclick = e => { const on = !ac; if (on) ac = new (window.AudioContext || webkitAudioContext)(); else { ac.close(); ac = null } $('#snd').setAttribute('aria-pressed', on); thud(180) };

/* ================= renderer and the painted room ================= */
let W = innerWidth, H = innerHeight, up = W <= H;
const phone = matchMedia('(pointer:coarse)').matches; let dpr = min(devicePixelRatio || 1, phone ? 1.6 : 1.75);
const R = new T.WebGLRenderer({ canvas: $('#gl'), antialias: true, alpha: true, powerPreference: 'high-performance' });
R.toneMapping = T.NeutralToneMapping; R.toneMappingExposure = 1.02; R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap; R.autoClear = false; R.setClearColor(0, 0);
const ENV = new T.PMREMGenerator(R).fromScene(new RoomEnvironment(), .04).texture;
bakeRooms(R, ENV);
const FOV = 26, TF = tan(FOV * PI / 360), time = { value: 0 };
// soft leaf shadows: drawn tiny, so that stretching blurs them
const LEAF = (() => {
  const t = tex(150, 150, c => { c.fillStyle = '#000'; c.fillRect(0, 0, 150, 150); c.strokeStyle = c.fillStyle = '#fff'; const frond = (x, y, a, l) => { c.save(); c.translate(x, y); c.rotate(a); c.lineWidth = 1.4; c.beginPath(); c.moveTo(0, 0); c.lineTo(l, 0); c.stroke(); for (let i = 1; i < 9; i++) for (const s of [-1, 1]) { const p = i / 9 * l, k = sin(i / 9.5 * PI) * l * .42 + 4; c.save(); c.translate(p, 0); c.rotate(s * .85); c.beginPath(); c.ellipse(k / 2, 0, k / 2, 2.1, 0, 0, 7); c.fill(); c.restore() } c.restore() }; frond(-6, 24, .5, 92); frond(152, 10, 2.5, 84); frond(40, 160, -1.2, 78); frond(120, 150, -2.1, 60); });
  t.wrapS = t.wrapT = T.MirroredRepeatWrapping; t.colorSpace = T.NoColorSpace; t.anisotropy = 1; t.generateMipmaps = false; t.minFilter = T.LinearFilter; return t;
})();
const LITV = `varying vec3 vWP;varying vec4 vLa;varying vec2 vLb;uniform sampler2D uRD,uRR;uniform float roughness,envMapIntensity;
struct DirectionalLight{vec3 direction;vec3 color;};
#if NUM_DIR_LIGHTS>0
uniform DirectionalLight directionalLights[NUM_DIR_LIGHTS];
#endif
${OCT}vec3 toW(vec3 d){return normalize((vec4(d,0.)*viewMatrix).xyz);}
float ggx(vec3 n,vec3 v,vec3 l,float a){vec3 h=normalize(l+v);float nl=clamp(dot(n,l),0.,1.),nv=clamp(dot(n,v),0.,1.),nh=clamp(dot(n,h),0.,1.),vh=clamp(dot(v,h),0.,1.),a2=a*a;float F=.04+.96*exp2((-5.55473*vh-6.98316)*vh);float V=.5/max(nl*sqrt(a2+(1.-a2)*nv*nv)+nv*sqrt(a2+(1.-a2)*nl*nl),1e-6);float d=nh*nh*(a2-1.)+1.;return F*V*a2/(3.14159265*d*d)*nl;}
void light(vec3 n,vec3 v){
#if NUM_DIR_LIGHTS>1
vec3 l0=directionalLights[0].direction,l1=directionalLights[1].direction;float R=roughness,E=room(uRD,toW(n))*envMapIntensity;vec3 rv=normalize(mix(reflect(-v,n),n,R*R));float rad=room(uRR,toW(rv))*envMapIntensity,nv=clamp(dot(n,v),0.,1.);vec4 r=R*vec4(-1.,-.0275,-.572,.022)+vec4(1.,.0425,1.04,-.04);float a4=min(r.x*r.x,exp2(-9.28*nv))*r.x+r.y;vec2 ab=vec2(-1.04,1.04)*a4+r.zw;float ss=.04*ab.x+ab.y,ems=1.-ab.x-ab.y,fa=.04+.96*.047619,ms=ss*fa/(1.-ems*fa)*ems;
vLa=vec4(max(dot(n,l0),0.)*.31830989,max(dot(n,l1),0.)*.31830989,E*(1.-ss-ms),rad*ss+ms*E);vLb=vec2(ggx(n,v,l0,R*R),ggx(n,v,l1,R*R));
#endif
}
`;
function wallMat(o = {}, leaf = 1, br = 1, grid = [0, 0, 0, 0]) {
  const m = new T.MeshStandardMaterial({ roughness: .93, ...o }), RD = ROOM(1), RR = ROOM(m.roughness);
  m.onBeforeCompile = s => {
    s.uniforms.uT = time; s.uniforms.uLeaf = { value: LEAF }; s.uniforms.uL = { value: leaf }; s.uniforms.uB = { value: br }; s.uniforms.uGr = { value: GRAIN }; s.uniforms.uRD = RD; s.uniforms.uRR = RR; s.uniforms.uG = { value: new T.Vector4(...grid) };
    s.vertexShader = LITV + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvWP=(modelMatrix*vec4(transformed,1.)).xyz;light(normalize(transformedNormal),normalize(-mvPosition.xyz));');
    s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_fragment>', '').replace('#include <lights_fragment_begin>', `float sh=1.;
#if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS>0
if(receiveShadow){DirectionalLightShadow d=directionalLightShadows[0];sh=getShadow(directionalShadowMap[0],d.shadowMapSize,d.shadowIntensity,d.shadowBias,d.shadowRadius,vDirectionalShadowCoord[0]);}
#endif
vec3 lk=directionalLights[0].color*sh,lr=directionalLights[1].color;reflectedLight.directDiffuse=diffuseColor.rgb*(lk*vLa.x+lr*vLa.y);reflectedLight.indirectDiffuse=diffuseColor.rgb*vLa.z;reflectedLight.directSpecular=lk*vLb.x+lr*vLb.y;reflectedLight.indirectSpecular=vec3(vLa.w);`).replace('#include <lights_fragment_maps>', '').replace('#include <lights_fragment_end>', '');
    s.fragmentShader = 'varying vec3 vWP;uniform sampler2D uLeaf;uniform float uT,uL,uB;uniform vec4 uG;uniform sampler2D uGr;varying vec4 vLa;varying vec2 vLb;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      ${o.transparent ? 'if(diffuseColor.a<.004)discard;' : ''}vec2 q=vWP.xy+vec2(0.,-vWP.z*.8);if(uG.a>0.){vec2 g=abs(fract(vec2(vWP.x+.45,vWP.y-vWP.z)/.9)-.5)*.9,fw=fwidth(vec2(vWP.x,vWP.y-vWP.z));vec2 ln=smoothstep(.45-.014-fw,vec2(.45)-.006,g);diffuseColor.rgb=mix(diffuseColor.rgb,uG.rgb,max(ln.x,ln.y)*uG.a);}float pl=texture2D(uGr,q*.1).r*.65+texture2D(uGr,q*.62).g*.35;diffuseColor.rgb*=(.86+.26*pl)*uB;
      vec2 lu=vec2(q.x*.062+.02*sin(uT*.35+q.y*.12),q.y*.068+.014*cos(uT*.28))+vec2(.18,.2);float lf=texture2D(uLeaf,lu).r;diffuseColor.rgb*=mix(1.,.5,smoothstep(.12,.85,lf)*uL);`);
  };
  m.customProgramCacheKey = () => o.transparent ? 'word' : 'wall'; return m;
}
const CYC = (() => { const P = [40, 30, 24, 19, 15, 12, 10, 8, 6.5, 5, 3.8, 2.7, 1.7, .7, -.3, -1.2, -2, -2.6].map(z => [z, 0]); for (let i = 1; i <= 16; i++) { const a = i / 16 * PI / 2; P.push([-2.6 - 2 * sin(a), 2 - 2 * cos(a)]) } for (const y of [2.6, 3.3, 4, 5, 6, 7.2, 9, 12, 18, 34]) P.push([-4.6, y]); const X = []; for (let i = -18; i <= 18; i++) X.push(Math.sign(i) * (abs(i) <= 12 ? abs(i) : 12 + (abs(i) - 12) ** 2 * 1.34)); const n = X.length, p = [], nn = [], x = []; P.forEach(([z, y], i) => { const a = clamp((i - 17) / 16) * PI / 2; X.forEach((u, k) => { p.push(u, y, z); nn.push(0, cos(a), sin(a)); if (i && k) { const q = i * n + k; x.push(q - n - 1, q - n, q - 1, q - n, q, q - 1) } }) }); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nn, 3)); g.setIndex(x); return g })();
const BLOB = tex(128, 128, c => { const g = c.createRadialGradient(64, 64, 4, 64, 64, 64); g.addColorStop(0, 'rgba(0,0,0,.62)'); g.addColorStop(.55, 'rgba(0,0,0,.3)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128) });
const blob = (w, d) => { const m = new T.Mesh(new T.PlaneGeometry(w, d), new T.MeshBasicMaterial({ map: BLOB, transparent: true, depthWrite: false })); m.rotation.x = -PI / 2; m.position.y = .012; return m };

class Set3 {
  constructor(color, { room = true, light = [-5, 8, 7], size = 4.6, leaf = 1 } = {}) {
    this.s = new T.Scene(); this.s.environment = ENV; this.s.environmentIntensity = .62; this.cam = new T.PerspectiveCamera(FOV, 1, .5, 120);
    const l = this.l = new T.DirectionalLight('#fff0d8', 3.1); l.position.set(...light); l.castShadow = true; l.shadow.mapSize.set(phone ? 1024 : 1536, phone ? 1024 : 1536); l.shadow.autoUpdate = false; l.shadow.needsUpdate = true; l.shadow.radius = 5; l.shadow.normalBias = .025; l.shadow.bias = -.0004; Object.assign(l.shadow.camera, { left: -size, right: size, top: size, bottom: -size, near: 1, far: 32 }); this.s.add(l, l.target);
    const r = new T.DirectionalLight('#ffd9b0', .9); r.position.set(6, 3, -2); this.s.add(r);
    if (room) { this.wall = new T.Mesh(CYC, wallMat({ color }, leaf, color == B.colors.sand ? .86 : .74, color == B.colors.sand ? [.12, .28, .75, .75] : [1, .95, .82, .2])); this.wall.receiveShadow = true; this.wall.renderOrder = 1; this.s.add(this.wall) }
  }
  // fit w x h world units; "floor" is where y=0 sits, measured from the top of the screen
  frame(w, h, fl, pitch = .1, x = 0) { const a = W / H, D = max(h / 2 / TF, w / 2 / TF / a), hh = 2 * TF * D, cy = (fl - .5) * hh; Object.assign(this, { D, hh, ww: hh * a, cx: x, cy, pitch }); this.aim(0, 0) }
  aim(mx, my, o = 0) { const c = this.cam, z = 1 + .1 * abs(o); c.aspect = W / H; c.position.set(this.cx + mx * .35, this.cy + sin(this.pitch) * this.D + my * .15 + o * .9, cos(this.pitch) * this.D * z); c.lookAt(this.cx, this.cy + o * .45, 0); c.updateProjectionMatrix(); c.updateMatrixWorld() }
  onZ(nx, ny, z) { const v = new T.Vector3(nx, ny, .5).unproject(this.cam), p = this.cam.position; v.sub(p); return p.clone().addScaledVector(v, (z - p.z) / v.z) }
}
// giant words, painted on the wall
function wordTex(c, s, color) { const x = c.getContext('2d'), w = c.width, h = c.height; x.clearRect(0, 0, w, h); x.font = '400px Display'; const m = x.measureText(s), a = m.actualBoundingBoxAscent, d = m.actualBoundingBoxDescent, l = m.actualBoundingBoxLeft, tw = m.actualBoundingBoxRight + l; x.save(); x.scale((w - 8) / tw, (h - 8) / (a + d)); x.fillStyle = color; x.fillText(s, l + 2, a + 2); x.restore(); return tw / (a + d) }
const words = new Map();
function wordPlane(color, w = 2048, h = 700) { const get = (s, k) => { const id = s + k + w; if (!words.has(id)) { const c = document.createElement('canvas'); c.width = w; c.height = h; const ratio = wordTex(c, s, k), t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = false; t.minFilter = T.LinearFilter; R.initTexture(t); words.set(id, { t, ratio }) } return words.get(id) }; const m = new T.Mesh(new T.PlaneGeometry(1, 1, 12, 6), wallMat({ map: get(' ', color).t, transparent: true }, .9, .86)); m.receiveShadow = true; m.ready = (s, k = color) => { get(s, k) }; m.set = (s, k = color) => { const g = get(s, k); m.ratio = g.ratio; m.material.map = g.t }; return m }
function placeWord(S, m, z, t, b, l, r, stretch = 1.9) { const A = S.onZ(l * 2 - 1, 1 - t * 2, z), C = S.onZ(r * 2 - 1, 1 - b * 2, z), w = C.x - A.x; let h = A.y - C.y; const nat = w / m.ratio; let ww = w; if (h > nat * stretch) h = nat * stretch; if (h < nat * .72) ww = h * m.ratio / .72; m.scale.set(ww, h, 1); m.position.set((A.x + C.x) / 2, up ? (A.y + C.y) / 2 : A.y - h / 2, z) }

/* ================= pictures of every dish, taken from the 3D models ================= */
const pic = {};
function shoot(id, group) {
  const S = shoot.s ??= (() => { const s = new Set3('#fff', { room: false, size: 3.6 }); return s })(), f = group || foodOf(id), flat = f.userData.flat, N = 680;
  const piv = new T.Group(); piv.add(f); S.s.add(piv); if (!flat) f.rotation.y += .15; const b = new T.Box3().setFromObject(piv), c = b.getCenter(new T.Vector3()), z = b.getSize(new T.Vector3());
  const pi = flat ? (id == 'slice' ? 1.0 : 1.15) : .2, h = z.y * cos(pi) + z.z * sin(pi), D = max(h, z.x) * .54 / TF + z.z * .35; S.cam.aspect = 1; S.cam.position.set(c.x, c.y + sin(pi) * D, c.z + cos(pi) * D); S.cam.lookAt(c); S.cam.updateProjectionMatrix();
  R.setPixelRatio(1); R.setSize(N, N, false); R.setScissorTest(false); R.setViewport(0, 0, N, N); R.clear(); R.render(S.s, S.cam); S.s.remove(piv);
  const a0 = document.createElement('canvas'); a0.width = a0.height = N; const ax = a0.getContext('2d', { willReadFrequently: true }); ax.drawImage(R.domElement, 0, 0); const px = ax.getImageData(0, 0, N, N).data; let l = N, r0 = 0, tp = N, bt = 0; for (let y = 0; y < N; y += 2) for (let x = 0; x < N; x += 2) if (px[(y * N + x) * 4 + 3] > 20) { l = min(l, x); r0 = max(r0, x); tp = min(tp, y); bt = max(bt, y) } const sz = max(r0 - l, bt - tp) + 14, k = document.createElement('canvas'); k.width = k.height = 512; k.getContext('2d').drawImage(a0, (l + r0) / 2 - sz / 2, (tp + bt) / 2 - sz / 2, sz, sz, 0, 0, 512, 512); pic[id] = { c: k, u: '', m: (1 - (bt - tp) / sz) / 2, w: (r0 - l) / sz }; return new Promise(r => k.toBlob(q => { pic[id].u = URL.createObjectURL(q); r() }));
}
async function cutout(id) { const im = new Image(); im.src = B.items[id].photo; try { await im.decode() } catch { return shoot(id) } const k = document.createElement('canvas'), N = 640; k.width = k.height = N; const s = N / max(im.width, im.height); k.getContext('2d').drawImage(im, (N - im.width * s) / 2, (N - im.height * s) / 2, im.width * s, im.height * s); pic[id] = { c: k, u: im.src, m: (1 - im.height * s / N) / 2, w: im.width * s / N } }
function comboGroup(c) { const G = new T.Group(); [...c.items, ...(c.extra || [])].forEach((id, i) => { const [x, z, s, r] = c.place[i]; G.add(stand(id, x, z, s, r)) }); return G }
function stand(id, x, z, s, r) { const o = new T.Group(), f = foodOf(id), u = f.userData; f.scale.setScalar(s); if (u.flat) { f.rotation.x = 1.22; f.position.y = 2.1 * s * sin(1.22) } else f.rotation.y = r; const b = blob(u.size.x * s * 1.35, (u.flat ? 1.2 : u.size.z) * s * 1.35); b.position.z = .1; o.add(f, b); o.position.set(x, 0, z); o.food = f; o.blob = b; return o }

/* ================= the order, shared by every section ================= */
let cart = [], packing = false;
const totals = () => cart.reduce((a, l) => { a.n += l.q; a.p += get(l.id).price * l.q; return a }, { n: 0, p: 0 });
function choose(id, from) { const it = B.items[id], d = $('#pick'); $('#pickT').textContent = it.name; $('#pickB').innerHTML = it.opts.map((o, i) => `<button class="btn" data-i="${i}">${esc(o[0])}<b>${B.currency}${o[1]}</b></button>`).join(''); $('#pickB').onclick = e => { const b = e.target.closest('button'); if (b) { d.hidden = true; add(id + '|' + b.dataset.i, from) } }; const r = from?.getBoundingClientRect?.(); if (r) from = { getBoundingClientRect: () => r }; d.hidden = false; $('#pickB').firstChild.focus({ preventScroll: true }) }
$('#pick').onclick = e => { if (e.target.id == 'pick' || e.target.id == 'pickX') $('#pick').hidden = true };
function add(id, from) {
  if (B.items[id]?.opts) return choose(id, from); if (packing) resetOrder(); const l = cart.find(l => l.id == id); l ? l.q++ : cart.push({ id, q: 1 }); showCart(); Menu.stamp(base(id)); thud(140); $('#live').textContent = get(id).name + ' added';
  const src = (pic[id] || pic[get(id).foods[0]])?.u; if (!src || still) return swing(); const r = from?.getBoundingClientRect?.() || { left: W / 2 - 55, top: H / 2, width: 110, height: 110 }, t = $('#cart').getBoundingClientRect(), im = new Image(); im.src = src; im.className = 'fly'; im.alt = ''; document.body.append(im);
  const x0 = r.left + r.width / 2 - 55, y0 = r.top + r.height / 2 - 55, x1 = t.left + t.width / 2 - 55, y1 = t.top - 30; tween(.7, k => { im.style.transform = `translate(${mix(x0, x1, k)}px,${mix(y0, y1, k) - sin(k * PI) * 90}px) scale(${1.2 - k * .9}) rotate(${k * 300}deg)` }, sm).then(() => { im.remove(); swing() });
}
function swing() { const c = $('#cart'); c.classList.remove('sw'); c.offsetWidth; c.classList.add('sw') }
function showCart() {
  const t = totals(); $('#cN').textContent = t.p ? B.currency + num(t.p) : 'Order'; $('#hand').style.transform = `rotate(${min(330, t.p / 3000 * 330)}deg)`;
  $('#sU').innerHTML = cart.length ? cart.map((l, i) => { const o = get(l.id); return `<li><img src="${(pic[l.id] || pic[o.foods[0]]).u}" alt=""><span>${esc(o.name)}</span><span class="q"><button type="button" data-d="-1" data-n="${i}" aria-label="One less ${esc(o.name)}">−</button>${l.q}<button type="button" data-d="1" data-n="${i}" aria-label="One more ${esc(o.name)}">+</button></span><b>${B.currency}${num(o.price * l.q)}</b></li>` }).join('') : '<li style="display:block;padding:18px 0">Nothing here yet. Tap something tasty first.</li>';
  $('#sG').textContent = t.n + (t.n == 1 ? ' thing' : ' things'); $('#sP').innerHTML = money(t.p); $('#fGo').textContent = t.p ? `Place order, ${B.currency}${num(t.p)}` : 'Place order'; save();
}
$('#sU').onclick = e => { const b = e.target.closest('button'); if (!b) return; const l = cart[b.dataset.n]; l.q += +b.dataset.d; if (l.q < 1) cart.splice(b.dataset.n, 1); showCart(); B.menu.forEach((m, i) => Menu.pg?.['R' + i].draw()); thud(200, .08) };

/* ================= 1. combos ================= */
const ink = B.colors.ink, cream = B.colors.cream;
const tabs = (el, names, go, arrows) => { el.innerHTML = (arrows ? '<button class="ar" aria-label="Back">←</button>' : '') + names.map((n, i) => `<button data-i="${i}">${esc(n)}</button>`).join('') + (arrows ? '<button class="ar" aria-label="Next">→</button>' : ''); el.onclick = e => { const b = e.target.closest('button'); if (b) go(b.dataset.i ? +b.dataset.i : b == el.firstChild ? 'p' : 'n') }; return i => el.querySelectorAll('[data-i]').forEach((b, j) => b.setAttribute('aria-current', i == j)) };
const Combos = {
  live() { if (tweens.size || abs(this.dx) > .5) return 2; const a = sin(clock * .5) * .07; if (abs(a - (this.sa ?? 9)) < .012) return 0; this.sa = a; return 1 },
  id: 'combos', hold: .15, i: 0, tone: 'cream',
  build() {
    const S = this.S = new Set3(col(B.combos[0].color)); this.word = wordPlane('#ffe2b4', phone ? 1024 : 2048, phone ? 512 : 700); S.s.add(this.word); this.sets = {}; this.mark = tabs($('#cT'), B.combos.map(c => c.tab), i => this.go(i), 1); $('#cA').onclick = e => add(B.combos[this.i].id, $('#cA')); this.show(0, 0);
  },
  wc: c => c.color == 'sky' ? B.colors.blue : c.color == 'yellow' ? '#fff6e2' : '#ffe9bd',
  set(i) { return this.sets[i] ??= (() => { const g = comboGroup(B.combos[i]); g.children.forEach((o, j) => o.home = B.combos[i].place[j]); this.lay(g); return g })() },
  lay(g) { g.children.forEach(o => { const [x, z, s] = o.home, k = up ? .62 : 1; o.position.x = x * k; o.position.z = up ? z * 1.25 : z; o.scale.setScalar(up ? .88 : 1) }) },
  layout() { const S = this.S; up ? S.frame(4.7, 6, .64, .13) : S.frame(8.6, 5.7, .76, .09); this.fit(); Object.values(this.sets).forEach(g => this.lay(g)) },
  fit() { up ? placeWord(this.S, this.word, -4.3, .15, .5, .05, .95, 2.6) : placeWord(this.S, this.word, -4.3, .125, .54, .065, .935, 1.7) },
  go(i) { const n = B.combos.length, d = i == 'p' ? -1 : i == 'n' ? 1 : i > this.i ? 1 : -1; if (i == 'p') i = (this.i + n - 1) % n; if (i == 'n') i = (this.i + 1) % n; if (i != this.i) this.show(i, d) },
  show(i, d) {
    const c = B.combos[i], o = get(c.id), S = this.S, old = this.cur, g = this.set(i); this.i = i; this.cur = g; this.mark(i); $('#cG').textContent = c.name; $('#cL').textContent = c.line; $('#cP').innerHTML = money(c.price);
    const a = S.wall.material.color, f = a.clone(), t = new T.Color(col(c.color)); tween(.7, k => a.lerpColors(f, t, k), outC); const wc = this.wc(c);
    if (old && old != g) { const tk = old.tk = {}; tween(.6, k => { if (old.tk == tk) old.position.x = -d * k * 12 }, x => x * x * x).then(() => { if (old.tk == tk && this.cur != old) S.s.remove(old) }) }
    if (d) { const wd = this.word, y = wd.position.y; tween(.34, k => { wd.position.x = -d * k * 16 }, inQ).then(() => { wd.set(c.word, wc); this.fit(); const x = wd.position.x; tween(.85, k => { wd.position.x = x + d * (1 - k) * 14 }, x => 1 - (1 - x) ** 4) }) } else this.word.set(c.word, wc);
    g.tk = {}; g.position.x = 0; S.s.add(g); g.children.forEach((q, j) => { const y0 = q.food.userData.flat ? 2.1 * q.food.scale.x * sin(1.22) : 0; q.food.position.y = y0 + 9; q.blob.material.opacity = 0; tween(.62, k => { q.food.position.y = y0 + 9 * (1 - k); q.blob.material.opacity = clamp(k); if (k > .99 && !q.hit) { q.hit = 1; thud(70 + j * 14, .18, .4) } }, land, (d ? .3 : .1) + j * .09).then(() => { q.hit = 0; q.food.position.y = y0 }) });
  },
  tick(dt, t) { this.cur.children.forEach((q, j) => { if (!q.food.userData.flat) q.food.rotation.y = q.home[3] + sin(t * .5 + j) * .07 + this.dx * .003; else q.food.children && (q.food.rotation.z = 0) }) },
  dx: 0, drag(dx) { this.dx = damp(this.dx, dx, 30, .016) }, up(dx) { this.dx = 0; if (abs(dx) > 45) this.go(dx < 0 ? 'n' : 'p') }
};

/* ================= 2. the burger that builds itself ================= */
const Burger = {
  live() { return this.L.some(l => l.v || l.position.y > 6 && l.visible) || abs(this.sv) > .02 ? 2 : 1 },
  id: 'burger', hold: 3.4, tone: 'ink', n: -1, g: 0,
  build() {
    const S = this.S = new Set3(B.colors.sand), b = B.build; this.word = wordPlane(B.colors.blue, phone ? 768 : 1024, phone ? 320 : 426); this.word.set('0/9'); S.s.add(this.word); this.G = new T.Group(); S.s.add(this.G, this.bl = blob(3.4, 3.2));
    this.L = burgerLayers(B.items[b.item].look.burger); this.L.forEach(l => { l.position.y = 12; l.v = 0; l.visible = false; this.G.add(l) });
    $('#bH').textContent = b.title; $('#bA').textContent = b.button; $('#bA').onclick = () => add(b.item, $('#bA')); $('#bP').innerHTML = money(B.items[b.item].price);
    $('#bO').innerHTML = [...b.layers].reverse().map(l => `<li><span>${esc(l[0])}</span><span>★</span></li>`).join(''); this.li = [...$('#bO').children].reverse(); this.sq = 0; this.sv = 0;
  },
  layout() { up ? this.S.frame(3.5, 5, .6, .1) : this.S.frame(7.6, 4.3, .8, .08); this.fit() },
  fit() { up ? placeWord(this.S, this.word, -4.3, .14, .4, .06, .94, 1.3) : placeWord(this.S, this.word, -4.3, .14, .6, .06, .78, 1.1) },
  tick(dt, t, p) {
    const N = this.L.length, n = clamp(1 + floor(p * 1.12 * N), 1, N), D = B.build.layers;
    if (n != this.n) { this.n = n; const d = D[n - 1]; $('#bL').innerHTML = `<b>${esc(d[0])}.</b> ${esc(d[1])}`; this.word.set(n + '/' + N); this.fit(); this.li.forEach((l, i) => { l.classList.toggle('in', i < n); l.classList.toggle('now', i == n - 1) }); $('#bB').classList.toggle('in', n == N) }
    this.L.forEach((l, i) => { const y = l.userData.y; if (i < n) { l.visible = true; if (l.position.y > y) { l.v += 46 * dt; l.position.y -= l.v * dt; if (l.position.y <= y) { l.position.y = y; if (l.v > 2) { this.sv -= 1.5; thud(60 + i * 6, .2, .5) } l.v = 0 } } else l.position.y = y } else if (l.visible) { l.v = 0; l.position.y += dt * 22; if (l.position.y > 7) { l.visible = false; l.position.y = 5.5 } } });
    this.sv += (-this.sq * 260 - this.sv * 13) * dt; this.sq = clamp(this.sq + this.sv * dt, -.12, .08); this.G.scale.set(1 - this.sq * .5, 1 + this.sq, 1 - this.sq * .5); this.G.rotation.y = .3 + t * .12 + this.r0;
  }, r0: 0, drag(dx, d) { this.r0 += d * .008 }
};

/* ================= 3. the menu book ================= */
const PW = 2.3, PH = 3.2;
const Menu = {
  live() { const m = this.sh.some((q, j) => q.a > 0 && q.a < 1) || this.heroes.some(o => o.visible && o.k < .98); return m ? 2 : 1 },
  id: 'menu', get hold() { return up ? 7 : 5 }, tone: 'cream', sp: 0,
  build() {
    const S = this.S = new Set3('#000', { room: false, light: [-4, 9, -3], size: 5 }); S.s.environmentIntensity = .7;
    const tb = new T.Mesh(new T.PlaneGeometry(26, 26, 26, 26), wallMat({ color: B.colors.blue, roughness: 1 }, .8, .55)); tb.rotation.x = -PI / 2; tb.receiveShadow = true; tb.renderOrder = 1; S.s.add(tb);
    this.props = [['animal', -3.95, -.75, 1.05, 1.2], ['juicy', 3.75, -1.2, .95, 0], ['cup', 3.55, 1.2, .95, -.5], ['french', -3.75, 1.5, .85, -.5]].map(([id, x, z, s, r]) => { const f = foodOf(id), o = new T.Group(); f.scale.setScalar(s); if (id == 'cup') { f.rotation.set(-PI / 2, 0, 0); f.position.set(0, .42 * s, .8 * s) } o.add(f); o.rotation.y = r; o.position.set(x, 0, z); S.s.add(o); return o });
    this.book = new T.Group(); S.s.add(this.book); const n = B.menu.length, cov = new T.Mesh(new T.BoxGeometry(PW + .08, .05, PH + .14), new T.MeshStandardMaterial({ color: B.colors.yellow, roughness: .5 })); cov.position.set(PW / 2, .025, 0); cov.castShadow = cov.receiveShadow = true; this.book.add(cov);
    this.pg = {}; const pageTex = (k, f) => { const c = document.createElement('canvas'); c.width = 768; c.height = 1068; const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return this.pg[k] = { c, t, draw: () => { f(c.getContext('2d'), 768, 1068); t.needsUpdate = true } } };
    pageTex('cover', (c, w, h) => { c.fillStyle = B.colors.blue; c.fillRect(0, 0, w, h); c.strokeStyle = B.colors.yellow; c.lineWidth = 8; c.strokeRect(34, 34, w - 68, h - 68); drawLogo(c, w / 2, h * .4, 470, cream); c.fillStyle = cream; c.textAlign = 'center'; c.font = '64px Display'; c.fillText('THE MENU', w / 2, h * .72); c.font = '700 32px Body'; c.fillText('Scroll to open', w / 2, h * .79) });
    B.menu.forEach((m, i) => { pageTex('L' + i, (c, w, h) => this.left(c, w, h, m)); pageTex('R' + i, (c, w, h) => this.right(c, w, h, m, i)) }); Object.values(this.pg).forEach(p => p.draw());
    const idx = [], uvA = [], uvB = [], X = 22; for (let i = 0; i <= X; i++) for (const j of [0, 1]) { uvA.push(i / X, 1 - j); uvB.push(1 - i / X, 1 - j) } for (let i = 0; i < X; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3) }
    this.sh = B.menu.map((m, k) => { const pos = new T.BufferAttribute(new Float32Array((X + 1) * 6), 3), mk = (uv, id, side) => { const g = new T.BufferGeometry(); g.setAttribute('position', pos); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(pos.array.length), 3)); const q = new T.Mesh(g, wallMat({ map: this.pg[id].t, side, roughness: .95, shadowSide: T.DoubleSide }, .55, .84)); q.receiveShadow = q.castShadow = true; q.frustumCulled = false; g.boundingSphere = new T.Sphere(new T.Vector3(), 5); this.book.add(q); return q }; return { pos, X, f: mk(uvA, k ? 'R' + (k - 1) : 'cover', T.FrontSide), b: mk(uvB, 'L' + k, T.BackSide), a: -1 } });
    const last = this.last = new T.Mesh(new T.PlaneGeometry(PW, PH, 10, 10), wallMat({ map: this.pg['R' + (n - 1)].t, roughness: .95 }, .55, .84)); last.rotation.x = -PI / 2; last.position.set(PW / 2, .055, 0); last.receiveShadow = true; this.book.add(last);
    this.heroes = B.menu.map(m => { const o = new T.Group(), f = foodOf(m.hero), u = f.userData, s = 1.65 / max(u.size.x, u.flat ? 0 : u.size.y); f.scale.setScalar(s); if (!u.flat) { f.rotation.x = -PI / 2 + .42; f.position.z = u.size.y * s * .5 } else f.position.y = .1; o.add(f); o.position.set(-PW / 2, .5, .3); o.scale.setScalar(.001); o.k = 0; this.book.add(o); return o });
    this.mark = tabs($('#mT'), B.menu.map(m => m.title), i => { const c = this.cur | 0; goTo(this, (clamp(i == 'p' ? c - 1 : i == 'n' ? c + 1 : i, 0, n - 1) + (up ? .95 : .75)) / n) }, 1); this.ray = new T.Raycaster();
  },
  left(c, w, h, m) {
    c.fillStyle = col(m.color); c.fillRect(0, 0, w, h); const dark = m.color == 'sky' || m.color == 'yellow'; c.save(); c.translate(w / 2, h * .57); c.fillStyle = cream; c.globalAlpha = .92; c.beginPath(); for (let i = 0; i < 44; i++) { const r = i % 2 ? 268 : 326, a = i / 44 * PI * 2; c.lineTo(cos(a) * r, sin(a) * r) } c.fill(); c.restore();
    c.fillStyle = dark ? ink : cream; c.textAlign = 'center'; const mt = m.title.toUpperCase(); c.font = '170px Display'; const k = min(1, (w - 90) / c.measureText(mt).width); c.font = 170 * k + 'px Display'; c.fillText(mt, w / 2, 190); c.font = '700 34px Body'; c.fillText(m.line, w / 2, h - 62); this.gut(c, w, h, 1)
  },
  gut(c, w, h, r) { const g = c.createLinearGradient(r ? w : 0, 0, r ? w - 110 : 110, 0); g.addColorStop(0, 'rgba(50,10,0,.36)'); g.addColorStop(1, 'rgba(50,10,0,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h) },
  right(c, w, h, m, i) {
    c.fillStyle = '#fffdf6'; c.fillRect(0, 0, w, h); c.strokeStyle = B.colors.blue; c.lineWidth = 5; c.beginPath(); c.roundRect(20, 20, w - 40, h - 40, 22); c.stroke(); c.strokeStyle = B.colors.yellow; c.lineWidth = 3; c.beginPath(); c.roundRect(30, 30, w - 60, h - 60, 16); c.stroke();
    c.fillStyle = ink; c.textAlign = 'left'; c.font = '700 26px Body'; c.fillText('Tap a dish to add it', 58, 86); c.fillStyle = B.colors.red; starPath(c, w - 74, 76, 22); c.fill(); const n = m.list.length, R = this.row(n), big = n < 7;
    m.list.forEach((id, j) => {
      const o = get(id), y = 112 + j * R, T0 = min(R - 12, 168); c.strokeStyle = 'rgba(11,29,94,.18)'; c.lineWidth = 2; c.beginPath(); c.moveTo(54, y); c.lineTo(w - 54, y); c.stroke(); c.drawImage(pic[id].c, 52, y + (R - T0) / 2, T0, T0); const x = 70 + T0, t = big ? y + R / 2 - 18 : y + R / 2 + 11;
      c.strokeStyle = c.fillStyle = o.veg ? B.colors.green : '#a8330f'; c.lineWidth = 3; c.strokeRect(x, t - 21, 20, 20); c.beginPath(); c.arc(x + 10, t - 11, 5.500, 0, 7); c.fill(); c.fillStyle = ink; c.textAlign = 'left'; c.font = '800 31px Body'; const tw = min(c.measureText(o.name).width, 380); c.fillText(o.name, x + 30, t, 380);
      if (o.tag && big) { c.font = '700 18px Body'; const g = c.measureText(o.tag).width + 18; if (x + 42 + tw + g < w - 170) { c.fillStyle = B.colors.blue; c.fillRect(x + 42 + tw, t - 23, g, 26); c.fillStyle = '#fff'; c.fillText(o.tag, x + 51 + tw, t - 4) } }
      if (big) { c.fillStyle = ink; c.font = '600 23px Body'; let ln = '', yy = t + 33; for (const q of o.desc.split(' ')) { if (c.measureText(ln + q).width > w - x - 175) { c.fillText(ln, x, yy); ln = ''; yy += 28 } ln += q + ' ' } c.fillText(ln, x, yy); c.globalAlpha = 1 }
      c.fillStyle = ink; c.textAlign = 'right'; c.font = '37px Display'; const pt = num(o.price); c.fillText(pt, w - 56, t + 4); const pw = c.measureText(pt).width; c.font = '800 31px Body'; c.fillText(B.currency, w - 59 - pw, t); if (o.opts && o.opts[1][1] != o.opts[0][1]) { c.font = '600 20px Body'; c.fillText(`Double ${B.currency}${o.opts[1][1]}`, w - 56, t + 34) }
      const k = cart.reduce((a, l) => a + (base(l.id) == id ? l.q : 0), 0); if (k) { c.save(); c.translate(w - 146, y + R / 2 + (big ? 32 : 0)); c.rotate(-.1); c.globalAlpha = .94; c.fillStyle = '#fffdf6'; c.strokeStyle = B.colors.red; c.lineWidth = 5; c.beginPath(); c.roundRect(-92, -27, 184, 54, 10); c.fill(); c.stroke(); c.fillStyle = B.colors.red; c.textAlign = 'center'; c.font = '31px Display'; c.fillText(k > 1 ? `ADDED x${k}` : 'ADDED', 0, 13); c.restore() }
    }); this.gut(c, w, h, 0)
  },
  row(n) { return 912 / max(n, 4) },
  stamp(id) { B.menu.forEach((m, i) => { if (m.list.includes(id)) this.pg?.['R' + i].draw() }) },
  layout() { },
  bend(s, a, lift) { const { pos, X } = s, th = a * PI, k = sin(th) * 1.0; let x = 0, y = 0; for (let i = 0; i <= X; i++) { const d = i / X, an = clamp(th + k * (.5 - d) * 1.5, 0, PI); if (i) { x += cos(an) * PW / X; y += sin(an) * PW / X } for (const j of [0, 1]) pos.setXYZ(i * 2 + j, x, .058 + lift + y, (j - .5) * PH) } pos.needsUpdate = true; const N = s.f.geometry; for (let i = 0; i <= X; i++) { const q = min(i, X - 1) * 2, dx = pos.getX(q + 2) - pos.getX(q), dy = pos.getY(q + 2) - pos.getY(q), l = Math.hypot(dx, dy) || 1; for (const j of [0, 1]) { N.attributes.normal.setXYZ(i * 2 + j, -dy / l, dx / l, 0); s.b.geometry.attributes.normal.setXYZ(i * 2 + j, -dy / l, dx / l, 0) } } N.attributes.normal.needsUpdate = s.b.geometry.attributes.normal.needsUpdate = true },
  tick(dt, t, p) {
    const n = B.menu.length, s = p * n, S = this.S; this.sh.forEach((q, j) => { const a = sm(clamp((s - j) / .5)); if (abs(a - q.a) > 1e-4) { q.a = a; this.bend(q, a, a > .5 ? j * .006 : (n - j) * .006) } });
    const i = clamp(floor(s - .28), -1, n - 1); if (i != this.cur) { this.cur = i; this.mark(i); if (i >= 0) thud(260, .1, .15) }
    this.heroes.forEach((o, j) => { const on = s > j + .42 && s < j + 1.08; o.k = damp(o.k, on ? 1 : 0, on ? 7 : 16, dt); const q = max(.001, on ? outBack(o.k) : o.k); o.scale.setScalar(q); o.visible = q > .01; const f = o.children[0]; f.userData.flat ? f.rotation.y = t * .25 : f.rotation.z = sin(t * .9) * .05 });
    const op = sm(clamp(s / .5)), wv = p >= .99 ? 1 : sm(clamp((s - floor(s) - .66) / .14)), pan = up ? (s < .5 ? mix(PW / 2, -PW / 2, op) : mix(-PW / 2, PW / 2, s % 1 < .5 && s % 1 > 0 && s > .9 ? 1 - sm(clamp((s % 1) / .4)) : wv)) : mix(PW / 2, 0, op); this.px = this.px === undefined ? pan : damp(this.px, pan, 9, dt);
    this.hint = up ? pan > 0 && s > .5 : s > .5; const wantH = up ? 4.5 : 4.15, D = max(wantH / 2 / TF, (up ? 2.62 : 5.6) / 2 / TF / (W / H)), til = .2, c = S.cam, z0 = up ? .02 : .08; c.aspect = W / H; c.position.set(this.px + mouse.x * .15, cos(til) * D, sin(til) * D + z0); c.lookAt(this.px, 0, z0); c.updateProjectionMatrix(); c.updateMatrixWorld();
  },
  ownCam: true,
  tap(e, y) { const i = this.cur; if (i < 0) return; this.ray.setFromCamera(new T.Vector2(e.clientX / W * 2 - 1, 1 - y / H * 2), this.S.cam); const n = B.menu.length, o = i == n - 1 ? this.last : this.sh[i + 1].f, h = this.ray.intersectObject(o)[0]; if (!h) return; const L = B.menu[i].list, id = L[floor(((1 - h.uv.y) * 1068 - 112) / this.row(L.length))]; if (!id) return; add(id, { getBoundingClientRect: () => ({ left: e.clientX - 40, top: e.clientY - 40, width: 80, height: 80 }) }) }
};

/* ================= 4. the range ================= */
const Range = {
  id: 'range', hold: .2, tone: 'cream', i: 0,
  build() { this.S = new Set3(col(B.range[0].color)); this.S.frame(8, 5, .8); $('#rT').innerHTML = B.range.map((r, i) => `<button role="tab" data-i="${i}">${esc(r.tab)}</button>`).join(''); $('#rT').onclick = e => { const b = e.target.closest('button'); if (b) this.go(+b.dataset.i) }; $('#rG').onclick = e => { const b = e.target.closest('.k'); if (b) add(b.dataset.id, b.querySelector('img')) }; this.fill(); this.mark() },
  mark() { $('#rT').querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-selected', i == this.i)) },
  card(id) { const o = get(id); return `<img src="${pic[id].u}" alt="" draggable="false"><div><h3>${esc(o.name)}</h3><p>${esc(o.desc)}</p><span>${B.currency}${num(o.price)}</span>${o.tag ? `<small>${esc(o.tag)}</small>` : ''}</div><u aria-hidden="true">+</u>` },
  fill() { $('#rG').innerHTML = B.range[this.i].list.map(id => `<button class="k" data-id="${id}">${this.card(id)}</button>`).join('') },
  go(i) { if (i == this.i) return; this.i = i; this.mark(); const a = this.S.wall.material.color, f = a.clone(), t = new T.Color(col(B.range[i].color)); tween(.8, k => a.lerpColors(f, t, k)); [...$('#rG').children].forEach((k, j) => setTimeout(() => { k.classList.add('f'); setTimeout(() => { const id = B.range[i].list[j]; k.dataset.id = id; k.innerHTML = this.card(id); k.classList.remove('f'); thud(220 + j * 20, .06, .2) }, still ? 0 : 320) }, still ? 0 : j * 70)) },
  layout() { this.S.frame(8, 5, .8) }, tick() { }, up(dx) { if (abs(dx) > 60) this.go(clamp(this.i + (dx < 0 ? 1 : -1), 0, B.range.length - 1)) }
};

/* ================= physics for the scale and the footer ================= */
function world(g = -16) { const w = new CANNON.World({ gravity: new CANNON.Vec3(0, g, 0) }); w.allowSleep = true; w.solver.iterations = 8; w.defaultContactMaterial.friction = .55; w.defaultContactMaterial.restitution = .12; return w }
function body(w, id, s, x, y, z) {
  const f = foodOf(id, 1), u = f.userData.size, c = f.userData.box.getCenter(new T.Vector3()).multiplyScalar(-s), o = new T.Group(); f.scale.setScalar(s); f.position.copy(c); o.add(f); let sh; const L = B.items[id]?.look;
  if (typeof L == 'string' && (L.startsWith('fries') || L.startsWith('dog'))) sh = new CANNON.Box(new CANNON.Vec3(u.x * s * .42, u.y * s * .47, u.z * s * .45)); else sh = new CANNON.Cylinder(u.x * s * .47, u.x * s * (typeof L == 'string' || id == 'cup' ? .36 : .45), u.y * s * .97, 12);
  const b = new CANNON.Body({ mass: 1, shape: sh, position: new CANNON.Vec3(x, y, z), linearDamping: .05, angularDamping: .35, sleepSpeedLimit: .25, sleepTimeLimit: .5 }); b.o = o; b.id2 = id; w.addBody(b); b.addEventListener('collide', e => { const v = abs(e.contact.getImpactVelocityAlongNormal()); if (v > 3) thud(80 + Math.random() * 50, .12, min(.4, v * .04)) }); return b;
}
const sync = b => { b.o.position.copy(b.interpolatedPosition); b.o.quaternion.copy(b.interpolatedQuaternion) };

/* ================= 5. the scale ================= */
const Tray = {
  live() { return this.bs.some(b => b.sleepState != 2) || abs(this.dv) > .002 ? 2 : 0 },
  id: 'tray', hold: .2, tone: 'ink', list: [], bs: [], dip: 0, dv: 0, nd: 0, nv: 0,
  build() {
    const S = this.S = new Set3(B.colors.yellow), G = this.G = new T.Group(); S.s.add(G); const nr = new T.MeshStandardMaterial({ color: B.colors.red, roughness: .4 }), red = new T.MeshPhysicalMaterial({ color: B.colors.blue, roughness: .32, clearcoat: .8, clearcoatRoughness: .2 }), sh = new T.Shape(), r = .18; [[-1.12, 0], [1.12, 0], [.86, 1.75], [-.86, 1.75]].forEach(([x, y], i, a) => { const p = a[(i + 3) % 4], n = a[(i + 1) % 4], u = (A, C) => { const l = Math.hypot(C[0] - A[0], C[1] - A[1]); return [A[0] + (C[0] - A[0]) / l * r, A[1] + (C[1] - A[1]) / l * r] }, q = u([x, y], p), e = u([x, y], n); i ? sh.lineTo(...q) : sh.moveTo(...q); sh.quadraticCurveTo(x, y, ...e) });
    const bg = new T.ExtrudeGeometry(sh, { depth: 1.1, bevelSize: .1, bevelThickness: .1, bevelSegments: 5, curveSegments: 10 }), bd = new T.Mesh(bg, red); bd.position.set(0, .22, -.62); const ft = new T.Mesh(new T.CylinderGeometry(1.35, 1.42, .16, 48), red); ft.scale.z = .68; ft.position.y = .08; G.add(bd, ft);
    const face = tex(768, 768, (c, w) => { c.translate(384, 384); c.fillStyle = '#fbf0d9'; c.beginPath(); c.arc(0, 0, 384, 0, 7); c.fill(); c.fillStyle = c.strokeStyle = ink; for (let i = 0; i < 60; i++) { c.save(); c.rotate(i / 60 * PI * 2); c.lineWidth = i % 10 ? 4 : 10; c.beginPath(); c.moveTo(0, -352); c.lineTo(0, i % 10 ? -326 : -304); c.stroke(); c.restore() } c.font = '800 50px Body'; c.textAlign = 'center'; c.textBaseline = 'middle'; ['₹0', '500', '1000', '1500', '2000', '2500'].forEach((s, i) => { const a = i / 6 * PI * 2; c.fillText(s, sin(a) * 236, -cos(a) * 248) }); c.globalAlpha = .9; drawLogo(c, 0, 118, 130, B.colors.blue) });
    const d = new T.Mesh(new T.CircleGeometry(.68, 64), new T.MeshStandardMaterial({ map: face, roughness: .5 })), rim = new T.Mesh(paint(new T.TorusGeometry(.7, .055, 14, 64), '#d9b98a'), MAT.metal); d.position.set(0, 1.02, .625); rim.position.copy(d.position); this.nl = new T.Group(); const nb = new T.Mesh(new T.BoxGeometry(.05, .56, .02), nr); nb.position.y = .2; const hub = new T.Mesh(new T.CylinderGeometry(.07, .07, .04, 24), nr); hub.rotation.x = PI / 2; this.nl.add(nb, hub); this.nl.position.set(0, 1.02, .66); G.add(d, rim, this.nl);
    this.pan = new T.Group(); const pp = [[0, 0], [1.25, .02], [1.62, .2], [1.66, .22], [1.66, .19], [1.28, -.04], [0, -.06]], pl = new T.Mesh(paint(new T.LatheGeometry(pp.map(p => new T.Vector2(...p)), 72), '#d7d5d0'), MAT.metal), st = new T.Mesh(paint(new T.CylinderGeometry(.24, .3, .5, 32), '#b9b7b2'), MAT.metal); st.position.y = -.27; this.pan.add(pl, st); this.pan.traverse(o => { o.castShadow = o.receiveShadow = true }); G.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true }); G.add(this.pan, blob(4.2, 3)); this.py = 2.52;
    const w = this.w = world(); w.addBody(this.pb = new CANNON.Body({ type: CANNON.Body.KINEMATIC, position: new CANNON.Vec3(0, this.py, 0) })); this.pb.addShape(new CANNON.Cylinder(1.4, 1.4, .3, 20), new CANNON.Vec3(0, -.15, 0)); for (let i = 0; i < 14; i++) { const a = i / 14 * PI * 2, q = new CANNON.Quaternion(); q.setFromEuler(0, -a, .55); this.pb.addShape(new CANNON.Box(new CANNON.Vec3(.3, .05, .38)), new CANNON.Vec3(cos(a) * 1.52, .1, sin(a) * 1.52), q) }
    $('#tH').textContent = B.tray.title; $('#tL').textContent = B.tray.line; $('#tG').innerHTML = B.tray.list.map(id => `<button data-id="${id}"><img src="${pic[id].u}" alt="" draggable="false"><span><em style="font-style:normal">${esc(B.items[id].name)}</em><b>${B.currency}${B.items[id].price}</b></span></button>`).join(''); $('#tG').onclick = e => { const b = e.target.closest('button'); if (b) this.drop(b.dataset.id) }; $('#tC').onclick = () => this.clear(); $('#tA').onclick = () => { if (!this.list.length) return; const c = this.match(); let r = [...this.list]; if (c) { c.items.forEach(i => r.splice(r.indexOf(i), 1)); add(c.id, $('#tA')) } r.forEach((i, k) => setTimeout(() => add(B.items[i].opts ? i + '|0' : i, $('#tA')), k * 90)); this.clear() }; this.show();
  },
  match() { return B.combos.filter(c => { const r = [...this.list]; return c.items.every(i => { const k = r.indexOf(i); return k >= 0 && r.splice(k, 1) }) })[0] },
  drop(id) { if (this.list.length >= 14) { $('#tM').textContent = 'The pan is full. Respect.'; return } this.list.push(id); const s = typeof B.items[id].look == 'string' && /fries|dog/.test(B.items[id].look) ? .5 : .56, b = body(this.w, id, s, (Math.random() - .5) * 1.2, 5.6 + Math.random() * .4, (Math.random() - .5) * .9); b.velocity.y = -3; b.quaternion.setFromEuler(0, Math.random() * 6, 0); this.G.add(b.o); this.bs.push(b); this.show() },
  clear() { this.list = []; this.bs.forEach(b => { b.velocity.set((Math.random() - .3) * 7 + 4, 6 + Math.random() * 4, 2); b.collisionResponse = false; b.wakeUp(); b.gone = 1 }); this.show() },
  show() { const p = this.list.reduce((s, i) => s + B.items[i].price, 0), c = this.match(); this.gr = p; $('#tW').innerHTML = money(p); $('#tM').innerHTML = !p ? 'Empty pan, sad needle.' : c ? `<b>That is ${esc(c.name[0].toLowerCase() + c.name.slice(1))}.</b>` : p > 1400 ? 'Bring a friend.' : 'Keep going.'; $('#tP').textContent = this.list.length ? this.list.length + (this.list.length == 1 ? ' item' : ' items') : '' },
  layout() { const S = this.S, G = this.G; if (up) { S.frame(4.6, 9, .6, .1); G.position.set(0, 0, 0); G.scale.setScalar(.76) } else { S.frame(9.4, 5.9, .93, .08); G.position.set(1.15, 0, 0); G.scale.setScalar(1) } S.l.target.position.copy(G.position) },
  tick(dt) { this.w.step(1 / 60, dt, 4); this.dv += ((-min(.16, this.gr / 16000) - this.dip) * 120 - this.dv * 9) * dt; this.dip += this.dv * dt; this.pb.position.y = this.py + this.dip; this.pan.position.y = this.py + this.dip; this.nv += ((this.gr / 3000 * PI * 2 - this.nd) * 60 - this.nv * 6) * dt; this.nd += this.nv * dt; this.nl.rotation.z = -min(this.nd, PI * 3.9);
    this.bs = this.bs.filter(b => { sync(b); if (b.position.y < 1.2 && !b.gone) { b.position.set(0, 5.5, 0); b.velocity.set(0, 0, 0) } if (b.gone && b.position.y < -4) { this.G.remove(b.o); this.w.removeBody(b); return false } return true }) }
};

/* ================= 7. offers: posters that tear ================= */
const Offers = {
  id: 'offers', hold: .2, tone: 'cream', i: 0, clock: 0, flat: true,
  build() { $('#oT').innerHTML = B.posters.map((o, i) => `<button data-i="${i}" aria-label="${esc(B.items[o.item].name)}" style="background:${col(o.color)};color:${o.color == 'yellow' || o.color == 'sky' ? ink : cream}">${i + 1}<i></i></button>`).join(''); $('#oT').onclick = e => { const b = e.target.closest('button'); if (b) this.go(+b.dataset.i, 1) }; $('#oR').onclick = () => this.go(this.i + 1, 1); $('#oA').onclick = () => { add(B.posters[this.i].item, $('#oA')); this.clock = 0 }; this.text(); this.cache = {} },
  text() { const o = B.items[B.posters[this.i].item]; $('#oN').textContent = o.name; $('#oL').textContent = o.desc; $('#oT').querySelectorAll('button').forEach((b, j) => { b.setAttribute('aria-current', j == this.i); b.lastChild.style.width = 0 }) },
  poster(i) {
    const k = document.createElement('canvas'), q = min(dpr, phone ? 1.4 : 1.6), w = k.width = round(W * q), h = k.height = round(H * q), c = k.getContext('2d'), o = B.posters[i], it = B.items[o.item], dk = o.color == 'yellow' || o.color == 'sky', tc = dk ? B.colors.blue : cream; c.fillStyle = col(o.color); c.fillRect(0, 0, w, h); c.save(); c.translate(w * .5, h * (up ? .42 : .45)); for (let j = 0; j < 14; j++) { const a = j / 14 * PI * 2 + .1; c.fillStyle = dk ? 'rgba(255,255,255,.16)' : 'rgba(0,0,0,.12)'; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, w + h, a, a + PI / 14); c.fill() } c.restore();
    const fy = up ? .69 : .76; c.fillStyle = o.floor; c.beginPath(); c.moveTo(0, h * (fy + .02)); c.quadraticCurveTo(w / 2, h * (fy - .02), w, h * (fy + .02)); c.lineTo(w, h); c.lineTo(0, h); c.fill(); { const z = (up ? w / 18 : w / 44); c.save(); c.globalAlpha = .95; checks(c, 0, h * (fy + .02) - z, w, z / 1.0, 2, '#fff6e2'); c.restore() }
    // bent headline
    const tw = round(up ? w * .88 : min(w * .47, h * .95)), th = round(up ? min(h * .29, w * .75) : h * .5), tx = (w - tw) / 2 - (up ? 0 : w * .015), ty = up ? h * .145 : h * .115, m = document.createElement('canvas'); m.width = tw; m.height = th; const x = m.getContext('2d'); const line = (s, y, hh) => { x.font = '300px Display'; const z = x.measureText(s), a = z.actualBoundingBoxAscent, l = z.actualBoundingBoxLeft; x.save(); x.translate(0, y); x.scale(tw / (z.actualBoundingBoxRight + l), hh / a); x.fillText(s, l, a); x.restore() };
    for (const sh of [1, 0]) { x.clearRect(0, 0, tw, th); x.fillStyle = sh ? (dk ? '#fff3d8' : 'rgba(30,2,4,.45)') : tc; line(o.top, 0, th * .485); line(o.bottom, th * .52, th * .48); const st = max(1, round(q)); for (let a = 0; a < tw; a += st) { const u = a / tw * 2 - 1, s = .74 + .26 * (1 - u * u); c.drawImage(m, a, 0, st, th, tx + a + (sh ? 3 * q : 0), ty + (1 - s) * th * .32 + u * u * th * .05 + (sh ? 8 * q : 0), st + .6, th * s) } }
    // food
    const Q = pic[o.item], P = Q.c, wide = Q.m > .12, S = up ? min(w * (wide ? .95 : .8), h * .46) : h * (wide ? .72 : .57), bx = w * .5, by = up ? h * .79 : h * .93; c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(bx, by - S * .03, S * .47, S * .05, 0, 0, 7); c.fill(); c.drawImage(P, bx - S / 2, by - S + Q.m * S, S, S);
    c.fillStyle = B.colors.yellow; if (o.color == 'yellow') c.fillStyle = cream; for (const [a, b, z] of up ? [[.1, .5, .05], [.2, .56, .028]] : [[.1, .33, .05], [.155, .45, .03], [.075, .52, .022]]) { starPath(c, w * a, h * b, z * h * (up ? .7 : 1)); c.fill() } if (it.tag) { c.save(); c.translate(up ? w * .2 : w * .17, up ? h * .7 : h * .68); c.rotate(-.12); c.font = `${up ? w * .055 : h * .042}px Display`; const g = c.measureText(it.tag.toUpperCase()).width, z = up ? w * .055 : h * .042; c.fillStyle = B.colors.red; if (o.color == 'red') c.fillStyle = B.colors.blue; c.beginPath(); c.roundRect(-g / 2 - z * .6, -z * .8, g + z * 1.2, z * 1.7, z * .3); c.fill(); c.fillStyle = cream; c.textAlign = 'center'; c.fillText(it.tag.toUpperCase(), 0, z * .42); c.restore() }
    // price in a hand-drawn ring
    const px = up ? w * .72 : w * .82, py = up ? h * .465 : h * .23, pw = up ? w * .185 : h * .135; c.save(); c.translate(px, py); c.rotate(-.04); c.strokeStyle = c.fillStyle = tc; c.lineWidth = 4 * q; if (up) { c.fillStyle = col(o.color); c.beginPath(); c.ellipse(0, 0, pw, pw * .56, 0, 0, 7); c.fill(); c.fillStyle = tc } c.beginPath(); c.ellipse(0, 0, pw, pw * .56, 0, .3, 6.5); c.stroke(); c.beginPath(); c.ellipse(-pw * .02, pw * .02, pw * 1.05, pw * .6, .03, 2.2, 5.1); c.stroke(); c.textAlign = 'center'; c.font = `${pw * .52}px Display`; const ps = num(it.price), nw = c.measureText(ps).width; c.fillText(ps, pw * .13, pw * .2); c.textAlign = 'right'; c.font = `800 ${pw * .44}px Body`; c.fillText(B.currency, pw * .1 - nw / 2, pw * .17); c.restore(); return k
  },
  get(i) { return this.cache[i] ??= this.poster(i) },
  layout() { this.cache = {}; $('#oS').replaceChildren(this.get(this.i)) },
  go(i, by) {
    const n = B.posters.length; i = (i + n) % n; if (i == this.i || this.busy) return; const old = this.get(this.i), w = old.width, h = old.height, q = w / W, pts = []; for (let y = 0; y <= 26; y++) pts.push([w * .5 + (noise(y * .32, i, 3) * .16 + (y % 2 ? .016 : -.016) * (1 + noise(y, 2, i))) * min(w, h * .9), y / 26 * h]);
    const half = L => { const k = document.createElement('canvas'); k.width = w; k.height = h; const c = k.getContext('2d'), path = o => { c.beginPath(); c.moveTo(L ? 0 : w, 0); pts.forEach(([x, y], j) => c.lineTo(x + o * (1 + .5 * sin(j * 2.3)), y)); c.lineTo(L ? 0 : w, h); c.closePath() }; path(L ? 7 * q : -7 * q); c.fillStyle = '#fff8ec'; c.fill(); c.save(); path(L ? -3 * q : 3 * q); c.clip(); c.drawImage(old, 0, 0); c.restore(); k.className = 't'; k.style.transformOrigin = L ? '0 100%' : '100% 100%'; return k }, a = half(1), b = half(0);
    this.busy = 1; this.i = i; this.clock = 0; this.text(); rip(); $('#oS').replaceChildren(this.get(i), a, b); if (!still) requestAnimationFrame(() => requestAnimationFrame(() => { a.style.transform = 'translate3d(-72%,0,0) rotate(-16deg)'; b.style.transform = 'translate3d(72%,0,0) rotate(16deg)' })); setTimeout(() => { a.remove(); b.remove(); this.busy = 0; }, still ? 0 : 1250);
  },
  tick(dt) { if (still || !this.pinned) return; this.clock += dt; const e = $('#oT').children[this.i].lastChild; e.style.width = min(100, this.clock / 7 * 100) + '%'; if (this.clock > 7) this.go(this.i + 1) },
  up(dx) { if (abs(dx) > 45) this.go(this.i + (dx < 0 ? 1 : -1), 1) }
};

/* ================= 8. the wall of blocks ================= */
const FACES = [['#d59b6c', '#2b1a12', '#0a38b0'], ['#8d5a36', '#17100d', '#f6a81a'], ['#b97a4c', '#24150d', '#b5221b'], ['#e0a57a', '#4a2412', '#0a38b0'], ['#6e4127', '#120c0a', '#82b1ee'], ['#c98a5c', '#1f1512', '#f6a81a']];
function bitePic(c, N, i, img) { // a hungry person, drawn in code
  const [sk, hr, sh] = FACES[i % 6], sc = new T.Color(sk), d = '#' + sc.clone().multiplyScalar(.72).getHexString(), E = (x, y, a, b, f, r = 0) => { c.fillStyle = f; c.beginPath(); c.ellipse(x, y, a, b, r, 0, 7); c.fill() }; c.save(); c.scale(N / 600, N / 600); const g = c.createRadialGradient(300, 250, 40, 300, 300, 470); g.addColorStop(0, '#fff3dc'); g.addColorStop(1, '#ecc78f'); c.fillStyle = g; c.fillRect(0, 0, 600, 600);
  if (i % 3 == 1) { E(300, 250, 205, 215, hr); E(300, 400, 215, 170, hr) } if (i == 3) for (let k = 0; k < 14; k++) { const a = PI + k / 13 * PI; E(300 + cos(a) * 160, 235 + sin(a) * 150, 62, 62, hr) }
  E(300, 640, 285, 195, sh); c.fillStyle = d; c.beginPath(); c.roundRect(240, 395, 120, 110, 40); c.fill(); E(138, 285, 30, 44, d); E(462, 285, 30, 44, d); E(300, 275, 166, 192, sk);
  c.fillStyle = hr; c.beginPath(); if (i == 0) { c.moveTo(128, 270); c.bezierCurveTo(100, 20, 500, 10, 472, 270); c.bezierCurveTo(450, 170, 380, 150, 320, 175); c.bezierCurveTo(240, 130, 160, 170, 128, 270) } else if (i == 1) { c.moveTo(130, 260); c.bezierCurveTo(120, 60, 480, 60, 470, 260); c.bezierCurveTo(400, 210, 330, 150, 300, 110); c.bezierCurveTo(260, 170, 180, 220, 130, 260) } else if (i == 2) { c.moveTo(134, 235); c.bezierCurveTo(130, 60, 470, 60, 466, 235); c.bezierCurveTo(380, 160, 220, 160, 134, 235) } else if (i == 4) { c.moveTo(136, 240); c.bezierCurveTo(130, 50, 470, 50, 464, 240); c.bezierCurveTo(440, 170, 400, 140, 300, 140); c.bezierCurveTo(200, 140, 160, 170, 136, 240); E(300, 62, 70, 58, hr); c.beginPath(); c.moveTo(136, 240); c.bezierCurveTo(130, 50, 470, 50, 464, 240); c.bezierCurveTo(400, 150, 200, 150, 136, 240) } else { c.moveTo(130, 250); c.bezierCurveTo(140, 40, 460, 40, 470, 250); c.bezierCurveTo(430, 150, 250, 200, 130, 250) } c.fill();
  c.strokeStyle = '#2a120c'; c.lineCap = 'round'; c.lineWidth = 11; const shut = i % 2 == 0; for (const s of [-1, 1]) { const x = 300 + s * 66; c.beginPath(); if (shut) c.arc(x, 258, 27, PI * 1.12, PI * 1.88); else { E(x, 250, 27, 31, '#fff'); E(x, 262, 14, 16, '#2a120c'); E(x + 5, 256, 5, 5, '#fff'); c.beginPath() } c.stroke(); c.strokeStyle = hr; c.lineWidth = 13; c.beginPath(); c.arc(x, 226, 36, PI * 1.2, PI * 1.8); c.stroke(); c.strokeStyle = '#2a120c'; c.lineWidth = 11; c.globalAlpha = .35; E(300 + s * 108, 318, 32, 23, '#e8553c'); c.globalAlpha = 1 } if (i % 3 == 0 && i) { c.lineWidth = 8; for (const s of [-1, 1]) { c.beginPath(); c.arc(300 + s * 66, 252, 47, 0, 7); c.stroke() } c.beginPath(); c.moveTo(281, 246); c.lineTo(319, 246); c.stroke() }
  E(300, 300, 21, 15, d); E(300, 368, 84, 56, '#5a0f12'); c.fillStyle = '#fff'; c.beginPath(); c.ellipse(300, 330, 58, 17, 0, 0, 7); c.fill(); if (i == 2) { E(262, 333, 48, 15, hr, -.15); E(338, 333, 48, 15, hr, .15) }
  const flat = img.flat; c.save(); c.translate(300, 455); c.rotate((i % 2 ? .08 : -.08)); const S = flat ? 300 : 320; c.drawImage(img.c, -S / 2, -S / 2, S, S); c.restore(); for (const s of [-1, 1]) { c.save(); c.translate(300 + s * 158, 480); c.scale(s, 1); c.fillStyle = sh; c.beginPath(); c.roundRect(10, 40, 120, 130, 40); c.fill(); E(26, 14, 52, 56, sk); for (let k = 0; k < 4; k++) { E(-18 + k * 3, -26 + k * 23, 34, 14, k % 2 ? sk : '#' + sc.clone().lerp(new T.Color('#fff'), .08).getHexString(), -.12) } c.restore() } c.restore()
}
const Bites = {
  live() { if (this.busy) return 2; const a = this.G.rotation.y + this.G.rotation.x; if (abs(a - (this.sa ?? 9)) < .012) return 0; this.sa = a; return 1 },
  id: 'bites', hold: .2, tone: 'cream', i: 0,
  build() {
    const S = this.S = new Set3(col(B.bites[0].color)), N = phone ? 512 : 720, k = document.createElement('canvas'); k.width = N * 3; k.height = N * 2; const c = k.getContext('2d'), t = new T.CanvasTexture(k); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; const small = [];
    B.bites.slice(0, 6).forEach((b, i) => { c.save(); c.translate(i % 3 * N, floor(i / 3) * N); c.beginPath(); c.rect(0, 0, N, N); c.clip(); bitePic(c, N, i, { c: pic[b.item].c }); c.restore(); const m = document.createElement('canvas'); m.width = m.height = 120; m.getContext('2d').drawImage(k, i % 3 * N, floor(i / 3) * N, N, N, 0, 0, 120, 120); small.push(m.toDataURL('image/jpeg', .8)); if (b.photo) { const im = new Image(); im.onload = () => { const s = min(im.width, im.height); c.drawImage(im, (im.width - s) / 2, (im.height - s) / 2, s, s, i % 3 * N, floor(i / 3) * N, N, N); t.needsUpdate = true; $('#iT').children[i].style.backgroundImage = `url(${b.photo})` }; im.src = b.photo } });
    const n = this.n = 5, mt = new T.MeshPhysicalMaterial({ map: t, roughness: .38, clearcoat: .35, clearcoatRoughness: .3 }); this.G = new T.Group(); S.s.add(this.G); this.q = []; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const m = new T.Mesh(new T.BoxGeometry(.965, .965, .965), mt); m.position.set(x - 2, 2 - y, 0); m.x = x; m.y = y; m.castShadow = m.receiveShadow = true; this.G.add(m); this.q.push(m); const u = m.geometry.attributes.uv; for (let j = 0; j < 24; j++) u.setXY(j, .01, .99); this.face(m, 4, 0) }
    $('#iT').innerHTML = B.bites.map((b, i) => `<button data-i="${i}" aria-label="${esc(b.title)}" style="background-image:url(${small[i]})"></button>`).join(''); $('#iT').onclick = e => { const b = e.target.closest('button'); if (b) this.go(+b.dataset.i, 2, 2) }; $('#iA').onclick = () => add(B.bites[this.i].item, $('#iA')); this.text(); this.ray = new T.Raycaster()
  },
  face(m, f, i) { const u = m.geometry.attributes.uv, n = this.n, x0 = (i % 3 + m.x / n) / 3, x1 = (i % 3 + (m.x + 1) / n) / 3, y1 = 1 - (floor(i / 3) + m.y / n) / 2, y0 = 1 - (floor(i / 3) + (m.y + 1) / n) / 2, k = f * 4; u.setXY(k, x0, y1); u.setXY(k + 1, x1, y1); u.setXY(k + 2, x0, y0); u.setXY(k + 3, x1, y0); u.needsUpdate = true },
  text() { const b = B.bites[this.i], o = get(b.item); $('#iH').textContent = b.title; $('#iL').innerHTML = `<b>${esc(o.name)}:</b> ${esc(o.desc)}`; $('#iP').innerHTML = money(o.price); $('#iT').querySelectorAll('button').forEach((q, j) => q.setAttribute('aria-current', j == this.i)) },
  go(i, x, y) { const n = B.bites.length; i = (i + n) % n; if (i == this.i || this.busy) return; this.busy = 1; const d = 1; this.i = i; this.text(); const a = this.S.wall.material.color, f = a.clone(), t = new T.Color(col(B.bites[i].color)); tween(.9, k => a.lerpColors(f, t, k)); Promise.all(this.q.map(m => { this.face(m, 0, i); const w = Math.hypot(m.x - x, m.y - y); return tween(.7, k => { m.rotation.y = -PI / 2 * k * d; m.position.z = sin(clamp(k) * PI) * .55 }, sm, w * .09).then(() => { this.face(m, 4, i); m.rotation.y = 0; m.position.z = 0; thud(240 + w * 30, .04, .12) }) })).then(() => { this.busy = 0 }) },
  layout() { const S = this.S; if (up) { S.frame(5.6, 11, .5, .03); this.G.position.set(0, -S.hh * .035, 0); this.G.scale.setScalar(min(.98, S.hh * .4 / 5)) } else { S.frame(11.5, 6.7, .5, .03); this.G.position.set(S.ww / 2 - 3.15, -.18, 0); this.G.scale.setScalar(1) } S.wall.position.y = -5; S.l.shadow.camera.left = -6; S.l.shadow.camera.right = 6; S.l.target.position.copy(this.G.position) },
  tick(dt, t) { this.G.rotation.y = damp(this.G.rotation.y, (up ? 0 : -.14) + mouse.x * .16 + sin(t * .5) * .03, 5, dt); this.G.rotation.x = damp(this.G.rotation.x, -mouse.y * .08, 5, dt) },
  tap(e, y) { this.ray.setFromCamera(new T.Vector2(e.clientX / W * 2 - 1, 1 - y / H * 2), this.S.cam); const h = this.ray.intersectObjects(this.q)[0]; if (h) this.go(this.i + 1, h.object.x, h.object.y) }, up(dx) { if (abs(dx) > 45) this.go(this.i + (dx < 0 ? 1 : -1), dx < 0 ? 4 : 0, 2) }
};

/* ================= 9. order and packing ================= */
const sleep = s => new Promise(r => setTimeout(r, still ? 0 : s * 1000));
let mode = 'bring', run = 0;
const Order = {
  live() { return packing || tweens.size ? 2 : 0 },
  id: 'order', hold: .3, tone: 'cream',
  build() { const S = this.S = new Set3(B.colors.blue); this.G = new T.Group(); S.s.add(this.G); this.bag = makeBag(); this.box = new T.Group(); this.bb = blob(3.4, 2.4); this.deco = new T.Group(); const a = foodOf('cup'), b = foodOf('lotus'), c = foodOf('juicy'); a.position.set(-.38, 1.85, 0); a.rotation.z = .1; b.scale.setScalar(.9); b.position.set(.42, 1.95, 0); b.rotation.z = -.1; c.scale.setScalar(.62); c.position.set(1.3, 0, 1.0); c.rotation.y = .4; this.deco.add(a, b, c); this.G.add(this.bag, this.box, this.bb, this.deco); drawLogo($('#sLogo').getContext('2d'), 120, 100, 225, ink) },
  layout() { this.fit() },
  fit() { const S = this.S; if (up) { S.frame(packing ? 5 : 5, 6, packing ? .44 : .5, .16); this.G.visible = packing } else { S.frame(9.6, 5.2, .82, .13); this.G.visible = true } this.G.position.x = up ? 0 : this.gx ?? -2.95; S.l.target.position.set(this.G.position.x, 0, 0) },
  tick() { },
  async pack() {
    const my = ++run, ok = () => my == run; packing = true; $('#order').classList.add('packing'); $('#order').classList.remove('done'); const G = this.G, bag = this.bag, box = this.box; this.fit(); const no = String(100 + floor(Math.random() * 900)); $('#sN').textContent = 'Order ' + no; const lines = [...$('#sU').children]; lines.forEach((l, n) => { const sp = l.querySelector('span'); if (cart[n]?.q > 1) sp.prepend(cart[n].q + ' × '); const i = document.createElement('i'); i.className = 'tick'; l.prepend(i) }); const tick = i => { lines[i]?.firstChild.classList.add('y'); thud(420, .07, .3) };
    if (!up) { const x0 = G.position.x; tween(1, k => { this.gx = mix(x0, -1.35, k); G.position.x = this.gx; this.S.l.target.position.x = this.gx }, sm) }
    this.deco.visible = false; const jobs = cart.map((l, i) => ({ i, foods: get(l.id).foods.flatMap(f => Array(l.q).fill(f)) })), isP = () => false, pz = jobs.some(j => j.foods.some(isP)); const base = pz ? .47 : 0; let shown = 0;
    if (pz) { bag.position.x = -9; box.visible = true; box.userData.lid(2); box.position.set(0, 9, 0); await tween(.6, k => box.position.y = 9 * (1 - k), land); thud(60, .3); if (!ok()) return; const id = jobs.flatMap(j => j.foods).find(isP), p = foodOf(id); p.scale.setScalar(.8); G.add(p); await tween(.65, k => p.position.y = mix(8, .1, k), land); thud(80, .25); await tween(.55, k => box.userData.lid(2 * (1 - k)), inQ); thud(120, .15); G.remove(p); if (!ok()) return; jobs.forEach(j => j.foods.every(isP) && tick(j.i)); await tween(.6, k => { bag.position.x = mix(-9, 0, k); bag.position.y = base + sin(k * PI) * 1.2 }, sm); thud(70, .2) } bag.position.set(0, base, 0); this.bb.scale.setScalar(pz ? 1.6 : 1);
    for (const j of jobs) { if (!ok()) return; for (const f of j.foods.filter(f => !isP(f))) { if (shown++ > 9) break; const o = foodOf(f), s = min(.62, 1.05 / max(o.userData.size.x, .1)), sx = up ? (shown % 2 ? 2 : -2) : (shown % 2 ? 2.6 : -2.6); o.scale.setScalar(s); G.add(o); await tween(.5, k => { o.position.set(mix(sx, 0, k), base + mix(1.6, 3.4, sin(min(1, k * 1.25) * PI / 2)) , mix(1.2, 0, k)); o.rotation.z = (1 - k) * 2 }, sm); await tween(.2, k => { o.position.y = base + mix(3.4, .9, k) }, inQ); thud(90, .14); G.remove(o); tween(.22, k => bag.scale.set(1 + sin(k * PI) * .05, 1 - sin(k * PI) * .05, 1)) } if (j.foods.some(f => !isP(f)) || !pz) tick(j.i) }
    if (!ok()) return; if (jobs.some(j => j.foods.some(f => !isP(f)))) { await sleep(.15); await tween(1, k => bag.userData.fold(k), sm); thud(150, .2, .3) } else await tween(.4, k => { bag.position.x = -9 * k }, inQ); if (!ok()) return; this.st && this.st.parent.remove(this.st); const st = this.st = makeSticker(no), bagOn = bag.position.x == 0; if (bagOn) { st.position.set(0, 1.93, .52); bag.add(st); st.rotation.x = -.35 } else { st.rotation.x = -PI / 2; st.position.set(.9, .5, .9); G.add(st) } const zz = st.position.clone(); await tween(.3, k => { st.scale.setScalar(4 - 3 * k); st.position.copy(zz); st.position.z += (1 - k) * 2; st.rotation.z = (1 - k) - .12 }, inQ); thud(55, .3, .7); tween(.25, k => bag.scale.y = 1 - sin(k * PI) * .06);
    $('#order').classList.add('done'); $('#sD').textContent = mode == 'bring' ? 'Packed and ready.' : 'See you at the counter.'; $('#sNote').textContent = 'Concept demo. Nothing was sent to the restaurant or charged.';
    if (B.whatsapp) { const a = $('#sWa'); a.style.display = 'inline-flex'; a.href = `https://wa.me/${B.whatsapp}?text=` + encodeURIComponent(`Order for ${$('#fName').value}\n` + cart.map(l => `${l.q} x ${get(l.id).name}`).join('\n') + `\nTotal ${B.currency}${num(totals().p)}\n` + (mode == 'bring' ? 'Deliver to: ' + $('#fAddr').value : 'Pick up') + `\nPhone: ${$('#fPhone').value}`); $('#sNote').textContent = 'Tap the button to send this order on WhatsApp.' }
    $('#live').textContent = 'Order packed';
  }
};
function resetOrder() { run++; packing = false; cart = []; if (Menu.pg) B.menu.forEach((m, i) => Menu.pg['R' + i].draw()); $('#order').classList.remove('packing', 'done'); $('#sN').textContent = 'Your order'; $('#sNote').textContent = ''; const O = Order; O.st && O.st.parent?.remove(O.st); O.st = 0; O.bag.userData.fold(0); O.bag.position.set(0, 0, 0); O.bag.scale.set(1, 1, 1); O.box.visible = false; O.bb.scale.setScalar(1); O.deco.visible = true; O.gx = undefined; [...O.G.children].forEach(c => { if (![O.bag, O.box, O.bb, O.deco].includes(c)) O.G.remove(c) }); O.fit(); showCart() }
$('#sNew').onclick = () => { resetOrder(); goTo(Combos) };
const setMode = m => { mode = m; $('#fD').setAttribute('aria-pressed', m == 'bring'); $('#fK').setAttribute('aria-pressed', m != 'bring'); $('#fAL').style.display = m == 'bring' ? '' : 'none' }; $('#fD').onclick = () => setMode('bring'); $('#fK').onclick = () => setMode('pick');
$('#form').onsubmit = e => { e.preventDefault(); const er = $('#fE'), bad = (m, f) => { er.textContent = m; f?.focus() }; if (!cart.length) return bad('Your bag is empty. Add something first.'); if (!$('#fName').value.trim()) return bad('Who is it for? Add a name.', $('#fName')); if ($('#fPhone').value.replace(/\D/g, '').length < 7) return bad('Add a phone number we can call.', $('#fPhone')); if (mode == 'bring' && !$('#fAddr').value.trim()) return bad('Where should it go? Add an address.', $('#fAddr')); er.textContent = ''; document.activeElement?.blur(); Order.pack() };

/* ================= 10. footer: letters and food to push ================= */
const Foot = {
  live() { return this.bs.some(b => b.sleepState != 2) ? 2 : 0 },
  id: 'foot', hold: 0, tone: 'ink', bs: [], ls: [],
  build() { const S = this.S = new Set3(B.colors.sand, { size: 7 }); S.l.shadow.camera.far = 40; this.G = new T.Group(); S.s.add(this.G); this.mat = [new T.MeshPhysicalMaterial({ color: B.colors.blue, roughness: .42, clearcoat: .4 }), new T.MeshStandardMaterial({ color: new T.Color(B.colors.yellow), roughness: .6 })]; const w = this.w = world(); const pl = (x, y, z, rx, ry) => { const b = new CANNON.Body({ type: CANNON.Body.STATIC, shape: new CANNON.Plane(), position: new CANNON.Vec3(x, y, z) }); b.quaternion.setFromEuler(rx, ry, 0); w.addBody(b); return b }; pl(0, 0, 0, -PI / 2, 0); this.sL = pl(-6, 0, 0, 0, PI / 2); this.sR = pl(6, 0, 0, 0, -PI / 2); pl(0, 0, -2.4, 0, 0); this.sF = pl(0, 0, 1.7, 0, PI); $('#fL').innerHTML = B.footer.line.map(esc).join('<br>'); $('#fH').innerHTML = `<b>${esc(B.find[0])}</b><br>${esc(B.find[1])}<br>Concept demo`; $('#fN').innerHTML = SEC.slice(0, -1).map(s => `<a href="#${s.id}">${NAMES[s.id]}</a>`).join(''); $('#fO').onclick = () => goTo(Order) },
  layout() {
    const S = this.S; up ? S.frame(5.2, 9, .67, .12) : S.frame(11.5, 6.4, .77, .1); this.ls.forEach(l => { this.G.remove(l.m); this.w.removeBody(l.b); l.m.geometry.dispose() }); this.ls = []; const n = B.name.toUpperCase(), rows = up && n.length > 4 ? [n.slice(0, Math.ceil(n.length / 2)), n.slice(Math.ceil(n.length / 2))] : [n], VW = min(S.ww * .9, 13); let y = 0;
    rows.reverse().forEach(r => { const gs = [...r].filter(c => c != ' ').map(c => { const g = new TextGeometry(c, { font: F3, size: 1, depth: .55, curveSegments: 6, bevelEnabled: true, bevelSize: .02, bevelThickness: .03, bevelSegments: 2 }); g.computeBoundingBox(); return g }), ws = gs.map(g => g.boundingBox.max.x - g.boundingBox.min.x), tot = ws.reduce((a, b) => a + b, 0) + (gs.length - 1) * .05, hh = gs[0].boundingBox.max.y - gs[0].boundingBox.min.y, k = VW / tot, ky = min(k * 2, (S.hh * (up ? .24 : .5)) / hh); let x = -VW / 2; gs.forEach((g, i) => { const b = g.boundingBox; g.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -.27); const m = new T.Mesh(g, this.mat), w = ws[i] * k; m.scale.set(k, ky, 1.5); m.position.set(x + w / 2, y, -.95); m.castShadow = m.receiveShadow = true; this.G.add(m); const bd = new CANNON.Body({ type: CANNON.Body.STATIC, shape: new CANNON.Box(new CANNON.Vec3(w / 2 * .96, hh * ky / 2, .45)), position: new CANNON.Vec3(x + w / 2, y + hh * ky / 2, -.95) }); this.w.addBody(bd); this.ls.push({ m, b: bd }); x += w + .05 * k }); y += hh * ky + .04 }); this.top = y;
    const e = S.ww * .5 - .2; this.sL.position.x = -e; this.sR.position.x = e; if (this.bs.length) this.rain()
  },
  rain() { this.bs.forEach(b => { this.G.remove(b.o); this.w.removeBody(b) }); const e = this.S.ww * .42; this.bs = (up ? B.footer.foods.slice(0, 11) : B.footer.foods).map((id, i, a) => { const s = (up ? .5 : .56) * (/fries|dog/.test(B.items[id]?.look) ? .8 : 1), b = body(this.w, id, s, mix(-e, e, (i * .618 + .1) % 1), this.top + 2 + i * .9, i % 4 == 3 ? -.9 : .75 + (i % 3) * .45); b.quaternion.setFromEuler((Math.random() - .5) * .5, Math.random() * .8 - .4, (Math.random() - .5) * .5); this.G.add(b.o); return b }) },
  tick(dt) { if (!this.bs.length) this.rain(); this.w.step(1 / 60, dt, 4); this.bs.forEach(b => { sync(b); if (b.position.y < -3 || b.position.z > 4) { b.position.set(0, 6, .8); b.velocity.set(0, 0, 0) } }) },
  poke(e, y, vx, vy) { const p = this.S.onZ(e.clientX / W * 2 - 1, 1 - y / H * 2, 1); this.bs.forEach(b => { const dx = b.position.x - p.x, dy = b.position.y - p.y, d = Math.hypot(dx, dy); if (d < .95) { b.wakeUp(); const k = 1 - d / .95; b.velocity.x += clamp(vx * .16, -5, 5) * k + dx * 1.2; b.velocity.y += (clamp(-vy * .16, -2, 6) + min(5, abs(vx) * .07)) * k; b.angularVelocity.z -= vx * .06 * k } }) },
  tap(e, y) { this.poke(e, y, (Math.random() - .5) * 30, -34) }
};

/* ================= the scroll stage ================= */
const NAMES = { combos: 'Trays', burger: 'Burger', menu: 'Menu', range: 'Range', tray: 'Load up', offers: 'Signatures', bites: 'Bites', order: 'Order', foot: 'Footer' };
const SEC = [Combos, Burger, Menu, Range, Tray, Offers, Bites, Order, Foot], mouse = { x: 0, y: 0, tx: 0, ty: 0 }; let hs, F3, cur = Combos, ready = false;
SEC.forEach(s => s.el = $('#' + s.id));
function measure() { let y = 0; SEC.forEach(s => { s.y0 = y; s.y1 = y + s.hold; y = s.y1 + 1 }); $('#track').style.height = (y - 1) * H + H + 'px' }
let Y = 0, J = null, GL = null; // Y: the eased scroll position. J: a direct slide from one section to a far one
const sc = () => Y / H, prog = s => J && s == J.a ? J.p : s.hold ? clamp((sc() - s.y0) / s.hold) : 0, offs = s => { if (J) return s == J.a ? -J.d * J.k : s == J.b ? J.d * (1 - J.k) : 9; const y = sc(); return y < s.y0 ? s.y0 - y : y > s.y1 ? s.y1 - y : 0 };
const flow = x => x < .5 ? 4 * x ** 3 : 1 - (2 - 2 * x) ** 3 / 2, stop = () => { GL = null };
function glide(y, d) { stop(); if (!still) GL = { a: Y, b: y, d, t: 0 }; scrollTo({ top: y, behavior: 'instant' }) }
function goTo(s, p = 0) {
  $('#sheet').hidden = true; $('#more').setAttribute('aria-expanded', false); const y = (s.y0 + s.hold * p) * H, d = y - scrollY; ensure(s);
  if (s == cur || abs(d) < H * 1.6 || J) return glide(y, clamp(.55 + abs(d) / H * .3, .6, 1.5));
  stop(); J = { a: cur, b: s, p: prog(cur), d: Math.sign(d), k: 0 }; scrollTo({ top: y, behavior: 'instant' }); Y = y; const j = J; tween(1.05, k => { j.k = k }, flow).then(() => { J = null });
}
function ensure(s) { if (s.built) return; s.built = 1; s.build(); s.layout() }
let nw, big = 0;
function resize() { const w = innerWidth, h = innerHeight; if (ready && w == W && abs(h - H) < 140 && phone) { return } const c = cur, p = ready ? prog(c) : 0; W = w; H = h; up = W <= H; R.setPixelRatio(dpr); R.setSize(W, H, false); measure(); SEC.forEach(s => s.built && s.layout()); if (ready) { stop(); scrollTo({ top: (c.y0 + c.hold * p) * H, behavior: 'instant' }); Y = scrollY } }
addEventListener('resize', () => { clearTimeout(nw); nw = setTimeout(resize, 120) });
// come to rest on a whole section
let idle, touch = 0, lastY = 0, dir = 1, busy = 0; const settle = () => { if (touch || !ready || J) return; const y = scrollY / H; for (let i = 0; i < SEC.length - 1; i++) { const f = y - SEC[i].y1; if (f > .004 && f < .996) { const to = dir > 0 ? (f > .12 ? 1 : 0) : (f < .88 ? 0 : 1); glide((SEC[i].y1 + to) * H, .55 + .55 * abs(to - f)); return } } };
const rest = () => { clearTimeout(idle); idle = setTimeout(settle, 130) };
addEventListener('scroll', () => { if (scrollY != lastY) dir = scrollY > lastY ? 1 : -1; lastY = scrollY; rest() }, { passive: true }); addEventListener('touchstart', () => { touch = 1; stop() }, { passive: true }); for (const e of ['touchend', 'touchcancel']) addEventListener(e, () => { touch = 0; rest() }, { passive: true }); addEventListener('wheel', stop, { passive: true }); addEventListener('keydown', stop);
// one finger or mouse, shared by all sections
let P = null; const st = $('#stage'), free = e => !e.target.closest('button,a,input,label,#slip,form,#nav,#sheet');
st.addEventListener('pointerdown', e => { if (!free(e)) return; P = { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, m: 0, s: cur }; cur.down?.() });
st.addEventListener('pointermove', e => { mouse.tx = e.clientX / W * 2 - 1; mouse.ty = 1 - e.clientY / H * 2; if (cur.poke && ready) cur.poke(e, e.clientY - offs(cur) * H, e.movementX || (P ? e.clientX - P.lx : 0), e.movementY || (P ? e.clientY - P.ly : 0)); if (!P) return; const d = e.clientX - P.lx; P.lx = e.clientX; P.ly = e.clientY; P.m = max(P.m, abs(e.clientX - P.x) + abs(e.clientY - P.y)); P.s.drag?.(e.clientX - P.x, d) });
const end = (e, ok) => { if (!P) return; const p = P, dx = e.clientX - p.x; P = null; if (ok && p.m < 9) { p.s.tap?.(e, e.clientY - offs(p.s) * H); p.s.up?.(0) } else p.s.up?.(ok || abs(dx) > 45 ? dx : 0) }; addEventListener('pointerup', e => end(e, 1)); addEventListener('pointercancel', e => end(e, 0));
addEventListener('keydown', e => { if (e.target.closest('input')) return; if (e.key == 'Escape') $('#sheet').hidden = true; const k = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!k || !ready) return; if (cur == Combos) Combos.go(k > 0 ? 'n' : 'p'); else if (cur == Offers || cur == Bites) cur.go(cur.i + k, 2, 2); else if (cur == Range) cur.go(clamp(cur.i + k, 0, B.range.length - 1)); });
addEventListener('click', e => { const a = e.target.closest('a[href^="#"]'); if (!a) return; const s = SEC.find(s => '#' + s.id == a.hash); if (s) { e.preventDefault(); goTo(s) } });
$('#links').innerHTML = SEC.slice(1, -2).map(s => `<a class="tk" href="#${s.id}">${NAMES[s.id]}</a>`).join(''); $('#sheet').innerHTML = SEC.slice(0, -1).map(s => `<a href="#${s.id}">${NAMES[s.id]}</a>`).join(''); $('#more').onclick = () => { const o = $('#sheet').hidden; $('#sheet').hidden = !o; $('#more').setAttribute('aria-expanded', o) }; $('#cart').onclick = () => goTo(Order);
let tone = ''; function paintNav(t) { if (t == tone) return; tone = t; const c = $('#logo canvas'), x = c.getContext('2d'); x.clearRect(0, 0, 400, 330); drawLogo(x, 200, 165, 392, t == 'ink' ? ink : cream); $('#snd').style.color = t == 'ink' ? ink : cream }

let fr = 0, last = performance.now(), sdt = .016, drops = 0, was = 0, slow = 0, cnt = 0, clock = 0;
function step(dt) {
  clock += dt; time.value = clock; mouse.x = damp(mouse.x, mouse.tx, 4, dt); mouse.y = damp(mouse.y, mouse.ty, 4, dt);
  for (const w of tweens) { w.t += dt; if (w.t < 0) continue; const k = min(1, w.t / w.d); w.f(k == 1 ? 1 : w.e(k)); if (k == 1) { tweens.delete(w); w.r() } }
  if (!ready) return; const sy = scrollY, dy = sy - Y; if (GL && abs(sy - GL.b) > 3) GL = null; if (GL) { GL.t += dt; const k = clamp(GL.t / GL.d); Y = mix(GL.a, GL.b, flow(k)); if (k == 1) GL = null } else Y = still || abs(dy) < .4 ? sy : Y + dy * (1 - Math.exp(-(touch ? 22 : 11) * dt)); fr++; R.setScissorTest(true); R.setScissor(0, 0, W, H); R.clear(); let best = 9;
  for (const s of SEC) {
    const o = offs(s), vis = abs(o) < .999, A = abs(o); if (A < best) { best = A; if (cur != s && A < .5) { cur = s; $('#links').querySelectorAll('a').forEach(a => a.setAttribute('aria-current', a.hash == '#' + s.id)); clearTimeout(hs); hs = setTimeout(() => { try { history.replaceState(null, '', '#' + s.id) } catch { } }, 500) } } if (vis) ensure(s); if (vis != s.on) { s.on = vis; s.el.classList.toggle('on', vis); s.fresh = 3 } if (!vis) continue; if (o != s.lo) { s.lo = o; s.el.style.transform = o ? `translate3d(0,${(o * H).toFixed(1)}px,0)` : 'none'; if (!s.flat) s.el.style.opacity = o ? clamp(1.15 - abs(o) * 1.25).toFixed(3) : 1 } s.pinned = !o; s.tick(dt, clock, prog(s)); if (s.flat) continue; if (!s.ownCam) s.S.aim(mouse.x, mouse.y, o); { const v = s.fresh > 0 ? 2 : s.live ? s.live() : 0; s.fresh--; if (v) s.S.l.shadow.needsUpdate = true }
    const y = -o * H, a = max(0, y), b = min(H, y + H); R.setViewport(0, y, W, H); R.setScissor(0, a, W, max(1, b - a)); R.render(s.S.s, s.S.cam);
  }
  const topS = SEC.find(s => { const o = offs(s); return o <= .06 && o > -.94 }) || cur; paintNav(topS.tone);
}
function loop(n) {
  requestAnimationFrame(loop); const raw = (n - last) / 1000; last = n; if (document.hidden || window.__stop) return; sdt += (min(.05, raw) - sdt) * .35; step(sdt);
  if (ready && raw < .3) { slow += raw; if (++cnt == 90) { const f = slow / 90; if (drops && f > was * .88) drops = 9; else if (f > .024 && drops < 2 && dpr > 1) { drops++; was = f; dpr = max(1, dpr * .82); R.setPixelRatio(dpr); R.setSize(W, H, false) } cnt = slow = 0 } }
}
window.__step = step; window.__app = { SEC, goTo, add, Order, R, get cur() { return cur } };

/* ================= saved across a reload of the page version ================= */
const FF = ['fName', 'fPhone', 'fAddr'], hot = window.claude?.hot; let saveT; const state = () => ({ cart, f: FF.map(i => $('#' + i).value) }); function save() { hot?.snapshot?.(state) } FF.forEach(i => $('#' + i).addEventListener('input', save));

/* ================= start: the logo builds itself ================= */
function warm(s) {
  const S = s.S, x = []; if (s == Combos) B.combos.forEach(c => s.word.ready(c.word, s.wc(c))); if (s == Burger) s.L.forEach((l, i) => s.word.ready(i + 1 + '/' + s.L.length));
  if (s == Tray) [...Object.keys(B.items), 'cup'].forEach(id => { const f = foodOf(id, 1); x.push(f); S.s.add(f) }); if (s == Menu) { s.tick(.016, 0, .3); Object.values(s.pg).forEach(p => R.initTexture(p.t)) }
  const old = []; S.s.traverse(o => { old.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false }); S.l.shadow.needsUpdate = true; R.setScissorTest(false); R.setViewport(0, 0, W, H); R.render(S.s, S.cam); old.forEach(([o, v, f]) => { o.visible = v; o.frustumCulled = f }); x.forEach(f => S.s.remove(f)); S.l.shadow.needsUpdate = true;
  if (s == Combos) B.combos.forEach((c, i) => i != s.i && S.s.remove(s.sets[i])); if (s == Menu) s.cur = s.px = undefined;
}
async function start(d) {
  history.scrollRestoration = 'manual'; await Promise.all([document.fonts.load('80px Display'), document.fonts.load('700 20px Body'), document.fonts.load('700 20px Body', '₹')]);
  const lw = $('#lw'), n = [...B.name.toUpperCase()]; lw.innerHTML = n.map(c => `<span>${esc(c)}</span>`).join(''); const cv = $('#lg'), fit = min(1, cv.clientWidth * .98 / lw.scrollWidth, cv.clientWidth * .98 / [...lw.children].reduce((s, c) => s + c.offsetWidth, 0)); lw.style.fontSize = parseFloat(getComputedStyle(lw).fontSize) * fit + 'px';
  const an = (el, kf, o) => still ? (el.style.opacity = 1) : el.animate(kf, { fill: 'both', ...o }).finished, fall = (el, dl, r = 0) => an(el, [{ opacity: 0, transform: `translateY(-60vh) rotate(${r}deg)`, easing: 'cubic-bezier(.5,0,.9,.6)' }, { opacity: 1, transform: 'none', offset: .6 }, { opacity: 1, transform: 'scale(1.07,.86)', offset: .74 }, { opacity: 1, transform: 'none' }], { duration: 560, delay: dl });
  fall(cv.querySelector('.base'), 60); [...lw.children].forEach((c, i) => fall(c, 260 + i * 90, i % 2 ? 60 : -60)); const lid = fall(cv.querySelector('.crown'), 330 + n.length * 90); Promise.resolve(lid).then(() => { if (still) return; const cs = [B.colors.red, B.colors.yellow, '#5fae22', B.colors.pink]; for (let i = 0; i < 22; i++) { const e = document.createElement('em'), a = Math.random() * 7, r = 110 + Math.random() * 120; e.style.background = cs[i % 4]; e.style.borderRadius = i % 3 ? '50%' : '2px'; cv.append(e); e.animate([{ opacity: 1, transform: 'none' }, { opacity: 1, offset: .6 }, { opacity: 0, transform: `translate(${cos(a) * r * 1.3}px,${sin(a) * r}px) rotate(400deg)` }], { duration: 750, easing: 'cubic-bezier(.1,.7,.4,1)' }) } });
  F3 = new FontLoader().parse(await (await fetch('vendor/display3d.json')).json()); const ids = Object.keys(B.items); await loadLogo(); const all = ids.length + B.combos.length + SEC.length; let k = 0; const say = () => $('#lm').textContent = `Heating the grill, ${round(++k / all * 100)}%`, nap = () => new Promise(r => setTimeout(r, 8)), w = [];
  for (const id of ids) { w.push(B.items[id].photo ? cutout(id) : shoot(id)); say(); await nap() } for (const c of B.combos) { w.push(shoot(c.id, comboGroup(c))); say(); await nap() } await Promise.all(w);
  if (d?.cart) { cart = d.cart.filter(l => B.items[base(l.id)] || B.combos.some(c => c.id == l.id)); FF.forEach((i, j) => { if (d.f?.[j]) $('#' + i).value = d.f[j] }) }
  resize(); paintNav('cream'); showCart(); await lid; const h = SEC.find(s => '#' + s.id == location.hash) || Combos; for (const s of SEC) { ensure(s); if (s.S) { if (s == Combos) B.combos.forEach((c, i) => s.S.s.add(s.set(i))); if (s == Foot) s.rain(); if (!s.ownCam) s.S.aim(0, 0); try { await Promise.race([R.compileAsync(s.S.s, s.S.cam), new Promise(r => setTimeout(r, 4000))]) } catch { } warm(s); } say(); await nap() }
  { // choose the picture density once, here, from how fast this device really draws
    const g = R.getContext(), px = new Uint8Array(4), S = Combos.S, go = () => { R.setScissorTest(false); R.setViewport(0, 0, W, H); R.render(S.s, S.cam); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px) }; go(); go(); const t0 = performance.now(); for (let i = 0; i < 4; i++) go(); const ms = (performance.now() - t0) / 4; if (ms > 9 && dpr > 1) { dpr = max(1, dpr * Math.sqrt(9 / ms)); R.setPixelRatio(dpr); R.setSize(W, H, false) }
  }
  for (let i = 0; i < B.posters.length; i++) { Offers.get(i); await nap() }
  scrollTo({ top: h.y0 * H, behavior: 'instant' }); lastY = Y = scrollY; ready = true; last = performance.now(); step(.016);
  const L = $('#logo'), a = cv.getBoundingClientRect(), b = L.getBoundingClientRect(); L.style.opacity = 0; const ld = $('#load'); await nap(); ld.classList.add('go'); if (!still) await cv.animate([{ transform: 'none', color: ink }, { transform: `translate(${b.left - a.left}px,${b.top - a.top}px) scale(${b.width / a.width})`, color: tone == 'ink' ? ink : cream }], { duration: 760, easing: 'cubic-bezier(.65,0,.15,1)', fill: 'forwards' }).finished; L.style.opacity = 1; ld.remove(); window.__ready = 1;
}
requestAnimationFrame(loop);
hot?.ready ? hot.ready(start) : start(hot?.data ?? {});

// The desk on the landing screen: a baked Blender scene, with a live screen, mouse, keys, lamp and knobs.
// Models and light textures live in public/desk; manifest.json holds their sizes and gains.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createScreen, overButton, W, H } from './screen.js';

const ASSETS = '/desk/';
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const lerp = THREE.MathUtils.lerp, clamp = THREE.MathUtils.clamp;
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
/** Blender is Z-up, three.js is Y-up. */
const B = (x, y, z) => new THREE.Vector3(x, z, -y);

const KEY_CODES = ('Escape F1 F2 F3 F4 F5 F6 F7 F8 F9 F10 Backquote Digit1 Digit2 Digit3 Digit4 Digit5 Digit6 Digit7 Digit8 Digit9 Digit0 Minus Equal Backspace '
  + 'Tab KeyQ KeyW KeyE KeyR KeyT KeyY KeyU KeyI KeyO KeyP BracketLeft BracketRight Backslash CapsLock KeyA KeyS KeyD KeyF KeyG KeyH KeyJ KeyK KeyL Semicolon Quote Enter '
  + 'ShiftLeft KeyZ KeyX KeyC KeyV KeyB KeyN KeyM Comma Period Slash ShiftRight ControlLeft AltLeft Space AltRight ControlRight').split(' ');
const KEY_INDEX = Object.fromEntries(KEY_CODES.map((k, i) => [k, i]));
const NKEYS = KEY_CODES.length;
const charFor = (code) => code.startsWith('Key') ? code[3] : code.startsWith('Digit') ? code[5] : { Space: ' ', Period: '.', Minus: '-' }[code];

// ---------------------------------------------------------------- loading
async function fetchAll(files, onProgress) {
  let done = 0; const total = files.reduce((n, f) => n + f[1], 0);
  return Object.fromEntries(await Promise.all(files.map(async ([name]) => {
    const r = await fetch(ASSETS + name);
    if (!r.ok) throw new Error(name + ' ' + r.status);
    const rd = r.body.getReader(), parts = [];
    for (;;) { const { done: end, value } = await rd.read(); if (end) break; parts.push(value); done += value.length; onProgress(Math.min(1, done / total)); }
    return [name, new Blob(parts)];
  })));
}
async function baked(blob, renderer) {
  const t = new THREE.Texture(await createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }));
  t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); t.needsUpdate = true;
  return t;
}

// ---------------------------------------------------------------- shaders
const BAKED_VERT = /* glsl */`
  #ifdef KEYS
    attribute float _key; uniform float uPress[${NKEYS}];
  #endif
  centroid varying vec2 vUv;
  void main() {
    vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0);
    #ifdef KEYS
      w.y -= uPress[int(_key + 0.5)] * 0.065;
    #endif
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;
const BAKED_FRAG = /* glsl */`
  uniform sampler2D tBase, tLamp, tGlow; uniform vec3 uGain, uTint; uniform float uLamp, uSelf;
  centroid varying vec2 vUv; // stays inside the triangle, so texture islands don't bleed
  // Mip level is capped, so tiny grazing triangles can't pull colour from a neighbouring texture island.
  vec3 light(sampler2D t, float cap) {
    vec2 s = vec2(textureSize(t, 0)), a = dFdx(vUv) * s, b = dFdy(vUv) * s;
    return textureLod(t, vUv, clamp(0.5 * log2(max(dot(a, a), dot(b, b))) - 0.6, 0.0, cap)).rgb;
  }
  void main() {
    vec3 c = light(tBase, 1.4) * uGain.x * uSelf + light(tLamp, 0.0) * uGain.y * uLamp + light(tGlow, 1.0) * uGain.z * uTint;
    gl_FragColor = vec4(c, 1.0);
  }`;
// Same maths as the "CRT Pixel Screen" material in the Blender file.
const GLASS_FRAG = /* glsl */`
  uniform sampler2D tPix; uniform float uTime, uBright, uMode; centroid varying vec2 vUv;
  vec3 tap(vec2 uv, float soft) {
    vec2 in01 = step(vec2(0.0), uv) * step(uv, vec2(1.0));
    vec2 p = uv * vec2(${W}.0, ${H}.0);
    vec3 c = texture2D(tPix, (floor(p) + 0.5) / vec2(${W}.0, ${H}.0)).rgb;
    float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
    float hi = max(c.r, max(c.g, c.b)), sat = hi > 0.0 ? 1.0 - min(c.r, min(c.g, c.b)) / hi : 0.0; // saturation x 1.3, as in Blender
    if (sat > 0.0) c = hi - (hi - c) * min(1.3 * sat, 1.0) / sat;
    if (uMode > 0.5) { float m = pow(l, 0.8) * 1.15; c = uMode < 1.5 ? m * vec3(0.16, 1.0, 0.34) : m * vec3(1.0, 0.5, 0.06); }
    vec2 g = abs(fract(p) - 0.5);
    float cell = mix(1.0, 0.1, smoothstep(0.36, 0.46, max(g.x, g.y)));
    return c * mix(cell, 0.72, soft) * in01.x * in01.y;
  }
  void main() {
    vec2 dx = dFdx(vUv), dy = dFdy(vUv);
    float soft = smoothstep(0.2, 0.6, max(length(dx), length(dy)) * ${W}.0);
    vec3 c = (tap(vUv + dx * 0.125 + dy * 0.375, soft) + tap(vUv - dx * 0.125 - dy * 0.375, soft)
            + tap(vUv + dx * 0.375 - dy * 0.125, soft) + tap(vUv - dx * 0.375 + dy * 0.125, soft)) * 0.25;
    float roll = 0.95 + 0.07 * sin(6.2832 * ((1.0 - vUv.y) + uTime * 0.4));
    vec2 q = vUv - 0.5;
    gl_FragColor = vec4(c * roll * (1.08 - 0.9 * dot(q, q)) * 1.75 * uBright + vec3(0.0025, 0.004, 0.005), 1.0);
  }`;
const QUAD_VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const BRIGHT_FRAG = /* glsl */`
  uniform sampler2D tMap; uniform vec2 uPx; varying vec2 vUv;
  void main() { vec3 c = vec3(0.0);
    for (int i = 0; i < 4; i++) { vec2 o = vec2(float(i & 1), float(i >> 1)) * 2.0 - 1.0; c += min(texture2D(tMap, vUv + o * uPx).rgb, vec3(6.0)); }
    c *= 0.25; float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(0.55, 1.1, l), 1.0); }`;
const BLUR_FRAG = /* glsl */`
  uniform sampler2D tMap; uniform vec2 uDir; varying vec2 vUv;
  void main() { vec3 c = texture2D(tMap, vUv).rgb * 0.1964;
    c += (texture2D(tMap, vUv + uDir * 1.4118).rgb + texture2D(tMap, vUv - uDir * 1.4118).rgb) * 0.2969;
    c += (texture2D(tMap, vUv + uDir * 3.2941).rgb + texture2D(tMap, vUv - uDir * 3.2941).rgb) * 0.0945;
    c += (texture2D(tMap, vUv + uDir * 5.1765).rgb + texture2D(tMap, vUv - uDir * 5.1765).rgb) * 0.0104;
    gl_FragColor = vec4(c, 1.0); }`;
// The 3D table is Blender's own AgX "Medium High Contrast" transform, so colours match the render.
const FINAL_FRAG = /* glsl */`
  precision highp sampler3D;
  uniform sampler2D tMap, tB1, tB2; uniform sampler3D tLut; uniform float uBloom, uTime; varying vec2 vUv;
  float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  void main() {
    vec3 c = texture2D(tMap, vUv).rgb + (texture2D(tB1, vUv).rgb * 0.05 + texture2D(tB2, vUv).rgb * 0.10) * uBloom;
    vec3 t = clamp((log2(max(c, vec3(1e-6))) + 10.0) / 16.0, 0.0, 1.0);
    c = texture(tLut, t * (32.0 / 33.0) + 0.5 / 33.0).rgb;
    float n = hash(gl_FragCoord.xy + fract(uTime) * 61.0) + hash(gl_FragCoord.xy + 17.0 + fract(uTime) * 37.0) - 1.0;
    gl_FragColor = vec4(c + n * 0.009, 1.0);
  }`;

export async function createMonitor({ canvas, onProgress = (p) => {}, onOpen, onHover = () => {}, manifest }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
  renderer.info.autoReset = true;
  const files = await fetchAll(manifest.files, onProgress);
  const tex = {};
  await Promise.all(Object.keys(files).filter((n) => n.endsWith('.webp')).map(async (n) => { tex[n.replace('.webp', '')] = await baked(files[n], renderer); }));
  const loader = new GLTFLoader();
  const gltf = await loader.parseAsync(await files['scene.glb'].arrayBuffer(), '');
  const lut = new THREE.Data3DTexture(expand(new Uint8Array(await files['lut.bin'].arrayBuffer())), 33, 33, 33);
  lut.minFilter = lut.magFilter = THREE.LinearFilter; lut.unpackAlignment = 1; lut.needsUpdate = true;

  const scene = new THREE.Scene(); scene.background = new THREE.Color(0.0012, 0.001, 0.001);
  const node = {}; gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse((o) => { if (o.isMesh) node[o.name] = o; });
  scene.add(gltf.scene);

  // ------------------------------------------------------------ materials
  const uLamp = { value: 1 }, uTint = { value: new THREE.Color() }, uPress = { value: new Float32Array(NKEYS) };
  const mat = (set, extra = {}, defines = {}) => new THREE.ShaderMaterial({
    vertexShader: BAKED_VERT, fragmentShader: BAKED_FRAG, defines,
    uniforms: { tBase: { value: tex[set + '-base'] }, tLamp: { value: tex[set + '-lamp'] }, tGlow: { value: tex[set + '-screen'] },
      uGain: { value: new THREE.Vector3(...manifest.gain[set]) }, uLamp, uTint, uPress, uSelf: { value: 1 }, ...extra } });
  const props = mat('props'), ledPower = mat('props'), ledDrive = mat('props');
  for (const n in node) node[n].material = props;
  node.DESK.material = mat('desk'); node.WALL.material = mat('wall'); node.KEYS.material = mat('props', {}, { KEYS: '' });
  node.LED_POWER.material = ledPower; node.LED_DRIVE.material = ledDrive;
  node.PLANT.material = mat('props'); node.PLANT.material.side = THREE.DoubleSide;

  // More wall above the baked part, for tall phone screens: it repeats the top row of the texture.
  const high = new THREE.PlaneGeometry(34, 24); high.attributes.uv.array.forEach((_, i, a) => { if (i % 2) a[i] = 0.002; });
  const above = new THREE.Mesh(high, node.WALL.material); above.position.copy(B(0, 3.5, 25.95)); scene.add(above);

  // The power light's halo is drawn live, so it goes out with the monitor.
  const uLed = { value: 1 }, halo = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.62), new THREE.ShaderMaterial({ uniforms: { uLed }, vertexShader: BAKED_VERT.replace('centroid ', ''),
    fragmentShader: 'uniform float uLed; varying vec2 vUv; void main() { float d = length(vUv - 0.5) * 0.62; gl_FragColor = vec4(vec3(0.05, 0.62, 0.13) * uLed * 0.0022 / (d * d + 0.0032) * smoothstep(0.31, 0.1, d), 1.0); }',
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  halo.position.copy(B(1.45, -1.70, 1.902)); scene.add(halo);

  const screen = createScreen();
  const pix = new THREE.CanvasTexture(screen.canvas);
  pix.flipY = false; pix.minFilter = pix.magFilter = THREE.NearestFilter; pix.generateMipmaps = false; pix.colorSpace = THREE.SRGBColorSpace;
  const glass = new THREE.ShaderMaterial({ vertexShader: BAKED_VERT, fragmentShader: GLASS_FRAG, side: THREE.DoubleSide,
    uniforms: { tPix: { value: pix }, uTime: { value: 0 }, uBright: { value: 1 }, uMode: { value: 0 } } });
  node.GLASS.material = glass;

  // ------------------------------------------------------------ desk mouse, its shadow and cable
  const mouse = new THREE.Group(); scene.add(mouse);
  const REST = B(3.888, -4.25, 0);
  for (const n of ['MOUSE_BODY', 'MOUSE_LEFT']) { scene.attach(node[n]); node[n].position.sub(REST); mouse.add(node[n]); }
  const leftY = node.MOUSE_LEFT.position.y;
  const multiply = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.ZeroFactor };
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.6), new THREE.MeshBasicMaterial({ map: tex['mouse-shadow'], ...multiply, toneMapped: false }));
  shadow.rotation.set(-Math.PI / 2, 0, -0.1396); mouse.add(shadow); shadow.position.y = 0.0535;
  const uPull = { value: new THREE.Vector3() };
  scene.add(...cable(manifest.cable, uPull, multiply, uLamp));

  // ------------------------------------------------------------ hit areas
  const box = (min, max, name) => { const b = new THREE.Box3().setFromPoints([min, max]), m = new THREE.Mesh(new THREE.BoxGeometry(...b.getSize(new THREE.Vector3()).toArray())); b.getCenter(m.position); m.name = name; m.updateMatrixWorld(); return m; };
  const hits = [
    box(B(-5.1, -0.95, 2.6), B(-3.55, 0.6, 3.75), 'lamp'), box(B(-5.25, -0.1, 0.9), B(-4.15, 1, 2.6), 'lamp'),
    box(B(1.5, -1.9, 1.75), B(1.95, -1.6, 2.06), 'power'), box(B(0.6, -2, 1.74), B(0.96, -1.6, 2.12), 'bright'), box(B(1.0, -2, 1.74), B(1.36, -1.6, 2.12), 'colour'),
  ];
  const ray = new THREE.Raycaster();
  // Flat stand-in for the glass, so the pixel cursor keeps tracking just outside it.
  const plane = (() => {
    const g = node.GLASS.geometry, p = g.attributes.position, u = g.attributes.uv, pick = (a, b) => {
      let best = 9, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { const d = Math.hypot(u.getX(i) - a, u.getY(i) - b); if (d < best) { best = d; v.fromBufferAttribute(p, i); } }
      return node.GLASS.localToWorld(v.clone()); };
    node.GLASS.updateWorldMatrix(true, false);
    const l = pick(0, 0.5), r = pick(1, 0.5), t = pick(0.5, 0), b = pick(0.5, 1), c = pick(0.5, 0.5);
    const U = r.clone().sub(l), V = b.clone().sub(t), n = V.clone().cross(U).normalize();
    if (n.z < 0) n.negate();
    const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(n, l.clone().add(r).multiplyScalar(0.5));
    return { plane, l, t, U, V, n, c };
  })();

  // ------------------------------------------------------------ camera
  const HOME = B(-2.5, -16.9, 5.5), LOOK = HOME.clone().add(new THREE.Vector3(0, 0, -1).applyEuler(new THREE.Euler(1.3759 - Math.PI / 2, 0, 0)).applyAxisAngle(new THREE.Vector3(0, 1, 0), -0.161).multiplyScalar(14));
  const camera = new THREE.PerspectiveCamera(30.6, 16 / 9, 0.1, 80);
  const look = new THREE.Vector3(), eye = new THREE.Vector3();
  let vw = 1, vh = 1, narrow = 0;

  // ------------------------------------------------------------ post-processing targets
  const caps = renderer.capabilities;
  const rt = (o = {}) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, ...o });
  const main = rt({ depthBuffer: true, samples: Math.min(4, caps.maxSamples || 4) }), b1a = rt(), b1b = rt(), b2a = rt(), b2b = rt();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false;
  const qScene = new THREE.Scene(); qScene.add(quad); const qCam = new THREE.Camera();
  const pass = (frag, uniforms) => new THREE.ShaderMaterial({ vertexShader: QUAD_VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false });
  const bright = pass(BRIGHT_FRAG, { tMap: { value: main.texture }, uPx: { value: new THREE.Vector2() } });
  const blur = pass(BLUR_FRAG, { tMap: { value: null }, uDir: { value: new THREE.Vector2() } });
  const final = pass(FINAL_FRAG, { tMap: { value: main.texture }, tB1: { value: b1a.texture }, tB2: { value: b2a.texture }, tLut: { value: lut }, uBloom: { value: 1 }, uTime: { value: 0 } });
  const run = (m, target) => { quad.material = m; renderer.setRenderTarget(target); renderer.render(qScene, qCam); };
  const blurTo = (src, tmp, dst, s) => {
    blur.uniforms.tMap.value = src.texture; blur.uniforms.uDir.value.set(s / dst.width, 0); run(blur, tmp);
    blur.uniforms.tMap.value = tmp.texture; blur.uniforms.uDir.value.set(0, s / dst.height); run(blur, dst);
  };

  let quality = 1;
  function resize() {
    vw = canvas.clientWidth || innerWidth; vh = canvas.clientHeight || innerHeight;
    const dpr = Math.min(devicePixelRatio || 1, 2) * quality;
    renderer.setPixelRatio(dpr); renderer.setSize(vw, vh, false);
    const w = Math.round(vw * dpr), h = Math.round(vh * dpr);
    main.setSize(w, h);
    const q = h > 900 ? 4 : 2, e = q * 4;
    b1a.setSize(w / q | 0, h / q | 0); b1b.setSize(w / q | 0, h / q | 0); b2a.setSize(w / e | 0, h / e | 0); b2b.setSize(w / e | 0, h / e | 0);
    bright.uniforms.uPx.value.set(q / 4 / w, q / 4 / h);
    camera.aspect = vw / vh;
    // Wide screens keep Blender's framing; tall ones hold the monitor, keyboard and mouse in view.
    const base = Math.tan(THREE.MathUtils.degToRad(30.6 / 2)), needW = lerp(base * 16 / 9, 0.285, clamp((16 / 9 - camera.aspect) / 1.1, 0, 1));
    narrow = clamp((1.5 - camera.aspect) / 0.9, 0, 1);
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.max(base * (1 - narrow * 0.1), needW / camera.aspect)));
    camera.updateProjectionMatrix(); dirty = 3;
  }

  // ------------------------------------------------------------ state
  const st = { power: 1, on: true, lamp: 1, lampOn: true, bright: 1, level: 1, mode: 0, typed: '', phase: 'idle', load: 0, hover: null, down: false, zoom: 0, zoomTo: 0 };
  const cur = { x: 90, y: 72 }, ptr = { x: 0, y: 0, in: false, seen: false, raw: { x: 0.9, y: 0.95 } };
  const par = { x: 0, y: 0 }, desk = new THREE.Vector3(), knob = { b: 0, c: 0 }, press = new Float32Array(NKEYS), held = new Float32Array(NKEYS);
  let dirty = 3, auto = null, btnDip = 0, powerDip = 0, last = performance.now(), idleAt = last, tick = -1, dead = false;
  const v2 = new THREE.Vector2(), hitP = new THREE.Vector3();

  function aim(cx, cy) {
    const r = canvas.getBoundingClientRect();
    ptr.x = clamp((cx - r.left) / r.width * 2 - 1, -1, 1); ptr.y = clamp(1 - (cy - r.top) / r.height * 2, -1, 1);
    ray.setFromCamera(v2.set(ptr.x, ptr.y), camera);
    const g = ray.intersectObject(node.GLASS, false)[0];
    let u, v;
    if (g) { u = g.uv.x; v = g.uv.y; } else if (ray.ray.intersectPlane(plane.plane, hitP)) {
      u = hitP.clone().sub(plane.l).dot(plane.U) / plane.U.lengthSq(); v = hitP.clone().sub(plane.t).dot(plane.V) / plane.V.lengthSq();
    } else return null;
    ptr.raw.x = u; ptr.raw.y = v; ptr.in = !!g && u > 0 && u < 1 && v > 0 && v < 1;
    if (ptr.in) return 'screen';
    const h = ray.intersectObjects(hits, false)[0];
    if (h) return h.object.name;
    const k = ray.intersectObject(node.KEYS, false)[0];
    if (k) return 'key:' + Math.round(node.KEYS.geometry.attributes._key.getX(k.face.a));
    return null;
  }
  const buttonHot = () => st.on && st.phase === 'idle' && (st.focus || (auto ? auto.hot : ptr.seen && ptr.in && overButton(cur)));

  function pressKey(i, on) {
    if (i == null) return; held[i] = on ? 1 : 0; dirty = 3;
    if (!on || !st.on || st.phase !== 'idle') return;
    const code = KEY_CODES[i], ch = charFor(code);
    if (code === 'Enter') { activate(); } else if (code === 'Backspace') st.typed = st.typed.slice(0, -1);
    else if (code === 'Escape') st.typed = ''; else if (ch) st.typed = (st.typed + ch).slice(-40);
  }
  /** Walk the pixel cursor to READ ME, press it, then open. Used for touch, keyboard and the HTML link. */
  function activate() {
    if (st.phase !== 'idle') return;
    if (!st.on) { setPower(true); setTimeout(activate, 700); return; }
    if (reduced) { open(); return; }
    const t0 = performance.now(), from = { ...cur }, far = Math.hypot(from.x - 66, from.y - 44);
    auto = { from, to: { x: 66, y: 44 }, t0, ms: clamp(far * 13, 120, 750), hot: false, then: () => { auto = { hold: true, hot: true }; pressRead(); setTimeout(release, 190); } };
  }
  function pressRead() { st.down = true; st.phase = 'down'; dirty = 3; }
  function release() { if (st.phase !== 'down') return; st.down = false; st.phase = 'loading'; st.load = 0; }
  function open() { st.phase = 'open'; st.zoomTo = reduced ? 0 : 1; auto = null; st.told = reduced; if (reduced) onOpen(); }
  function close() { st.phase = 'idle'; st.zoomTo = 0; st.load = 0; st.typed = ''; idleAt = performance.now(); auto = null; dirty = 3; }
  function setPower(v) { st.on = v; powerDip = 1; dirty = 3; if (v) st.typed = ''; }
  function act(what) {
    if (what === 'lamp') st.lampOn = !st.lampOn;
    else if (what === 'power') setPower(!st.on);
    else if (what === 'bright') st.level = (st.level + 1) % 3;
    else if (what === 'colour') st.mode = (st.mode + 1) % 3;
    dirty = 3;
  }

  // ------------------------------------------------------------ input
  let downOn = null, touch = false; const gone = new AbortController(), on = { signal: gone.signal };
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    touch = false; ptr.seen = true; idleAt = performance.now(); if (auto && !auto.hold) auto = null;
    const h = aim(e.clientX, e.clientY); st.hover = h;
    canvas.style.cursor = h === 'screen' ? (st.on ? 'none' : 'pointer') : h ? 'pointer' : 'default'; onHover(h); dirty = 3;
  });
  canvas.addEventListener('pointerleave', () => { st.hover = null; ptr.x = ptr.y = 0; ptr.in = false; });
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button || st.phase !== 'idle') return;
    touch = e.pointerType === 'touch'; idleAt = performance.now();
    const h = downOn = aim(e.clientX, e.clientY); btnDip = 1; dirty = 3;
    if (touch) { ptr.x = ptr.y = 0; }
    if (h === 'screen') {
      if (!st.on) return setPower(true);
      const p = { x: ptr.raw.x * W, y: ptr.raw.y * H };
      if (touch) { if (overButton(p)) activate(); else auto = { from: { ...cur }, to: p, t0: performance.now(), ms: 350, hot: false, then: () => { auto = null; } }; }
      else { cur.x = p.x; cur.y = p.y; if (overButton(p)) pressRead(); }
    } else if (h?.startsWith('key:')) pressKey(+h.slice(4), true); else if (h) act(h);
  });
  const up = () => { if (downOn?.startsWith?.('key:')) pressKey(+downOn.slice(4), false); downOn = null; btnDip = 0; if (!auto?.hold) release(); dirty = 3; };
  addEventListener('pointerup', up, on); addEventListener('pointercancel', up, on);
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || st.phase === 'open' || e.target.closest?.('a,button,input,textarea')) return;
    const i = KEY_INDEX[e.code]; if (i == null || e.code === 'Tab' || /^F\d/.test(e.code)) return;
    if (e.code === 'Space' || e.code === 'Slash' || e.code === 'Quote' || e.code === 'Backspace') e.preventDefault();
    if (!e.repeat || e.code === 'Backspace') pressKey(i, true); idleAt = performance.now();
  }, on);
  addEventListener('keyup', (e) => { const i = KEY_INDEX[e.code]; if (i != null) { held[i] = 0; dirty = 3; } }, on);
  addEventListener('blur', () => held.fill(0), on);

  // ------------------------------------------------------------ frame
  const GLOW = { on: [1, 0.62, 0.25], hover: [1.15, 0.74, 0.32], off: [0.3, 0.3, 0.26], pressed: [1.1, 0.38, 0.14] };
  const glowTo = new THREE.Color(), PHOS = [[1, 1, 1], [0.16, 0.9, 0.3], [1, 0.5, 0.08]];
  function step(now, dt) {
    const k = (r) => 1 - Math.exp(-dt * r), t = now / 1000;
    // the cursor walks by itself on phones, when idle and for keyboard users
    if (!auto && st.phase === 'idle' && st.on && !reduced && !st.typed && (!ptr.seen || touch) && now - idleAt > 3500) {
      const near = cur.y > 60; idleAt = now;
      auto = { from: { ...cur }, to: near ? { x: 66, y: 46 } : { x: 92, y: 71 }, t0: now, ms: 1500, hot: false, then: () => { auto = null; } };
    }
    if (auto?.to) {
      const p = clamp((now - auto.t0) / auto.ms, 0, 1), q = ease(p);
      cur.x = lerp(auto.from.x, auto.to.x, q); cur.y = lerp(auto.from.y, auto.to.y, q) - Math.sin(p * Math.PI) * 4;
      auto.hot = overButton(cur) && !!auto.then; if (p >= 1) { const f = auto.then; f(); } dirty = 3;
    } else if (!auto && ptr.seen && !touch && st.phase !== 'open') { cur.x = clamp(ptr.raw.x * W, 1, W - 3); cur.y = clamp(ptr.raw.y * H, 1, H - 4); }

    if (st.phase === 'loading') { st.load = Math.min(1, st.load + dt / 0.85); if (st.load >= 1) open(); dirty = 3; }
    st.power = st.on ? Math.min(1, st.power + dt * 3.2) : Math.max(0, st.power - dt * 6);

    // desk mouse follows the cursor; it drifts a touch further when the pointer leaves the screen
    const soft = (v) => v < 0 ? -0.05 * Math.tanh(-v) : v > 1 ? 1 + 0.05 * Math.tanh(v - 1) : v;
    const free = !auto && ptr.seen && !touch, nx = free ? soft(ptr.raw.x) : cur.x / W, ny = free ? soft(ptr.raw.y) : cur.y / H;
    const tx = lerp(3.05, 4.06, nx), ty = lerp(-3.5, -4.32, ny), target = B(tx, ty, 0).sub(REST), before = desk.x;
    desk.lerp(target, k(16)); if (desk.distanceToSquared(target) > 1e-6) dirty = 3;
    mouse.position.copy(REST).add(desk); uPull.value.copy(desk);
    mouse.rotation.y = lerp(mouse.rotation.y, clamp(-(desk.x - before) / Math.max(dt, 0.008) * 0.05, -0.12, 0.12), k(10));
    const dip = st.phase === 'down' || btnDip ? 1 : 0; node.MOUSE_LEFT.position.y = lerp(node.MOUSE_LEFT.position.y, leftY - dip * 0.028, k(40));

    for (let i = 0; i < NKEYS; i++) { const n = lerp(press[i], held[i], k(held[i] ? 45 : 22)); if (Math.abs(n - press[i]) > 1e-3) dirty = 3; press[i] = n; }
    uPress.value.set(press);

    powerDip = Math.max(0, powerDip - dt * 5); node.POWER_BTN.position.z = powerZ - Math.sin(powerDip * Math.PI) * 0.035;
    const kb = (st.level - 1) * -0.8, kc = st.mode * -0.9;
    knob.b = lerp(knob.b, kb, k(12)); knob.c = lerp(knob.c, kc, k(12));
    spin(node.KNOB_BRT, knob.b); spin(node.KNOB_CON, knob.c);
    st.bright = lerp(st.bright, [0.45, 1, 1.5][st.level], k(12));
    st.lamp = lerp(st.lamp, st.lampOn ? 1 : 0, k(14)); uLamp.value = st.lamp;
    if (Math.abs(knob.b - kb) + Math.abs(knob.c - kc) + Math.abs(st.lamp - (st.lampOn ? 1 : 0)) > 0.002 || powerDip) dirty = 3;

    // redraw the pixel screen at 12 fps, or at once when something changed
    const hot = buttonHot(), blinkOn = (t % 1) < 0.5 || reduced;
    const button = st.phase === 'down' ? 'pressed' : st.phase === 'loading' ? (Math.floor(st.load * 5) % 2 ? 'pressed' : 'on') : st.phase === 'open' ? 'on' : hot ? 'hover' : blinkOn || st.typed ? 'on' : 'off';
    const n = Math.floor(t * 12);
    if (n !== tick || dirty) {
      tick = n; if (!reduced) dirty = Math.max(dirty, 1);
      const show = auto || (ptr.seen && !touch ? ptr.in : true);
      screen.draw({ t: reduced ? 1 : t, power: st.power, mode: st.phase === 'loading' || st.phase === 'open' ? 'loading' : 'idle', load: st.load, button, typed: st.typed,
        dimText: !hot && !reduced && (t % 1) > 0.66, cursor: show && st.phase !== 'open' ? cur : null }); pix.needsUpdate = true;
    }
    const g = GLOW[button], ph = PHOS[st.mode], lit = 0.5 * st.power * st.bright * (st.mode ? 1.1 : 1), m = Math.max(...g);
    glowTo.setRGB(st.mode ? m * ph[0] : g[0], st.mode ? m * ph[1] : g[1], st.mode ? m * ph[2] : g[2]).multiplyScalar(lit);
    uTint.value.lerp(glowTo, k(22));
    glass.uniforms.uTime.value = reduced ? 0 : t % 100; glass.uniforms.uBright.value = st.bright; glass.uniforms.uMode.value = st.mode;
    ledPower.uniforms.uSelf.value = uLed.value = st.on ? 1 : 0.02; ledDrive.uniforms.uSelf.value = st.phase === 'loading' ? (Math.floor(t * 14) % 3 ? 1.6 : 0.2) : 0.8;

    // camera: gentle parallax, and a push into the glass when READ ME opens
    if (!reduced) { par.x = lerp(par.x, ptr.x, k(3.5)); par.y = lerp(par.y, ptr.y, k(3.5)); if (Math.hypot(par.x - ptr.x, par.y - ptr.y) > 0.002) dirty = 3; }
    if (st.phase === 'open' && !st.told && st.zoom > 0.8) { st.told = true; onOpen(); }
    if (st.zoom !== st.zoomTo) { st.zoom = st.zoomTo > st.zoom ? Math.min(1, st.zoom + dt / 1.15) : Math.max(0, st.zoom - dt / 0.9); dirty = 3; }
    const z = ease(st.zoom), calm = 1 - z;
    eye.copy(HOME); eye.x += par.x * 0.75 * calm + narrow * 2.1; eye.y += par.y * 0.35 * calm; eye.z += narrow * 0.4;
    look.copy(LOOK); look.x += narrow * 0.62; look.y -= narrow * 0.55;
    if (z) {
      const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), d = Math.min(1.2 / half, 1.6 / (half * camera.aspect)) * 0.96;
      eye.lerp(hitP.copy(plane.c).addScaledVector(plane.n, d), z); look.lerp(plane.c, Math.min(1, z * 1.35));
    }
    if (narrow) camera.setViewOffset(vw, vh, 0, -vh * 0.2 * narrow * calm, vw, vh); // tall screens: slide the desk edge to the bottom
    else if (camera.view) camera.clearViewOffset();
    camera.position.copy(eye); camera.lookAt(look); camera.updateMatrixWorld();
  }
  const spinQ = new THREE.Quaternion(), axis = new THREE.Vector3(0, 0, 1);
  function spin(o, a) { o.quaternion.copy(o.userData.q ??= o.quaternion.clone()).premultiply(spinQ.setFromAxisAngle(axis, a)); }
  const powerZ = node.POWER_BTN.position.z;

  function draw(now) {
    renderer.setRenderTarget(main); renderer.render(scene, camera);
    if (final.uniforms.uBloom.value) { run(bright, b1b); blurTo(b1b, b2b2(), b1a, 1); blurTo(b1a, b2b, b2a, 1); blurTo(b2a, b2b, b2a, 1.7); }
    final.uniforms.uTime.value = reduced ? 0 : (now / 1000) % 10; run(final, null);
  }
  const spare = rt(); const b2b2 = () => { if (spare.width !== b1a.width || spare.height !== b1a.height) spare.setSize(b1a.width, b1a.height); return spare; };

  // Drop resolution, then bloom, if a device can't keep up.
  let slow = 0, seen = 0;
  function watch(dt) { if (dt > 0.2) return; seen++; if (seen < 20) return; slow = dt > 0.03 ? slow + 1 : Math.max(0, slow - 0.5); if (slow > 25) { slow = 0; seen = 0; if (quality > 0.55) { quality *= 0.75; resize(); } else final.uniforms.uBloom.value = 0; } }
  function frame(now) {
    if (dead) return; requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000); if (dirty > 1) watch((now - last) / 1000); last = now;
    if (st.phase === 'open' && st.zoom === 1) return;
    step(now, dt); if (dirty > 0) { dirty--; draw(now); }
  }
  const ro = new ResizeObserver(resize); ro.observe(canvas); resize();
  return {
    start() { last = idleAt = performance.now(); requestAnimationFrame(frame); }, activate, close, act,
    focus(v) { st.focus = v; dirty = 3; },
    openNow() { st.phase = 'open'; st.told = true; st.zoom = st.zoomTo = reduced ? 0 : 1; },
    /** The visitor went on to the site: stop drawing and hand the graphics memory back. */
    dispose() { dead = true; gone.abort(); ro.disconnect(); renderer.dispose(); renderer.forceContextLoss(); },
    /** Used by the tests: jump the clock and draw one frame. */
    debug: { st, cur, ptr, aim, step, draw, resize, camera, renderer, setPointer(x, y) { ptr.seen = true; st.hover = aim(x, y); return st.hover; }, freeze() { dead = true; } },
  };
}

function expand(rgb) { const n = rgb.length / 3, o = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { o[i * 4] = rgb[i * 3]; o[i * 4 + 1] = rgb[i * 3 + 1]; o[i * 4 + 2] = rgb[i * 3 + 2]; o[i * 4 + 3] = 255; } return o; }

/** The mouse cable: a tube whose near end follows the mouse, with Blender's "smooth" hook falloff. */
function cable(points, uPull, multiply, uLamp) {
  const pts = points.map((p) => B(...p)), hook = pts[0], R = 6, r = 0.028;
  const curve = new THREE.CatmullRomCurve3(pts), geo = new THREE.TubeGeometry(curve, 110, r, R);
  const w = new Float32Array(geo.attributes.position.count), c = new THREE.Vector3();
  for (let i = 0; i <= 110; i++) { curve.getPointAt(i / 110, c); const t = clamp(1 - c.distanceTo(hook) / 2, 0, 1), f = t * t * (3 - 2 * t); for (let j = 0; j <= R; j++) w[i * (R + 1) + j] = f; }
  // everything past the hook belongs to the mouse and moves with it fully
  const iMax = [...Array(111).keys()].reduce((a, i) => (w[i * (R + 1)] > w[a * (R + 1)] ? i : a), 0), mouseEnd = curve.getPointAt(0).distanceTo(hook) < curve.getPointAt(1).distanceTo(hook) ? 0 : 110;
  for (let i = Math.min(iMax, mouseEnd); i <= Math.max(iMax, mouseEnd); i++) for (let j = 0; j <= R; j++) w[i * (R + 1) + j] = 1;
  geo.setAttribute('aPull', new THREE.BufferAttribute(w, 1));
  const vert = (flat) => `attribute float aPull; uniform vec3 uPull; varying vec3 vN; varying vec3 vP;
    void main() { vN = normal; vec3 p = position + uPull * aPull; ${flat ? 'p.y = mix(0.004, 0.0545, step(2.55, p.x) * step(2.9, p.z)); p += normal * 0.02 * vec3(1.0, 0.0, 1.0) + vec3(0.035, 0.0, 0.0);' : ''} vP = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`;
  const tube = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: { uPull, uLamp }, vertexShader: vert(false), fragmentShader: `uniform float uLamp; varying vec3 vN; varying vec3 vP;
    void main() { vec3 n = normalize(vN); float key = max(0.0, dot(n, normalize(vec3(-0.5, 0.7, 0.5)))), teal = max(0.0, dot(n, normalize(vec3(0.4, 0.6, -0.7))));
      vec3 alb = vec3(0.42, 0.33, 0.23); gl_FragColor = vec4(alb * (vec3(0.035, 0.045, 0.055) + vec3(0.42, 0.34, 0.25) * key + vec3(0.05, 0.16, 0.19) * teal), 1.0); }` }));
  const shade = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: { uPull }, vertexShader: vert(true), fragmentShader: 'void main() { gl_FragColor = vec4(vec3(0.62), 1.0); }', ...multiply }));
  tube.frustumCulled = shade.frustumCulled = false; shade.renderOrder = 1;
  return [tube, shade];
}

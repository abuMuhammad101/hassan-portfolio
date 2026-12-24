// Hassan's 3D memoji for the message button: loads the model, then draws only
// while something is moving. index.ts decides what it should do and when.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { LEAN, WAVE, ease, waveAt } from "./wave";

export interface Memoji {
  /** Where to look, from -1 to 1 on each axis; 0, 0 is straight at the visitor. */
  look(x: number, y: number): void;
  /** Raise the hand and wave, about two and a half seconds. */
  wave(): void;
  /** 0 is the resting smile, 1 the widest. */
  smile(amount: number): void;
  /** Tilt the head to one side, in radians. */
  tilt(angle: number): void;
  /** Stop drawing while nobody can see it. */
  sleep(asleep: boolean): void;
  /** Draw one frame of the resting head, or of the raised hand alone. For the pictures in public/memoji. */
  still(part?: "head" | "hand"): void;
}

const { clamp, damp } = THREE.MathUtils;
/** The canvas in CSS pixels, with the head's centre and height inside it. Matches .me canvas in ChatWidget. */
const W = 176,
  H = 132,
  HEAD_X = 128,
  HEAD_Y = 77,
  HEAD_H = 68;

function iris() {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d")!;
  g.scale(0.5, 0.5);
  const disc = (x: number, y: number, r: number, fill: string | CanvasGradient) => {
    g.fillStyle = fill;
    g.beginPath();
    g.arc(x, y, r, 0, 7);
    g.fill();
  };
  g.fillStyle = "#fbf8f4";
  g.fillRect(0, 0, 512, 512);
  const brown = g.createLinearGradient(0, 120, 0, 400);
  brown.addColorStop(0, "#2c1711");
  brown.addColorStop(0.5, "#4a281b");
  brown.addColorStop(1, "#74432a");
  disc(256, 256, 150, "#1d0f0a");
  disc(256, 256, 141, brown);
  disc(256, 250, 85, "#0d0c0d");
  disc(200, 206, 36, "#f1f1f0");
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.flipY = false;
  map.anisotropy = 4;
  return map;
}

export async function createMemoji(canvas: HTMLCanvasElement, src: string): Promise<Memoji> {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  // The head is small, so it is always drawn at twice its size or more.
  renderer.setPixelRatio(clamp(devicePixelRatio, 2, 3));
  renderer.setSize(W, H, false);
  renderer.toneMapping = THREE.NeutralToneMapping;
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.5;
  pmrem.dispose();
  const key = new THREE.DirectionalLight(0xfffaf4, 1.1),
    rim = new THREE.DirectionalLight(0xe6f1ff, 2.2);
  key.position.set(-3, 4, 5);
  rim.position.set(2, 4, -4);
  scene.add(key, rim);

  const { scene: root } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(src);
  scene.add(root);
  root.updateMatrixWorld(true);
  const head = root.getObjectByName("HeadRig")!;
  const box = new THREE.Box3().setFromObject(head),
    mid = box.getCenter(new THREE.Vector3()),
    unit = HEAD_H / (box.max.y - box.min.y);

  // The head sits off-centre in the canvas to leave room for the hand. An offset
  // view keeps it drawn square to the lens all the same.
  const fov = 24,
    camera = new THREE.PerspectiveCamera(fov, (HEAD_X * 2) / (HEAD_Y * 2), 0.1, 60);
  camera.setViewOffset(HEAD_X * 2, HEAD_Y * 2, 0, 0, W, H);
  camera.position.set(mid.x, mid.y, HEAD_Y / unit / Math.tan(THREE.MathUtils.degToRad(fov / 2)));
  camera.lookAt(mid.x, mid.y, 0);

  const wrist = new THREE.Group(),
    hand = root.getObjectByName("Hand")!;
  wrist.position.set(-1.17, 0.2, 0.35);
  root.add(wrist);
  wrist.updateWorldMatrix(true, false);
  wrist.attach(hand);
  const raised = new THREE.Vector3(mid.x - 1.3, mid.y - 0.42, 0.35),
    tucked = new THREE.Vector3(mid.x - 0.35, mid.y - 0.75, -1);
  wrist.visible = false;

  const faces: THREE.Mesh[] = [],
    eyes: THREE.Texture[] = [];
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    if (m.morphTargetDictionary) faces.push(m);
    if (/^Eye[LR]/.test(m.name)) {
      const map = iris();
      eyes.push(map);
      m.material = new THREE.MeshStandardMaterial({ map, roughness: 0.6, vertexColors: !!m.geometry.attributes.color });
    }
  });
  const morph = (name: string, v: number) => {
    for (const m of faces) {
      const i = m.morphTargetDictionary![name];
      if (i !== undefined) m.morphTargetInfluences![i] = v;
    }
  };

  const want = { x: 0, y: 0, smile: 0, tilt: 0 },
    is = { x: 0, y: 0, ex: 0, ey: 0, smile: 0, tilt: 0 };
  let waving = -1,
    blinking = -1,
    asleep = false,
    frame = 0,
    last = 0,
    timer = 0;

  /** Move everything on by dt seconds. Returns whether anything is still moving. */
  function step(dt: number) {
    if (waving >= 0) waving += dt;
    if (waving > WAVE) waving = -1;
    const { lift, swing, turn, size } = waveAt(waving < 0 ? 0 : waving);
    wrist.visible = lift > 0.01;
    wrist.position.lerpVectors(tucked, raised, lift);
    wrist.rotation.z = turn;
    wrist.scale.setScalar(1.38 * size);

    let shut = 0;
    if (blinking >= 0) {
      blinking += dt;
      if (blinking > 0.22) blinking = -1;
      else shut = ease(clamp((1 - Math.abs(blinking / 0.11 - 1)) * 1.3, 0, 1));
    }
    morph("blink", shut);

    const smile = waving >= 0 ? 1 : want.smile;
    is.smile = damp(is.smile, smile, 9, dt);
    is.tilt = damp(is.tilt, want.tilt, 7, dt);
    // Eyes lead, the head follows.
    is.ex = damp(is.ex, want.x, 16, dt);
    is.ey = damp(is.ey, want.y, 16, dt);
    is.x = damp(is.x, want.x, 6, dt);
    is.y = damp(is.y, want.y, 6, dt);
    morph("smile", is.smile);
    head.rotation.set(is.y * 0.24, is.x * 0.48, is.tilt - swing * 0.14 - lift * 0.05);
    for (const t of eyes) t.offset.set(-is.ex * 0.1, -is.ey * 0.05);

    const far = Math.abs(is.x - want.x) + Math.abs(is.y - want.y) + Math.abs(is.smile - smile) + Math.abs(is.tilt - want.tilt);
    return waving >= 0 || blinking >= 0 || far > 0.004;
  }
  const draw = () => renderer.render(scene, camera);
  function run(now: number) {
    const dt = clamp((now - last) / 1000, 0, 0.05); // a frame's clock can start just before ours
    last = now;
    const moving = step(dt);
    draw();
    frame = moving && !asleep ? requestAnimationFrame(run) : 0;
  }
  function start() {
    if (frame || asleep) return;
    last = performance.now();
    frame = requestAnimationFrame(run);
  }
  function blinkLater() {
    clearTimeout(timer);
    if (asleep) return;
    timer = window.setTimeout(
      () => {
        blinking = 0;
        start();
        blinkLater();
      },
      2600 + Math.random() * 3600,
    );
  }

  step(0);
  draw();
  blinkLater();
  return {
    look(x, y) {
      want.x = clamp(x, -1, 1);
      want.y = clamp(y, -1, 1);
      start();
    },
    wave() {
      if (waving < 0) waving = 0;
      start();
    },
    smile(amount) {
      want.smile = amount;
      start();
    },
    tilt(angle) {
      want.tilt = angle;
      start();
    },
    sleep(value) {
      asleep = value;
      blinkLater();
      if (!value) start();
    },
    still(part = "head") {
      step(0);
      if (part === "hand") {
        head.visible = false;
        wrist.visible = true;
        wrist.position.copy(raised);
        wrist.rotation.z = LEAN;
        wrist.scale.setScalar(1.38);
      }
      draw();
      head.visible = true;
    },
  };
}

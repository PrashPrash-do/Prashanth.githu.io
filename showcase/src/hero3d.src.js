// Fan of thin glass cards showing real project screenshots. Built with: esbuild --bundle --minify --format=esm
import { WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, Shape, ExtrudeGeometry, ShapeGeometry, BufferGeometry, LineLoop,
  LineBasicMaterial, MeshPhysicalMaterial, MeshBasicMaterial, MeshStandardMaterial, TextureLoader, DataTexture,
  EquirectangularReflectionMapping, SRGBColorSpace, AdditiveBlending, AmbientLight, DirectionalLight } from 'three';

export async function start(host) {
  const renderer = new WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  const scene = new Scene(), camera = new PerspectiveCamera(30, 1, 0.1, 50), fan = new Group();

  // A tiny studio: two soft light boxes give the glass something to reflect.
  const W = 64, H = 32, px = new Uint8Array(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const box = (cx, cy, sx, sy) => Math.exp(-(((x - cx) / sx) ** 2) - (((y - cy) / sy) ** 2));
    const v = Math.min(255, 14 + 255 * (box(14, 22, 5, 6) + 0.6 * box(46, 25, 9, 3)));
    px.set([v, v, v, 255], (y * W + x) * 4);
  }
  const env = new DataTexture(px, W, H);
  env.mapping = EquirectangularReflectionMapping; env.colorSpace = SRGBColorSpace; env.needsUpdate = true;
  scene.environment = env;

  const rounded = (w, h, r) => {
    const s = new Shape(), x = -w / 2, y = -h / 2;
    s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
    s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
    s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
    return s;
  };
  const w = 1.3, h = 2.62, inW = w - 0.1, inH = h - 0.1;
  const slab = new ExtrudeGeometry(rounded(w, h, 0.15), { depth: 0.04, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 3, curveSegments: 10 });
  const face = new ShapeGeometry(rounded(inW, inH, 0.11), 10);
  const uv = face.attributes.uv, pos = face.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / inW + 0.5, pos.getY(i) / inH + 0.5);
  const edge = new BufferGeometry().setFromPoints(rounded(w, h, 0.15).getPoints(12));

  const glass = new MeshPhysicalMaterial({ color: 0xcfd4c4, roughness: 0.08, clearcoat: 1, transparent: true, opacity: 0.35 });
  const sheen = new MeshStandardMaterial({ color: 0x000000, roughness: 0.18, transparent: true, blending: AdditiveBlending, depthWrite: false });
  const line = new LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75 });

  const loader = new TextureLoader();
  const names = ['shop', 'health', 'profit', 'travel', 'phishing'];
  const textures = await Promise.all(names.map(n => loader.loadAsync(`img/tex/${n}.webp`)));
  textures.forEach((t, i) => {
    t.colorSpace = SRGBColorSpace;
    const k = i - 2, card = new Group(), body = new Group();
    const front = new Mesh(face, new MeshBasicMaterial({ map: t })); front.position.z = 0.054;
    const shine = new Mesh(face, sheen); shine.position.z = 0.056;
    const rim = new LineLoop(edge, line); rim.position.z = 0.054;
    body.add(new Mesh(slab, glass), front, shine, rim);
    body.position.y = 3.4; // swing around a pivot below the cards
    card.add(body); card.position.set(0, -3.4, -Math.abs(k) * 0.22); card.rotation.z = -k * 0.155;
    fan.add(card);
  });
  const sun = new DirectionalLight(0xffffff, 1.4); sun.position.set(-3, 4, 5);
  scene.add(fan, sun, new AmbientLight(0xffffff, 0.5));
  host.append(renderer.domElement);

  let visible = true, lean = 0, aim = 0;
  new IntersectionObserver(e => { visible = e[0].isIntersecting; }).observe(host);
  const size = () => {
    const cw = host.clientWidth, ch = host.clientHeight;
    renderer.setSize(cw, ch, false); camera.aspect = cw / ch;
    const half = Math.tan((camera.fov * Math.PI) / 360);
    camera.position.set(0, 0, Math.max(1.75 / half, 2.45 / (half * camera.aspect)));
    camera.updateProjectionMatrix();
  };
  new ResizeObserver(() => { size(); renderer.render(scene, camera); }).observe(host);
  window.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') aim = e.clientX / innerWidth - 0.5; }, { passive: true });
  size(); renderer.render(scene, camera);
  // Called from the page's single animation loop; draws nothing while off screen.
  return now => {
    if (!visible || document.hidden) return;
    lean += (aim - lean) * 0.05;
    fan.rotation.y = -0.22 + lean * 0.35 + Math.sin(now / 2600) * 0.05;
    renderer.render(scene, camera);
  };
}

import * as THREE from '../../player/vendor/three/three.module.min.js';

export const AREA = { x: 105, y: 255, w: 1260, h: 635 };
const vec = (p, y = 0.17) => new THREE.Vector3(p[0], y, p[1]);

export function experimentScene(stage, overlay) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.domElement.className = 'lab-webgl';
  stage.insertBefore(renderer.domElement, overlay);
  renderer.setClearColor(0xffffff);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#ffffff');
  const camera = new THREE.OrthographicCamera(-10, 10, 5, -5, 0.1, 100);
  camera.position.set(9, 12, 14);
  const target = new THREE.Vector3(0, 0, 0);
  camera.lookAt(target);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xabbec6, 2.4));
  const sun = new THREE.DirectionalLight(0xffffff, 3.1);
  sun.position.set(-5, 12, 4); sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 35 });
  sun.shadow.bias = -0.001;
  scene.add(sun);
  const materials = [], geometries = [];
  function material(settings) { const m = new THREE.MeshStandardMaterial(settings); materials.push(m); return m; }
  function mesh(geometry, mat, parent = scene) {
    geometries.push(geometry); const m = new THREE.Mesh(geometry, mat); parent.add(m); return m;
  }
  const wood = material({ color: '#d3c4ad', roughness: 0.9 });
  const white = material({ color: '#ffffff', roughness: 0.94 });
  const tray = mesh(new THREE.BoxGeometry(14.1, 0.24, 10.5), wood); tray.position.y = -0.11; tray.receiveShadow = true;
  const paper = mesh(new THREE.BoxGeometry(13.8, 0.035, 10.2), white); paper.position.y = 0.035; paper.receiveShadow = true;
  const glassMat = new THREE.MeshPhysicalMaterial({ color: '#c2e6ec', transparent: true, opacity: 0.3, roughness: 0.12, metalness: 0.05, depthWrite: false });
  materials.push(glassMat);
  const glass = mesh(new THREE.BoxGeometry(9.7, 1.35, 2.4), glassMat); glass.position.y = 0.74;
  const edgeGeo = new THREE.EdgesGeometry(glass.geometry); geometries.push(edgeGeo);
  const edgeMat = new THREE.LineBasicMaterial({ color: '#5897a4', transparent: true, opacity: 0.7 }); materials.push(edgeMat);
  const edges = new THREE.LineSegments(edgeGeo, edgeMat); glass.add(edges);
  const metal = material({ color: '#73838a', metalness: 0.65, roughness: 0.28 });
  const red = material({ color: '#b95236', roughness: 0.36 });
  const blue = material({ color: '#186a89', roughness: 0.36 });
  function pin(capMaterial, ghost = false) {
    const group = new THREE.Group(); scene.add(group);
    const body = mesh(new THREE.CylinderGeometry(0.037, 0.02, 1.18, 14), ghost ? capMaterial : metal, group);
    body.position.y = 0.67; body.castShadow = !ghost;
    const cap = mesh(new THREE.SphereGeometry(0.095, 20, 14), capMaterial, group); cap.position.y = 1.3; cap.castShadow = !ghost;
    return group;
  }
  const pins = [pin(red), pin(red), pin(blue), pin(blue)];
  const ghostMat = material({ color: '#bb7830', transparent: true, opacity: 0.64, roughness: 0.9 });
  const images = [pin(ghostMat, true), pin(ghostMat, true)];
  const rulerMat = material({ color: '#d2bf91', roughness: 0.86 });
  const ruler = mesh(new THREE.BoxGeometry(0.48, 0.075, 8.1), rulerMat); ruler.position.set(6.25, 0.11, 0); ruler.receiveShadow = true;
  const ticks = new THREE.Group(); scene.add(ticks);
  const tickMat = material({ color: '#687174' });
  for (let i = 0; i <= 40; i++) {
    const tick = mesh(new THREE.BoxGeometry(i % 5 === 0 ? 0.24 : 0.12, 0.01, 0.015), tickMat, ticks);
    tick.position.set(6.1, 0.154, -4 + i * 0.2);
  }
  const tackMat = material({ color: '#637b86', metalness: 0.4, roughness: 0.5 });
  for (const x of [-6.55, 6.55]) for (const z of [-4.8, 4.8]) {
    const t = mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.04, 16), tackMat); t.position.set(x, 0.1, z);
  }
  let transition = null, width = 0, height = 0, pixelRatio = 0, disposed = false, dirty = true;
  let mode = 'desk', renderCount = 0;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  function resize(view) {
    const ratio = Math.min(1.5, devicePixelRatio || 1);
    if (width === innerWidth && height === innerHeight && pixelRatio === ratio) return;
    width = innerWidth; height = innerHeight;
    pixelRatio = ratio; renderer.setPixelRatio(ratio); renderer.setSize(width, height);
    const aspect = AREA.w / AREA.h;
    camera.left = -5.2 * aspect; camera.right = 5.2 * aspect; camera.top = 5.2; camera.bottom = -5.2;
    camera.updateProjectionMatrix(); dirty = true;
  }
  function view(name, p, g, instant = false) {
    mode = name;
    let pos = new THREE.Vector3(9, 12, 14), at = new THREE.Vector3(0, 0, 0), up = new THREE.Vector3(0, 1, 0), zoom = 1.06;
    if (name === 'top') { pos.set(0, 22, 0); up.set(0, 0, -1); zoom = 1.02; }
    if (name === 'eye') {
      at = vec(g.exit, 0.72);
      pos = vec([g.exit[0] + g.u[0] * 15 + p.eye * 3.4, g.exit[1] + g.u[1] * 15], 0.72);
      zoom = 2.15;
    }
    transition = { t: 0, from: camera.position.clone(), to: pos, atFrom: target.clone(), atTo: at, upFrom: camera.up.clone(), upTo: up, zFrom: camera.zoom, zTo: zoom, duration: instant || reduced.matches ? 0 : 0.78 };
    dirty = true;
  }
  function orbit(dx, dy) {
    mode = 'free'; transition = null;
    const offset = camera.position.clone().sub(target);
    const sphere = new THREE.Spherical().setFromVector3(offset);
    sphere.theta -= dx * 0.006; sphere.phi = THREE.MathUtils.clamp(sphere.phi + dy * 0.005, 0.15, 1.48);
    camera.position.copy(target).add(new THREE.Vector3().setFromSpherical(sphere)); camera.up.set(0, 1, 0); camera.lookAt(target); camera.updateMatrixWorld(); dirty = true;
  }
  function draw(p, g, v, dt, boardView) {
    if (disposed) return;
    resize(boardView);
    if (transition) {
      transition.t += dt;
      const a = transition.duration ? Math.min(1, transition.t / transition.duration) : 1, e = a * a * (3 - 2 * a);
      camera.position.lerpVectors(transition.from, transition.to, e); target.lerpVectors(transition.atFrom, transition.atTo, e);
      camera.up.lerpVectors(transition.upFrom, transition.upTo, e).normalize(); camera.zoom = transition.zFrom + (transition.zTo - transition.zFrom) * e;
      camera.lookAt(target); camera.updateProjectionMatrix(); camera.updateMatrixWorld(); dirty = true;
      if (a === 1) transition = null;
    }
    glass.visible = v.glass > 0.01; glassMat.opacity = v.glass * 0.32; edgeMat.opacity = v.glass * 0.7;
    glass.scale.z = p.thickness / 2.4;
    const eyeMode = mode === 'eye';
    const showImages = eyeMode && v.glass > 0.01 && v.height > 0.8;
    pins.forEach((pin, i) => {
      pin.position.copy(vec(g.pins[i], 0)); pin.scale.setScalar(Math.max(0.001, v['pin' + (i + 1)]));
      pin.scale.y *= Math.max(0.001, v.height);
      pin.visible = v['pin' + (i + 1)] > 0.01 && v.height > 0.03 && !(i < 2 && showImages);
    });
    images.forEach((pin, i) => { pin.position.copy(vec(g.images[i], 0)); pin.visible = showImages && v['pin' + (i + 1)] > 0.8; });
    if (v.changed) dirty = true;
    if (!dirty || document.hidden) return;
    const { scale, ox, oy } = boardView;
    renderer.setScissorTest(false); renderer.clear();
    renderer.setViewport(ox + AREA.x * scale, height - oy - (AREA.y + AREA.h) * scale, AREA.w * scale, AREA.h * scale);
    renderer.setScissor(ox + AREA.x * scale, height - oy - (AREA.y + AREA.h) * scale, AREA.w * scale, AREA.h * scale);
    renderer.setScissorTest(true); renderer.render(scene, camera); renderCount++; dirty = false;
  }
  function project(p, y = 0.17) {
    const point = vec(p, y).project(camera);
    return [AREA.x + (point.x + 1) * AREA.w / 2, AREA.y + (1 - point.y) * AREA.h / 2];
  }
  function dispose() { if (disposed) return; disposed = true; renderer.dispose(); geometries.forEach(g => g.dispose()); materials.forEach(m => m.dispose()); }
  addEventListener('pagehide', dispose, { once: true });
  return { draw, view, orbit, project, invalidate: () => { dirty = true; }, canvas: renderer.domElement,
    get mode() { return mode; }, get moving() { return !!transition; }, get frames() { return renderCount; }, get rendererInfo() { return renderer.info.render; } };
}

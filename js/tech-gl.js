/* Technology section: the coloured Blender wafer (images/titanym-wafer.glb) in place of the flat
   canvas drawing. Scrolling takes it apart layer by layer; drag to spin it. Without WebGL the
   canvas drawing in index.html stays. */
import * as THREE from 'three';
import { GLTFLoader } from './vendor/jsm/loaders/GLTFLoader.js';
import { WaferView, supportsGL } from './wafer-gl.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const LAYERS = { rf: 'RF', sapphire: 'Sapphire', sige: 'SiGe' };

class TechView extends WaferView {
  resize() {
    const w = this.el.clientWidth, h = this.el.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    const phone = w < 600;
    // Fit the exploded stack. On desktop leave room on the right for the labels.
    const fitH = phone ? 3.0 : 3.1, fitW = phone ? 2.9 : 3.5;
    const fov = THREE.MathUtils.degToRad(this.camera.fov);
    const dist = Math.max(fitH / 2 / Math.tan(fov / 2), fitW / 2 / Math.tan(fov / 2) / this.camera.aspect) * 1.02;
    const elev = THREE.MathUtils.degToRad(phone ? 30 : 26);
    this.camera.position.set(0, Math.sin(elev) * dist, Math.cos(elev) * dist);
    this.camera.lookAt(0, 0, 0);
    if (phone) this.camera.clearViewOffset();
    else this.camera.setViewOffset(w, h, w * 0.1, 0, w, h);
    this.camera.updateProjectionMatrix();
  }
}

async function start() {
  const host = document.getElementById('techGl');
  if (!host || !supportsGL()) return;
  let gltf;
  try { gltf = await new GLTFLoader().loadAsync(host.dataset.src); } catch (e) { return; }
  const vis = host.parentElement;
  vis.classList.add('gl-on');
  const view = new TechView(host, gltf.scene, 'cut');
  new ResizeObserver(() => view.resize()).observe(host);
  new IntersectionObserver((es) => es.forEach((e) => { view.visible = e.isIntersecting; })).observe(host);

  const tech = document.getElementById('technology');
  const tags = [...vis.querySelectorAll('.lbl')];
  let last = performance.now();
  const loop = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    const r = tech.getBoundingClientRect();
    const p = clamp(-r.top / (r.height - innerHeight), 0, 1);
    view.cutaway = ease(clamp(p / 0.1, 0, 1));
    const phone = host.clientWidth < 600;
    view.explode = 0.12 + ease(clamp((p - 0.04) / 0.16, 0, 1)) * (phone ? 0.5 : 0.36);
    view.scrollYaw = -0.6 + p * 1.2;
    view.layer = tech.dataset.layer || 'all';
    if (view.visible) {
      view.update(dt, now / 1000);
      if (getComputedStyle(tags[0]).display !== 'none') {
        // One column of labels right of the model, leader lines back to each layer.
        const ox = host.offsetLeft, oy = host.offsetTop, vw = vis.clientWidth;
        const pts = tags.map((t) => view.edge(LAYERS[t.dataset.for]));
        const widest = Math.max(...tags.map((t) => t.querySelector('em').offsetWidth));
        const col = Math.min(Math.max(...pts.map((q) => q.x)) + ox + 48, vw - widest - 8);
        const ys = pts.map((q) => q.y + oy);
        const order = ys.map((y, i) => i).sort((a, b) => ys[a] - ys[b]);
        for (let k = 1; k < order.length; k++) ys[order[k]] = Math.max(ys[order[k]], ys[order[k - 1]] + 44);
        tags.forEach((t, i) => {
          const x = pts[i].x + ox + 8;
          t.style.setProperty('--lead', Math.max(20, col - x).toFixed(1) + 'px');
          t.style.transform = `translate(${x.toFixed(1)}px,${(ys[i] - 17).toFixed(1)}px)`;
          t.style.opacity = '';
        });
      }
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
start();

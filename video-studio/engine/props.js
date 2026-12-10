// Small props for the low-poly sets.
import * as THREE from 'three';

const flat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.7, metalness: 0.15, ...o });

/**
 * A hand lantern. Its origin is the top of the handle ring (where a hand
 * holds it), so it hangs straight down from that point; about 0.3 m tall.
 * hold(point): put the handle at a world point (the lantern stays upright).
 * setLit(k): 0 = dark, 1 = full flame (glass glow + a warm point light).
 */
export function makeLantern({ light = 2.4, distance = 6 } = {}) {
  const root = new THREE.Group();
  const metal = flat('#2f2b30');
  const add = (geo, m, pos, rot) => { const o = new THREE.Mesh(geo, m); o.position.set(...pos); if (rot) o.rotation.set(...rot); o.castShadow = true; root.add(o); return o; };
  add(new THREE.TorusGeometry(0.035, 0.006, 4, 10, Math.PI), metal, [0, -0.035, 0], [0, 0, Math.PI]);
  add(new THREE.CylinderGeometry(0.012, 0.012, 0.02, 6), metal, [0, -0.075, 0]);
  add(new THREE.ConeGeometry(0.085, 0.07, 6), metal, [0, -0.115, 0]);
  add(new THREE.CylinderGeometry(0.075, 0.075, 0.015, 6), metal, [0, -0.155, 0]);
  const glassMat = new THREE.MeshStandardMaterial({ color: '#ffe3a6', emissive: new THREE.Color('#ffc260'), emissiveIntensity: 0, flatShading: true, roughness: 0.3, transparent: true, opacity: 0.92 });
  const glass = add(new THREE.CylinderGeometry(0.058, 0.058, 0.13, 6), glassMat, [0, -0.228, 0]); glass.castShadow = false;
  const flameMat = new THREE.MeshBasicMaterial({ color: '#fff1c4' });
  const flame = add(new THREE.ConeGeometry(0.014, 0.045, 5), flameMat, [0, -0.225, 0]); flame.castShadow = false;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    add(new THREE.BoxGeometry(0.008, 0.135, 0.008), metal, [Math.cos(a) * 0.062, -0.228, Math.sin(a) * 0.062]);
  }
  add(new THREE.CylinderGeometry(0.075, 0.068, 0.025, 6), metal, [0, -0.305, 0]);
  const pl = new THREE.PointLight('#ffbf6b', 0, distance, 1.6); pl.position.set(0, -0.21, 0); root.add(pl);
  let lit = 0;
  function setLit(k, t = 0) {
    lit = k;
    const flick = 1 + 0.06 * Math.sin(t * 13.1) + 0.04 * Math.sin(t * 7.3 + 1.2);
    glassMat.emissiveIntensity = k * 1.5 * flick;
    pl.intensity = k * light * flick;
    flame.visible = k > 0.05; flame.scale.setScalar(0.8 + 0.25 * flick);
  }
  function hold(p, yaw = 0) { root.position.copy(p); root.rotation.set(0, yaw, 0); }
  return { root, light: pl, setLit, hold, get lit() { return lit; } };
}

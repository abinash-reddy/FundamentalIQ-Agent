"use client";
import { Environment, Lightformer, RoundedBox } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import * as THREE from "three";

export type SceneProps = { words: string[]; layers: [string, string, string]; mobile: boolean; still: boolean; dark: boolean; progress: RefObject<number>; onReady: () => void; onLost: () => void };

const INTRO = 2.8;
const clamp = (x: number) => Math.min(1, Math.max(0, x));
const out = (x: number) => 1 - (1 - clamp(x)) ** 4;
const phase = (t: number, start: number, len: number) => out((t - start) / len);
const BARS = [0.42, 0.56, 0.7, 0.92, 1.2];
const PROFIT = [0.12, 0.2, 0.26, 0.38, 0.52];

/** Words are drawn with the page's own fonts, which also shapes Hindi and Telugu correctly. */
function wordTexture(word: string, dark: boolean, plain = false) {
  const c = document.createElement("canvas");
  c.width = 512; c.height = 160;
  const g = c.getContext("2d")!;
  if (!plain) {
    g.fillStyle = dark ? "#19262A" : "#FFFFFF"; g.fillRect(0, 0, 512, 160);
    g.fillStyle = "#18A77A"; g.fillRect(0, 0, 10, 160);
  }
  g.fillStyle = dark ? "#F2F5F1" : "#10191B";
  const family = getComputedStyle(document.body).fontFamily;
  let size = 60;
  do { g.font = `500 ${size}px ${family}`; size -= 4; } while (g.measureText(word).width > 430 && size > 20);
  g.textBaseline = "middle"; g.fillText(word, 42, 84);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
function ledgerTexture() {
  const c = document.createElement("canvas");
  c.width = 512; c.height = 512;
  const g = c.getContext("2d")!;
  g.fillStyle = "#EEF1EA"; g.fillRect(0, 0, 512, 512);
  g.fillStyle = "#7E8B85";
  for (let i = 0; i < 15; i++) { g.globalAlpha = i % 5 === 4 ? 0.85 : 0.42; g.fillRect(44, 60 + i * 28, i % 5 === 4 ? 424 : 120 + ((i * 53) % 110), 5); g.fillRect(320, 60 + i * 28, 56, 5); g.fillRect(412, 60 + i * 28, 56, 5); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
function shadowTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const r = g.createRadialGradient(64, 64, 4, 64, 64, 64);
  r.addColorStop(0, "rgba(0,0,0,.5)"); r.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

const PANELS: [number, number, number][] = [[-2.05, 1.6, 0.4], [2.1, 1.95, -0.5], [1.9, -0.85, 0.9], [-1.9, -0.85, 0.9], [-0.5, 2.25, -1.1]];

function World({ words, layers, mobile, still, dark, progress, onReady, onLost }: SceneProps) {
  const { gl, camera, invalidate, size } = useThree();
  const root = useRef<THREE.Group>(null);
  const groups = useRef<(THREE.Group | null)[]>([]);
  const bars = useRef<THREE.InstancedMesh>(null);
  const profit = useRef<THREE.InstancedMesh>(null);
  const top = useRef<THREE.Group>(null);
  const ticks = useRef<THREE.InstancedMesh>(null);
  const ringGroup = useRef<THREE.Group>(null);
  const lattice = useRef<THREE.Group>(null);
  const panels = useRef<(THREE.Mesh | null)[]>([]);
  const tags = useRef<(THREE.Mesh | null)[]>([]);
  const pointer = useRef({ x: 0, y: 0 });
  const eased = useRef({ x: 0, y: 0, p: 0 });
  const time = useRef(still ? INTRO : 0);
  const ready = useRef(false);

  const res = useMemo(() => {
    const circle = new THREE.CatmullRomCurve3(Array.from({ length: 73 }, (_, i) => { const a = (i / 72) * Math.PI * 2; return new THREE.Vector3(Math.cos(a) * 2.35, 0, Math.sin(a) * 2.35); }));
    const ring = new THREE.TubeGeometry(circle, 160, 0.018, 6, false);
    const line = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(BARS.map((h, i) => new THREE.Vector3(-0.92 + i * 0.46, h + 0.28, -0.32))), 60, 0.018, 6, false);
    const pts: number[] = [], seg: number[] = [];
    const n = mobile ? 4 : 6;
    for (let x = 0; x < n; x++) for (let y = 0; y < 4; y++) for (let z = 0; z < 3; z++) {
      const p = [(x - (n - 1) / 2) * 1.5, (y - 1) * 1.35, -2.6 - z * 1.2];
      pts.push(...p);
      if (x < n - 1) seg.push(...p, p[0] + 1.5, p[1], p[2]);
      if (y < 3) seg.push(...p, p[0], p[1] + 1.35, p[2]);
    }
    const points = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    const lines = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(seg, 3));
    return { ring, line, points, lines, ledger: ledgerTexture(), shadow: shadowTexture() };
  }, [mobile]);
  // Joined text is compared instead of the arrays, so a re-render of the page does not redraw the textures.
  const wordKey = words.slice(0, mobile ? 3 : 5).join("\n"), layerKey = layers.join("\n");
  const wordMaps = useMemo(() => wordKey.split("\n").map((w) => wordTexture(w, dark)), [wordKey, dark]);
  const tagMaps = useMemo(() => layerKey.split("\n").map((w) => wordTexture(w, dark)), [layerKey, dark]);
  useEffect(() => () => { Object.values(res).forEach((r) => r.dispose()); }, [res]);
  useEffect(() => () => { [...wordMaps, ...tagMaps].forEach((t) => t.dispose()); }, [wordMaps, tagMaps]);

  useEffect(() => {
    const el = gl.domElement;
    const lost = (e: Event) => { e.preventDefault(); onLost(); };
    el.addEventListener("webglcontextlost", lost);
    return () => el.removeEventListener("webglcontextlost", lost);
  }, [gl, onLost]);

  // Rendering is on demand: input asks for a frame, and the idle drift runs only while the canvas can be seen.
  useEffect(() => {
    let visible = true;
    const wake = () => { if (visible && !document.hidden) invalidate(); };
    const move = (e: PointerEvent) => { pointer.current = { x: (e.clientX / innerWidth) * 2 - 1, y: (e.clientY / innerHeight) * 2 - 1 }; wake(); };
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; wake(); });
    io.observe(gl.domElement);
    const drift = still ? 0 : window.setInterval(wake, mobile ? 50 : 33);
    window.addEventListener("scroll", wake, { passive: true });
    if (!mobile && !still) window.addEventListener("pointermove", move, { passive: true });
    wake();
    return () => { io.disconnect(); window.clearInterval(drift); window.removeEventListener("scroll", wake); window.removeEventListener("pointermove", move); };
  }, [gl, invalidate, mobile, still]);

  const dummy = useMemo(() => new THREE.Object3D(), []);
  // In a tall frame the camera steps back and the floating words move inwards, so nothing is cut off.
  const aspect = size.width / Math.max(1, size.height);
  const back = Math.max(1, 0.96 / aspect), inward = Math.min(1, 0.62 + aspect * 0.16);
  useFrame((_, dt) => {
    const step = Math.min(dt, 0.05);
    if (!still) time.current += Math.min(dt, 0.25);
    const t = time.current;
    const e = eased.current;
    const k = still ? 1 : 1 - Math.exp(-step * 6);
    e.x += (pointer.current.x - e.x) * k; e.y += (pointer.current.y - e.y) * k; e.p += ((progress.current ?? 0) - e.p) * k;
    const drift = still ? 0 : Math.max(0, t - INTRO);

    if (root.current) root.current.rotation.set(e.y * 0.07, -0.62 + e.x * 0.07 + Math.sin(drift * 0.16) * 0.05, 0);
    const settle = phase(t, 0.2, 0.9);
    groups.current.forEach((g, i) => { if (g) { g.position.y = (1 - i) * (0.24 + e.p * 0.98) + (1 - settle) * (1 - i) * 0.7; g.rotation.y = (1 - settle) * (i - 1) * 0.5 + (1 - i) * e.p * 0.06; } });
    if (top.current) top.current.position.y = 0.24 + e.p * 0.98 + 0.16 + (1 - settle) * 0.7;
    const grow = phase(t, 0.6, 1);
    [[bars, BARS, -0.32, 0.23], [profit, PROFIT, 0.34, 0.23]].forEach(([ref, heights, z, w]) => {
      const m = (ref as RefObject<THREE.InstancedMesh | null>).current;
      if (!m) return;
      (heights as number[]).forEach((h, i) => { const s = Math.max(0.001, h * phase(t, 0.6 + i * 0.07, 0.8)); dummy.position.set(-0.92 + i * 0.46, s / 2, z as number); dummy.rotation.set(0, 0, 0); dummy.scale.set(w as number, s, 0.23); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); });
      m.instanceMatrix.needsUpdate = true;
    });
    res.line.setDrawRange(0, Math.floor((res.line.index!.count * grow) / 18) * 18);
    const draw = phase(t, 1.0, 1.1);
    res.ring.setDrawRange(0, Math.floor((res.ring.index!.count * draw) / 36) * 36);
    if (ticks.current) ticks.current.count = Math.max(1, Math.round(72 * draw));
    if (ringGroup.current) ringGroup.current.rotation.y = drift * 0.03;
    if (lattice.current) lattice.current.rotation.y = Math.sin(drift * 0.08) * 0.12;
    panels.current.forEach((m, i) => { if (!m) return; const a = phase(t, 1.4 + i * 0.1, 0.8); const [x, y, z] = PANELS[i]; m.position.set(x * inward * (0.6 + 0.4 * a), y * (inward < 1 ? 1.12 : 1) + Math.sin(drift * 0.5 + i * 1.7) * 0.05, z); (m.material as THREE.MeshBasicMaterial).opacity = a * (1 - clamp(e.p * 1.6)); m.visible = e.p < 0.62; m.quaternion.copy(camera.quaternion); });
    tags.current.forEach((m, i) => { if (!m) return; const a = clamp((e.p - 0.45) * 2.4); m.visible = a > 0.01; m.position.set(-1.1, (1 - i) * 1.22 + 0.25, 2.1); (m.material as THREE.MeshBasicMaterial).opacity = a; m.quaternion.copy(camera.quaternion); });
    const pull = 1 - phase(t, 0.4, 2.4);
    camera.position.set(0, 3.7 + pull * 0.9 - e.p * 1.1, 7.7 + pull * 2.2 + e.p * 0.6 + (mobile ? 0.7 : 0)).multiplyScalar(back);
    camera.lookAt(0, 0.42 - e.p * 0.3, 0);
    if (!ready.current) { ready.current = true; onReady(); }
    if (!still && t < INTRO + 0.1) invalidate();
  });

  useEffect(() => {
    const m = ticks.current;
    if (!m) return;
    for (let i = 0; i < 72; i++) { const a = (i / 72) * Math.PI * 2, long = i % 6 === 0; dummy.position.set(Math.cos(a) * 2.2, 0, Math.sin(a) * 2.2); dummy.rotation.set(0, -a, 0); dummy.scale.set(long ? 0.2 : 0.1, 0.014, 0.014); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); }
    m.instanceMatrix.needsUpdate = true;
  }, [dummy]);

  return (
    <>
      <ambientLight intensity={dark ? 0.35 : 0.9} />
      <directionalLight position={[4, 7, 4]} intensity={dark ? 1.7 : 1.5} color="#FFF6E6" />
      <directionalLight position={[-6, 2, -3]} intensity={dark ? 2.4 : 0.9} color="#18A77A" />
      <directionalLight position={[0, 1.5, 8]} intensity={0.35} />
      <Environment resolution={64} frames={1}><Lightformer intensity={1.6} position={[0, 4, 3]} scale={[8, 2, 1]} /><Lightformer intensity={1.2} color="#2BC795" position={[-5, 1, -2]} scale={[3, 5, 1]} /></Environment>
      <mesh rotation-x={-Math.PI / 2} position-y={-1.55}><planeGeometry args={[7, 6]} /><meshBasicMaterial map={res.shadow} transparent depthWrite={false} opacity={dark ? 0.8 : 0.3} /></mesh>
      <group ref={lattice}>
        <points geometry={res.points}><pointsMaterial size={0.045} color={dark ? "#4B625D" : "#A9B8AF"} /></points>
        <lineSegments geometry={res.lines}><lineBasicMaterial color={dark ? "#22302F" : "#DDE3DB"} /></lineSegments>
      </group>
      <group ref={root}>
        {[0, 1, 2].map((i) => (
          <group key={i} ref={(g) => { groups.current[i] = g; }}>
            {[0, 1].map((s) => <RoundedBox key={s} args={[3, 0.07, 2.1]} radius={0.03} smoothness={2} position={[s * 0.06, 0.06 - s * 0.12, s * 0.05]} rotation-y={s * 0.03}><meshStandardMaterial color={s ? "#2A3A3D" : "#E4E9E1"} roughness={s ? 0.42 : 0.92} metalness={s ? 0.75 : 0} /></RoundedBox>)}
            <mesh position-y={0.0975} rotation-x={-Math.PI / 2}><planeGeometry args={[2.86, 1.96]} /><meshStandardMaterial map={res.ledger} roughness={0.95} /></mesh>
          </group>
        ))}
        <group ref={top}>
          <instancedMesh ref={bars} args={[undefined, undefined, BARS.length]} frustumCulled={false}><boxGeometry /><meshStandardMaterial color="#18A77A" roughness={0.55} metalness={0.1} /></instancedMesh>
          <instancedMesh ref={profit} args={[undefined, undefined, PROFIT.length]} frustumCulled={false}><boxGeometry /><meshStandardMaterial color="#34474A" roughness={0.35} metalness={0.8} /></instancedMesh>
          <mesh geometry={res.line}><meshStandardMaterial color="#F2F5F1" roughness={0.5} /></mesh>
        </group>
        <group ref={ringGroup} position-y={0.12}>
          <mesh geometry={res.ring}><meshStandardMaterial color="#D6AA55" roughness={0.3} metalness={0.85} emissive="#7A5A1E" emissiveIntensity={0.45} /></mesh>
          <instancedMesh ref={ticks} args={[undefined, undefined, 72]} frustumCulled={false}><boxGeometry /><meshStandardMaterial color="#D6AA55" roughness={0.4} metalness={0.7} emissive="#7A5A1E" emissiveIntensity={0.45} /></instancedMesh>
        </group>
      </group>
      {wordMaps.map((m, i) => <mesh key={`w${i}`} ref={(x) => { panels.current[i] = x; }}><planeGeometry args={[1.18, 0.37]} /><meshBasicMaterial map={m} transparent opacity={0} toneMapped={false} /></mesh>)}
      {tagMaps.map((m, i) => <mesh key={`t${i}`} ref={(x) => { tags.current[i] = x; }} visible={false}><planeGeometry args={[1.5, 0.47]} /><meshBasicMaterial map={m} transparent opacity={0} toneMapped={false} depthTest={false} /></mesh>)}
    </>
  );
}

export default function Scene(props: SceneProps) {
  const [dpr] = useState<[number, number]>([1, props.mobile ? 1.25 : 1.75]);
  return (
    <Canvas frameloop="demand" dpr={dpr} camera={{ fov: 34, position: [0, 4.6, 9.9] }} gl={{ antialias: true, alpha: true, powerPreference: "low-power" }} style={{ touchAction: "pan-y", pointerEvents: "none" }} fallback={null}>
      <World {...props} />
    </Canvas>
  );
}

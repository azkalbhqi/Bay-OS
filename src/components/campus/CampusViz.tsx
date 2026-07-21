import React, { useRef, useEffect, useState } from "react";
import * as THREE from "three";
import { Activity } from "lucide-react";
import { BuildingConfig } from "../../data/buildings";
import { useBayOSStore } from "../../store/useBayOSStore";

interface CampusVizProps {
  buildings: BuildingConfig[];
}


const FLOOR_H = 1.05;

// Tower geometries matching MBFCDigitalTwin.jsx
const TOWERS_CONFIG = [
  { id: "bldg-a", name: "Tower 1", storeys: 33, pos: [-19, 5],  plate: "oct",     w: 5.2, d: 5.2, c: 1.7, crownDir: [1, 0] },
  { id: "bldg-b", name: "Tower 2", storeys: 50, pos: [0, -7],  plate: "hex",     w: 6.4, d: 5.0, c: 2.1, crownDir: [-1, 0] },
  { id: "bldg-c", name: "Tower 3", storeys: 46, pos: [18, 6],  plate: "rectang", w: 5.8, d: 5.0, c: 1.9, crownDir: [0, 1] },
];


const C = {
  teal: "#2dd4bf",
  orange: "#ff8c1a",
  glass: 0xa9c8ee,
  edge: 0x7ea4d0,
  edgeHot: 0xffc07a,
  lit: 0x9fe8dd,
  text: "#e6edf5",
};

// Extrude shape builders
function makePlate({ plate, w, d, c }: { plate: string; w: number; d: number; c: number }) {
  const s = new THREE.Shape();
  let p: [number, number][];
  if (plate === "oct") {
    p = [
      [-w + c, -d], [w - c, -d], [w, -d + c], [w, d - c],
      [w - c, d], [-w + c, d], [-w, d - c], [-w, -d + c]
    ];
  } else if (plate === "hex") {
    p = [
      [-w + c, -d], [w - c, -d], [w, 0], [w - c, d],
      [-w + c, d], [-w, 0]
    ];
  } else {
    p = [
      [-w, -d], [w - c, -d], [w, -d + c], [w, d],
      [-w + c, d], [-w, d - c]
    ];
  }
  s.moveTo(p[0][0], p[0][1]);
  p.slice(1).forEach((q) => s.lineTo(q[0], q[1]));
  s.closePath();
  return s;
}

export function CampusViz({
  buildings,
}: CampusVizProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const labelRefs = useRef<(HTMLDivElement | null)[]>([]);

  // Pull states from Zustand store
  const activeBuilding = useBayOSStore((state) => state.activeBuilding);
  const activeFloor = useBayOSStore((state) => state.activeFloor);
  const hovered = useBayOSStore((state) => state.hovered);
  const setHovered = useBayOSStore((state) => state.setHovered);
  const rotating = useBayOSStore((state) => state.activeBuilding !== "" /* state trigger helper or default state */);
  // We keep track of rotating locally or from local React state
  const [localRotating, setLocalRotating] = useState(true);

  // Synchronized refs for render loop
  const selRef = useRef({ building: activeBuilding, floor: activeFloor });
  const hovRef = useRef(hovered);
  const rotRef = useRef(localRotating);
  const buildingsRef = useRef(buildings);

  selRef.current = { building: activeBuilding, floor: activeFloor };
  hovRef.current = hovered;
  rotRef.current = localRotating;
  buildingsRef.current = buildings;

  useEffect(() => {
    // Imperative subscription to prevent react re-renders from reloading Three.js scene
    const unsubStore = useBayOSStore.subscribe((state) => {
      selRef.current = { building: state.activeBuilding, floor: state.activeFloor };
      hovRef.current = state.hovered;
    });
    const mount = mountRef.current;
    if (!mount) return;

    let W = mount.clientWidth;
    let H = mount.clientHeight;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(W, H);
    mount.appendChild(renderer.domElement);
    renderer.domElement.style.display = "block";
    renderer.domElement.style.cursor = "grab";
    renderer.domElement.style.touchAction = "none";

    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0x070b11, 90, 210);

    const camera = new THREE.PerspectiveCamera(42, W / H, 0.1, 1000);

    const world = new THREE.Group();
    scene.add(world);

    // Lights
    scene.add(new THREE.AmbientLight(0x51617a, 0.85));
    scene.add(new THREE.HemisphereLight(0xcfe0f5, 0x0e1420, 0.7));
    const key = new THREE.DirectionalLight(0xdcebff, 1.2);
    key.position.set(30, 60, 24);
    scene.add(key);

    const rim = new THREE.DirectionalLight(0x2dd4bf, 0.5);
    rim.position.set(-40, 20, -30);
    scene.add(rim);

    const glow = new THREE.PointLight(0xff8c1a, 0, 40, 2);
    world.add(glow);

    // Ground + Bay water decoration
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(600, 600),
      new THREE.MeshStandardMaterial({ color: 0x0a1018, roughness: 1 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.05;
    world.add(ground);

    const grid = new THREE.GridHelper(220, 55, 0x1b2a3d, 0x111a27);
    grid.material.transparent = true;
    grid.material.opacity = 0.4;
    world.add(grid);

    const water = new THREE.Mesh(
      new THREE.PlaneGeometry(240, 120),
      new THREE.MeshStandardMaterial({
        color: 0x0c2a33,
        emissive: 0x0a3b44,
        emissiveIntensity: 0.35,
        roughness: 0.25,
        metalness: 0.6,
        transparent: true,
        opacity: 0.9,
      })
    );
    water.rotation.x = -Math.PI / 2;
    water.position.set(0, 0.01, 46);
    world.add(water);

    // Podium (Marina Bay Link Mall basement)
    const podium = new THREE.Mesh(
      new THREE.BoxGeometry(66, 3.2, 40),
      new THREE.MeshStandardMaterial({
        color: 0x16202e,
        roughness: 0.8,
        emissive: 0x0e161f,
        emissiveIntensity: 0.4,
      })
    );
    podium.position.set(-1, 1.6, 0);
    world.add(podium);
    podium.add(
      new THREE.LineSegments(
        new THREE.EdgesGeometry(podium.geometry),
        new THREE.LineBasicMaterial({ color: 0x2a3b52 })
      )
    );

    // Build programmatic tower meshes
    const floorMeshes: THREE.Mesh[] = [];
    const towerTops: { id: string; mesh: THREE.Mesh; cfg: typeof TOWERS_CONFIG[0] }[] = [];
    const baseColor = new THREE.Color(C.glass);

    TOWERS_CONFIG.forEach((cfg) => {
      const shape = makePlate(cfg);
      const depth = FLOOR_H * 0.8;
      const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, steps: 1 });
      geo.rotateX(-Math.PI / 2); // Base at y=0
      const edgeGeo = new THREE.EdgesGeometry(geo);

      const [px, pz] = cfg.pos;
      const crownStart = cfg.storeys - 6;

      for (let i = 0; i < cfg.storeys; i++) {
        const mat = new THREE.MeshStandardMaterial({
          color: baseColor,
          transparent: true,
          opacity: 0.16,
          roughness: 0.15,
          metalness: 0.35,
          emissive: baseColor,
          emissiveIntensity: 0.14,
          depthWrite: false,
        });
        const slab = new THREE.Mesh(geo, mat);
        slab.position.set(px, 3.2 + i * FLOOR_H, pz); // Set top of podium

        // Chamfered crystalline top crowns
        if (i >= crownStart) {
          const t = (i - crownStart) / 6;
          const sc = 1 - 0.5 * t;
          slab.scale.set(cfg.plate === "hex" ? sc : 1 - 0.35 * t, 1, sc);
          slab.position.x += cfg.crownDir[0] * t * cfg.w * 0.5;
          slab.position.z += cfg.crownDir[1] * t * cfg.d * 0.5;
        }

        const edges = new THREE.LineSegments(
          edgeGeo,
          new THREE.LineBasicMaterial({ color: C.edge, transparent: true, opacity: 0.5 })
        );
        slab.add(edges);

        // Deterministic lit aesthetic mapping
        slab.userData = {
          buildingId: cfg.id,
          floorId: i + 1,
          baseColor,
          edges,
          lit: Math.random() < 0.28,
        };
        world.add(slab);
        floorMeshes.push(slab);
      }
      const topMesh = floorMeshes[floorMeshes.length - 1];
      towerTops.push({
        id: cfg.id,
        mesh: topMesh,
        cfg,
      });
    });

    // Center layout cluster
    const box = new THREE.Box3().setFromObject(world);
    const ctr = box.getCenter(new THREE.Vector3());
    world.position.x = -ctr.x;
    world.position.z = -ctr.z;

    camera.position.set(46, 34, 62);
    camera.lookAt(0, 24, 0);

    // Orbit + Picking setup
    const ray = new THREE.Raycaster();
    const ptr = new THREE.Vector2();
    let dragging = false,
      dx0 = 0,
      dy0 = 0,
      moved = 0;
    let yaw = 0,
      pitch = 0,
      tYaw = 0,
      tPitch = 0,
      dist = 78;

    const setPtr = (e: PointerEvent) => {
      const r = renderer.domElement.getBoundingClientRect();
      ptr.x = ((e.clientX - r.left) / r.width) * 2 - 1;
      ptr.y = -((e.clientY - r.top) / r.height) * 2 + 1;
    };

    const pick = () => {
      ray.setFromCamera(ptr, camera);
      const h = ray.intersectObjects(floorMeshes, false);
      return h.length ? h[0].object.userData : null;
    };

    const onDown = (e: PointerEvent) => {
      dragging = true;
      moved = 0;
      dx0 = e.clientX;
      dy0 = e.clientY;
      renderer.domElement.style.cursor = "grabbing";
    };

    const onMove = (e: PointerEvent) => {
      if (dragging) {
        const ddx = e.clientX - dx0;
        const ddy = e.clientY - dy0;
        moved += Math.abs(ddx) + Math.abs(ddy);
        tYaw += ddx * 0.006;
        tPitch = THREE.MathUtils.clamp(tPitch + ddy * 0.004, -0.15, 0.7);
        dx0 = e.clientX;
        dy0 = e.clientY;
      } else {
        setPtr(e);
        const hit = pick();
        useBayOSStore.getState().setHovered(hit ? { building: hit.buildingId, floor: hit.floorId } : null);
        renderer.domElement.style.cursor = hit ? "pointer" : "grab";
      }
    };

    const onUp = (e: PointerEvent) => {
      if (dragging && moved < 6) {
        setPtr(e);
        const hit = pick();
        if (hit) {
          useBayOSStore.getState().setActiveBuilding(hit.buildingId);
          useBayOSStore.getState().setActiveFloor(hit.floorId);
        }
      }
      dragging = false;
      renderer.domElement.style.cursor = "grab";
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      dist = THREE.MathUtils.clamp(dist + e.deltaY * 0.05, 34, 150);
    };

    const el = renderer.domElement;
    el.addEventListener("pointerdown", onDown);
    el.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    el.addEventListener("pointerleave", () => {
      dragging = false;
      setHovered(null);
    });
    el.addEventListener("wheel", onWheel, { passive: false });

    const ro = new ResizeObserver(() => {
      W = mount.clientWidth;
      H = mount.clientHeight;
      renderer.setSize(W, H);
      camera.aspect = W / H;
      camera.updateProjectionMatrix();
    });
    ro.observe(mount);

    // Animation Tick
    const orange = new THREE.Color(C.orange);
    const teal = new THREE.Color(C.teal);
    const lit = new THREE.Color(C.lit);
    const clock = new THREE.Clock();
    const tmp = new THREE.Vector3();
    let raf: number;

    function tick() {
      raf = requestAnimationFrame(tick);
      const t = clock.getElapsedTime();
      const hoveringFloor = hovRef.current !== null;
      if (rotRef.current && !dragging && !hoveringFloor) tYaw += 0.0018;

      yaw += (tYaw - yaw) * 0.08;
      pitch += (tPitch - pitch) * 0.08;
      const cy = Math.cos(yaw),
        sy = Math.sin(yaw);
      camera.position.set(sy * dist * Math.cos(pitch), 20 + Math.sin(pitch) * dist, cy * dist * Math.cos(pitch));
      camera.lookAt(0, 22, 0);

      const sel = selRef.current;
      const hov = hovRef.current;
      const pulse = 0.5 + 0.5 * Math.sin(t * 3);
      let activeWorld: THREE.Vector3 | null = null;

      for (const m of floorMeshes) {
        const u = m.userData;
        const isSel = u.buildingId === sel.building && u.floorId === sel.floor;
        const isHov = hov && u.buildingId === hov.building && u.floorId === hov.floor;
        const towerSel = u.buildingId === sel.building;

        const mat = m.material as THREE.MeshStandardMaterial;
        const edgeMat = u.edges.material as THREE.LineBasicMaterial;

        if (isSel) {
          mat.color.copy(orange);
          mat.emissive.copy(orange);
          mat.emissiveIntensity = 0.9 + pulse * 0.5;
          mat.opacity = 0.55;
          edgeMat.color.set(C.edgeHot);
          edgeMat.opacity = 1;
          m.getWorldPosition(tmp);
          activeWorld = tmp.clone();
        } else if (isHov) {
          mat.color.copy(teal);
          mat.emissive.copy(teal);
          mat.emissiveIntensity = 0.55;
          mat.opacity = 0.4;
          edgeMat.color.set(C.teal);
          edgeMat.opacity = 0.9;
        } else {
          const on = u.lit;
          mat.color.copy(u.baseColor);
          mat.emissive.copy(on ? lit : u.baseColor);
          mat.emissiveIntensity = on ? 0.32 : 0.13;
          mat.opacity = towerSel ? 0.22 : 0.15;
          edgeMat.color.set(C.edge);
          edgeMat.opacity = towerSel ? 0.62 : 0.42;
        }
      }

      if (activeWorld) {
        glow.position.copy(world.worldToLocal(activeWorld.clone()));
        glow.intensity = 2.6 + pulse * 1.4;
      } else {
        glow.intensity = 0;
      }

      // Project tower HTML labels
      towerTops.forEach((tt, i) => {
        const div = labelRefs.current[i];
        if (!div) return;
        const v = tt.mesh.getWorldPosition(new THREE.Vector3());
        v.y += 3.5;
        v.project(camera);
        if (v.z > 1) {
          div.style.opacity = "0";
          return;
        }
        div.style.opacity = "0.95";
        div.style.transform = `translate(-50%,-50%) translate(${(v.x * 0.5 + 0.5) * W}px,${
          (-v.y * 0.5 + 0.5) * H
        }px)`;
      });

      renderer.render(scene, camera);
    }
    tick();
    return () => {
      cancelAnimationFrame(raf);
      unsubStore();
      ro.disconnect();
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      el.removeEventListener("wheel", onWheel);
      renderer.dispose();
      if (el.parentNode) mount.removeChild(el);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const selB = buildings.find((b) => b.id === activeBuilding);
  const selF = selB?.floors.find((f) => f.id === activeFloor);
  const hovB = hovered ? buildings.find((b) => b.id === hovered.building) : null;
  const hovF = (hovB && hovered) ? hovB.floors.find((f) => f.id === hovered.floor) : null;

  return (
    <div className="panel p-5 h-full min-h-[580px] relative overflow-hidden flex flex-col justify-between">
      <div className="flex items-start justify-between z-10 pointer-events-none">
        <div>
          <div className="text-xs font-mono text-muted-foreground uppercase tracking-wider">
            BayOS · CDL Buildings · Marina Bay
          </div>
          <div className="mt-1 font-display text-lg font-semibold">3-Tower Digital Twin</div>
        </div>
        <div className="flex items-center gap-2 text-xs font-mono text-teal">
          <Activity className="h-3.5 w-3.5 pulse-dot" /> Live Twin Ready
        </div>
      </div>

      {/* WebGL Canvas */}
      <div ref={mountRef} className="absolute inset-0 z-0 h-full w-full" />

      {/* Projected HTML Labels */}
      {TOWERS_CONFIG.map((t, i) => (
        <div
          key={t.id}
          ref={(el) => { labelRefs.current[i] = el; }}
          style={{ opacity: 0 }}
        >
          <div
            className="w-fit max-w-[82px] px-1.5 py-0.5 rounded-md border text-[9px] leading-none text-center backdrop-blur shadow-lg"
            style={{
              background: "rgba(11,16,25,.8)",
              borderColor: activeBuilding === t.id ? C.orange : "#243247",
              color: activeBuilding === t.id ? C.orange : C.text,
            }}
          >
            <div className="font-semibold truncate">{t.name}</div>
            <div className="mt-0.5 text-[8px] text-muted-foreground">{t.storeys} storeys</div>
          </div>
        </div>
      ))}

      {/* Hover tooltip */}
      {hovF && hovB && (
        <div className="absolute bottom-16 left-1/2 -translate-x-1/2 z-20 pointer-events-none">
          <div className="flex items-center gap-2 px-3 py-2 rounded-lg border border-border bg-popover/90 backdrop-blur text-xs font-mono shadow-xl">
            <span className="h-2 w-2 rounded-sm" style={{ background: hovF.color }} />
            <span className="text-muted-foreground">{hovB.shortName}</span>
            <span className="text-foreground">{hovF.name}</span>
            <span className="text-teal">·</span>
            <span className="text-foreground/80 truncate max-w-[150px]">{hovF.company}</span>
            <span className="text-muted-foreground">
              {hovF.occ}/{hovF.capacity}
            </span>
          </div>
        </div>
      )}

      {/* Active Floor Details HUD */}
      {selF && selB && (
        <div className="absolute top-20 right-5 z-10 w-52 rounded-xl border border-border bg-popover/85 backdrop-blur p-4 shadow-xl">
          <div className="text-[10px] font-mono uppercase tracking-wider text-teal">
            {selB.shortName} · {selF.name}
          </div>
          <div className="mt-1 text-sm font-semibold truncate text-foreground">{selF.company}</div>
          <div className="mt-3 flex items-end justify-between font-mono text-xs">
            <span className="text-2xl font-bold text-foreground">
              {selF.capacity > 0 ? Math.round((selF.occ / selF.capacity) * 100) : 0}%
            </span>
            <span className="text-muted-foreground text-[10px]">
              {selF.occ}/{selF.capacity} present
            </span>
          </div>
          <div className="mt-2 h-1.5 w-full rounded-full overflow-hidden bg-background">
            <div
              className="h-full rounded-full bg-teal"
              style={{ width: `${selF.capacity > 0 ? (selF.occ / selF.capacity) * 100 : 0}%` }}
            />
          </div>
        </div>
      )}

      <div className="z-10 flex items-center justify-between text-[11px] font-mono text-muted-foreground pointer-events-none mt-auto">
        <span>Drag to rotate · scroll to zoom · click floor</span>
        <span className="text-teal pointer-events-auto">
          {selB?.shortName} · F{activeFloor}
        </span>

      </div>
    </div>
  );
}

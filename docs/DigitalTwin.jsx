import React, { useRef, useEffect, useState } from "react";
import * as THREE from "three";

/**
 * 3-Building Digital Twin — real 3D geometry (Three.js).
 *
 * Why the old version looked flat:
 *   - Floors were single flat faces with no thickness, all on one plane.
 *   - They were laid out along the row axis instead of STACKED up the Y axis.
 *   - (In CSS-transform setups this is usually a missing `transform-style:
 *     preserve-3d` / `perspective`, which flattens 3D children back to 2D.)
 *
 * Here each floor is a real extruded slab, stacked vertically into a tower,
 * with proper depth/occlusion, a glowing active floor, and orbit controls.
 */

// ---- sample campus data (shape matches your BuildingConfig) ----
const BUILDINGS = [
  {
    id: "atlas",
    shortName: "ATLAS",
    footprint: [3.4, 3.0],
    floors: [
      { id: 1, name: "F1 · Lobby",     company: "BayOS Reception", occ: 22, capacity: 40 },
      { id: 2, name: "F2 · Labs",      company: "Helix Bio",       occ: 61, capacity: 80 },
      { id: 3, name: "F3 · Engineering", company: "Forge Dynamics", occ: 74, capacity: 90 },
      { id: 4, name: "F4 · Design",    company: "Vellum Studio",    occ: 38, capacity: 60 },
      { id: 5, name: "F5 · Ops",       company: "Northwind Ops",    occ: 55, capacity: 70 },
      { id: 6, name: "F6 · Exec",      company: "CDL Group",        occ: 12, capacity: 30 },
    ],
  },
  {
    id: "nexus",
    shortName: "NEXUS",
    footprint: [3.0, 3.4],
    floors: [
      { id: 1, name: "F1 · Atrium",    company: "Shared Concourse", occ: 34, capacity: 50 },
      { id: 2, name: "F2 · Data Hall", company: "Cirroware",        occ: 88, capacity: 95 },
      { id: 3, name: "F3 · Network",   company: "Cirroware",        occ: 42, capacity: 60 },
      { id: 4, name: "F4 · R&D",       company: "Quanta Labs",      occ: 66, capacity: 80 },
      { id: 5, name: "F5 · Product",   company: "Quanta Labs",      occ: 51, capacity: 70 },
    ],
  },
  {
    id: "vertex",
    shortName: "VERTEX",
    footprint: [3.2, 3.2],
    floors: [
      { id: 1, name: "F1 · Retail",    company: "Market Row",       occ: 28, capacity: 45 },
      { id: 2, name: "F2 · Coworking", company: "Nomad Desks",      occ: 70, capacity: 90 },
      { id: 3, name: "F3 · Finance",   company: "Meridian Capital", occ: 44, capacity: 55 },
      { id: 4, name: "F4 · Legal",     company: "Ashcroft & Vale",  occ: 30, capacity: 40 },
      { id: 5, name: "F5 · Sky Lounge", company: "Amenities",       occ: 18, capacity: 60 },
      { id: 6, name: "F6 · Mech",      company: "Facilities",       occ: 6,  capacity: 20 },
      { id: 7, name: "F7 · Roof",      company: "Observation",      occ: 9,  capacity: 25 },
    ],
  },
];

// ---- palette ----
const C = {
  bg: "#070b11",
  panel: "#0b1019",
  teal: "#2dd4bf",
  orange: "#ff8c1a",
  glass: 0x9fc2e8,   // idle floor tint
  edge: 0x6d90bc,    // idle edge line
  edgeHot: 0xffb867, // active edge line
  dot: 0x54e6d6,     // occupancy dot
  text: "#e6edf5",
  muted: "#66788f",
};

const FLOOR_H = 0.5;
const FLOOR_GAP = 0.08;
const BLDG_GAP = 5.4;

export default function DigitalTwin() {
  const mountRef = useRef(null);
  const [selected, setSelected] = useState({ building: "atlas", floor: 3 });
  const [hovered, setHovered] = useState(null); // {building, floor}
  const [rotating, setRotating] = useState(true);

  // refs so the render loop always reads current selection/hover
  const selRef = useRef(selected);
  const hovRef = useRef(hovered);
  const rotRef = useRef(rotating);
  selRef.current = selected;
  hovRef.current = hovered;
  rotRef.current = rotating;

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    let width = mount.clientWidth;
    let height = mount.clientHeight;

    // --- renderer ---
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    mount.appendChild(renderer.domElement);
    renderer.domElement.style.display = "block";
    renderer.domElement.style.touchAction = "none";
    renderer.domElement.style.cursor = "grab";

    // --- scene / camera ---
    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0x070b11, 22, 46);

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 200);
    camera.position.set(11, 9.5, 14);
    camera.lookAt(0, 2.4, 0);

    // world group rotates for the orbit / auto-rotation
    const world = new THREE.Group();
    scene.add(world);

    // --- lights ---
    scene.add(new THREE.AmbientLight(0x4a5a72, 0.9));
    const key = new THREE.DirectionalLight(0xbcd4f2, 1.15);
    key.position.set(8, 14, 6);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0x2dd4bf, 0.5);
    rim.position.set(-10, 6, -8);
    scene.add(rim);

    // localized glow that tracks the active floor
    const glow = new THREE.PointLight(0xff8c1a, 0, 9, 2);
    world.add(glow);

    // --- ground grid ---
    const totalW = (BUILDINGS.length - 1) * BLDG_GAP + 8;
    const grid = new THREE.GridHelper(totalW * 1.6, 40, 0x1c2a3d, 0x121a28);
    grid.position.y = -0.02;
    grid.material.transparent = true;
    grid.material.opacity = 0.5;
    world.add(grid);

    // --- build towers ---
    const floorMeshes = [];
    const dotGeo = new THREE.SphereGeometry(0.045, 8, 8);
    const rowOffset = ((BUILDINGS.length - 1) * BLDG_GAP) / 2;

    BUILDINGS.forEach((bldg, bi) => {
      const bx = bi * BLDG_GAP - rowOffset;
      const [fw, fd] = bldg.footprint;

      bldg.floors.forEach((floor, fi) => {
        const y = fi * (FLOOR_H + FLOOR_GAP) + FLOOR_H / 2;

        // slab
        const geo = new THREE.BoxGeometry(fw, FLOOR_H, fd);
        const mat = new THREE.MeshStandardMaterial({
          color: C.glass,
          transparent: true,
          opacity: 0.18,
          roughness: 0.35,
          metalness: 0.1,
          emissive: new THREE.Color(C.glass),
          emissiveIntensity: 0.12,
          depthWrite: false,
        });
        const slab = new THREE.Mesh(geo, mat);
        slab.position.set(bx, y, 0);
        slab.userData = {
          buildingId: bldg.id,
          floorId: floor.id,
          bx,
          y,
          baseColor: new THREE.Color(C.glass),
        };
        world.add(slab);
        floorMeshes.push(slab);

        // bright edges (the "wireframe tech" read)
        const edges = new THREE.LineSegments(
          new THREE.EdgesGeometry(geo),
          new THREE.LineBasicMaterial({
            color: C.edge,
            transparent: true,
            opacity: 0.55,
          })
        );
        slab.add(edges);
        slab.userData.edges = edges;

        // occupancy dots on the floor's top surface
        const density = floor.occ / floor.capacity;
        const dotCount = Math.max(2, Math.round(density * 14));
        const dotMat = new THREE.MeshBasicMaterial({ color: C.dot });
        for (let d = 0; d < dotCount; d++) {
          const dot = new THREE.Mesh(dotGeo, dotMat);
          dot.position.set(
            (Math.random() - 0.5) * (fw - 0.5),
            FLOOR_H / 2 + 0.02,
            (Math.random() - 0.5) * (fd - 0.5)
          );
          slab.add(dot);
        }
      });
    });

    // --- interaction: orbit + raycast pick ---
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();

    let dragging = false;
    let downX = 0, downY = 0, moved = 0;
    let targetYaw = 0.0;
    let targetPitch = 0.0;
    let yaw = 0.0;
    let pitch = 0.0;

    function setPointer(e) {
      const r = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - r.left) / r.width) * 2 - 1;
      pointer.y = -((e.clientY - r.top) / r.height) * 2 + 1;
    }

    function pick() {
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(floorMeshes, false);
      return hits.length ? hits[0].object.userData : null;
    }

    function onDown(e) {
      dragging = true;
      moved = 0;
      downX = e.clientX;
      downY = e.clientY;
      renderer.domElement.style.cursor = "grabbing";
    }
    function onMove(e) {
      if (dragging) {
        const dx = e.clientX - downX;
        const dy = e.clientY - downY;
        moved += Math.abs(dx) + Math.abs(dy);
        targetYaw += dx * 0.006;
        targetPitch = THREE.MathUtils.clamp(targetPitch + dy * 0.003, -0.35, 0.5);
        downX = e.clientX;
        downY = e.clientY;
      } else {
        setPointer(e);
        const hit = pick();
        setHovered(hit ? { building: hit.buildingId, floor: hit.floorId } : null);
        renderer.domElement.style.cursor = hit ? "pointer" : "grab";
      }
    }
    function onUp(e) {
      if (dragging && moved < 6) {
        setPointer(e);
        const hit = pick();
        if (hit) setSelected({ building: hit.buildingId, floor: hit.floorId });
      }
      dragging = false;
      renderer.domElement.style.cursor = "grab";
    }
    function onLeave() {
      dragging = false;
      setHovered(null);
    }

    const el = renderer.domElement;
    el.addEventListener("pointerdown", onDown);
    el.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    el.addEventListener("pointerleave", onLeave);

    // --- resize ---
    const ro = new ResizeObserver(() => {
      width = mount.clientWidth;
      height = mount.clientHeight;
      renderer.setSize(width, height);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    });
    ro.observe(mount);

    // --- animation loop ---
    const orange = new THREE.Color(C.orange);
    const teal = new THREE.Color(C.teal);
    let raf;
    const clock = new THREE.Clock();

    function tick() {
      raf = requestAnimationFrame(tick);
      const t = clock.getElapsedTime();

      const hovering = hovRef.current !== null;
      if (rotRef.current && !dragging && !hovering) targetYaw += 0.0022;

      yaw += (targetYaw - yaw) * 0.08;
      pitch += (targetPitch - pitch) * 0.08;
      world.rotation.y = yaw;
      world.rotation.x = pitch;

      const sel = selRef.current;
      const hov = hovRef.current;
      const pulse = 0.5 + 0.5 * Math.sin(t * 3);

      let activePos = null;
      for (const m of floorMeshes) {
        const u = m.userData;
        const isSel = u.buildingId === sel.building && u.floorId === sel.floor;
        const isHov = hov && u.buildingId === hov.building && u.floorId === hov.floor;

        if (isSel) {
          m.material.color.copy(orange);
          m.material.emissive.copy(orange);
          m.material.emissiveIntensity = 0.85 + pulse * 0.5;
          m.material.opacity = 0.5;
          u.edges.material.color.copy(new THREE.Color(C.edgeHot));
          u.edges.material.opacity = 1;
          activePos = u;
        } else if (isHov) {
          m.material.color.copy(teal);
          m.material.emissive.copy(teal);
          m.material.emissiveIntensity = 0.5;
          m.material.opacity = 0.34;
          u.edges.material.color.copy(teal);
          u.edges.material.opacity = 0.9;
        } else {
          m.material.color.copy(u.baseColor);
          m.material.emissive.copy(u.baseColor);
          m.material.emissiveIntensity = 0.12;
          m.material.opacity = 0.16;
          u.edges.material.color.setHex(C.edge);
          u.edges.material.opacity = 0.5;
        }
      }

      if (activePos) {
        glow.position.set(activePos.bx, activePos.y, 0);
        glow.intensity = 2.4 + pulse * 1.4;
      } else {
        glow.intensity = 0;
      }

      renderer.render(scene, camera);
    }
    tick();

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      el.removeEventListener("pointerleave", onLeave);
      renderer.dispose();
      if (renderer.domElement.parentNode) mount.removeChild(renderer.domElement);
    };
  }, []);

  const selB = BUILDINGS.find((b) => b.id === selected.building);
  const selF = selB?.floors.find((f) => f.id === selected.floor);
  const hovB = hovered && BUILDINGS.find((b) => b.id === hovered.building);
  const hovF = hovB?.floors.find((f) => f.id === hovered.floor);

  return (
    <div
      style={{ background: C.bg, color: C.text }}
      className="w-full min-h-screen flex items-center justify-center p-6 font-mono"
    >
      <div
        className="relative w-full max-w-4xl rounded-2xl overflow-hidden border"
        style={{ background: C.panel, borderColor: "#1a2534", height: 620 }}
      >
        {/* header */}
        <div className="absolute top-0 left-0 right-0 z-10 flex items-start justify-between p-5 pointer-events-none">
          <div>
            <div className="text-[11px] uppercase tracking-[0.18em]" style={{ color: C.muted }}>
              BayOS · CDL Campus
            </div>
            <div className="mt-1 text-lg font-semibold tracking-tight" style={{ color: C.text }}>
              3-Building Digital Twin
            </div>
          </div>
          <div className="flex items-center gap-2 text-[11px]" style={{ color: C.teal }}>
            <span
              className="inline-block h-2 w-2 rounded-full animate-pulse"
              style={{ background: C.teal }}
            />
            Campus Live
          </div>
        </div>

        {/* 3D canvas */}
        <div ref={mountRef} className="absolute inset-0" />

        {/* hover tooltip */}
        {hovF && hovB && (
          <div className="absolute bottom-16 left-1/2 -translate-x-1/2 z-20 pointer-events-none">
            <div
              className="flex items-center gap-2 px-3 py-2 rounded-lg border text-[11px] shadow-xl backdrop-blur"
              style={{ background: "rgba(11,16,25,0.92)", borderColor: "#243247" }}
            >
              <span className="h-2 w-2 rounded-sm" style={{ background: C.teal }} />
              <span style={{ color: C.muted }}>{hovB.shortName}</span>
              <span style={{ color: C.text }}>{hovF.name}</span>
              <span style={{ color: C.teal }}>·</span>
              <span style={{ color: "rgba(230,237,245,0.8)" }}>{hovF.company}</span>
              <span style={{ color: C.muted }}>
                {hovF.occ}/{hovF.capacity}
              </span>
            </div>
          </div>
        )}

        {/* selected readout (top-right card) */}
        {selF && selB && (
          <div
            className="absolute top-20 right-5 z-10 w-52 rounded-xl border p-4 backdrop-blur"
            style={{ background: "rgba(11,16,25,0.85)", borderColor: "#243247" }}
          >
            <div className="text-[10px] uppercase tracking-[0.15em]" style={{ color: C.orange }}>
              {selB.shortName} · {selF.name}
            </div>
            <div className="mt-2 text-sm" style={{ color: C.text }}>
              {selF.company}
            </div>
            <div className="mt-3 flex items-end justify-between">
              <span className="text-2xl font-semibold" style={{ color: C.text }}>
                {Math.round((selF.occ / selF.capacity) * 100)}%
              </span>
              <span className="text-[11px]" style={{ color: C.muted }}>
                {selF.occ}/{selF.capacity} in
              </span>
            </div>
            <div className="mt-2 h-1.5 w-full rounded-full overflow-hidden" style={{ background: "#182335" }}>
              <div
                className="h-full rounded-full"
                style={{
                  width: `${(selF.occ / selF.capacity) * 100}%`,
                  background: C.orange,
                }}
              />
            </div>
          </div>
        )}

        {/* footer bar */}
        <div
          className="absolute bottom-4 left-5 right-5 z-10 flex items-center justify-between text-[11px]"
          style={{ color: C.muted }}
        >
          <span>Drag to rotate · click a floor to drill in</span>
          <span style={{ color: C.teal }}>
            {selB?.shortName} · F{selected.floor}
          </span>
          <button
            onClick={() => setRotating((r) => !r)}
            className="pointer-events-auto hover:opacity-80 transition-opacity"
            style={{ color: C.muted }}
          >
            Rotation · {rotating ? "auto" : "paused"}
          </button>
        </div>
      </div>
    </div>
  );
}

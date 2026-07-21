import React, { useRef, useEffect, useState } from "react";
import * as THREE from "three";

/**
 * Marina Bay Financial Centre — coded digital twin (no external model).
 * Three real office towers, faceted "crystalline" (KPF) forms, correct storeys:
 *   Tower 1 = 33 · Tower 2 = 50 · Tower 3 = 46
 * Every floor is its own selectable slab, so the drill-in interaction is kept.
 */

const FLOOR_H = 1.05;

// tower configs — plate = chamfered footprint; crownDir shapes the sloped top
const TOWERS = [
  { id:"t1", name:"Tower 1", storeys:33, pos:[-19, 5],  plate:"oct",    w:5.2, d:5.2, c:1.7, crownDir:[ 1, 0] },
  { id:"t2", name:"Tower 2", storeys:50, pos:[ 0, -7],  plate:"hex",    w:6.4, d:5.0, c:2.1, crownDir:[-1, 0] },
  { id:"t3", name:"Tower 3", storeys:46, pos:[ 18, 6],  plate:"rectang",w:5.8, d:5.0, c:1.9, crownDir:[ 0, 1] },
];

const C = {
  bg:"#070b11", teal:"#2dd4bf", orange:"#ff8c1a",
  glass:0xa9c8ee, edge:0x7ea4d0, edgeHot:0xffc07a, lit:0x9fe8dd,
  text:"#e6edf5", muted:"#66788f",
};

// build a chamfered / faceted floor-plate Shape (in X-Y, extruded to height)
function makePlate({ plate, w, d, c }) {
  const s = new THREE.Shape();
  let p;
  if (plate === "oct") {                 // chamfered rectangle (octagon)
    p = [[-w+c,-d],[w-c,-d],[w,-d+c],[w,d-c],[w-c,d],[-w+c,d],[-w,d-c],[-w,-d+c]];
  } else if (plate === "hex") {          // elongated hexagon (pointed ends)
    p = [[-w+c,-d],[w-c,-d],[w,0],[w-c,d],[-w+c,d],[-w,0]];
  } else {                               // rectangle with two angled corners
    p = [[-w,-d],[w-c,-d],[w,-d+c],[w,d],[-w+c,d],[-w,d-c]];
  }
  s.moveTo(p[0][0], p[0][1]);
  p.slice(1).forEach(q => s.lineTo(q[0], q[1]));
  s.closePath();
  return s;
}

export default function MBFCDigitalTwin() {
  const mountRef = useRef(null);
  const labelRefs = useRef([]);
  const [selected, setSelected] = useState({ tower:"t2", floor:38 });
  const [hovered, setHovered]   = useState(null);
  const [rotating, setRotating] = useState(true);

  const selRef = useRef(selected); selRef.current = selected;
  const hovRef = useRef(hovered);  hovRef.current = hovered;
  const rotRef = useRef(rotating); rotRef.current = rotating;

  useEffect(() => {
    const mount = mountRef.current;
    let W = mount.clientWidth, H = mount.clientHeight;

    const renderer = new THREE.WebGLRenderer({ antialias:true, alpha:true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(W, H);
    renderer.outputEncoding = THREE.sRGBEncoding;
    mount.appendChild(renderer.domElement);
    renderer.domElement.style.display = "block";
    renderer.domElement.style.cursor = "grab";
    renderer.domElement.style.touchAction = "none";

    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0x070b11, 90, 210);

    const camera = new THREE.PerspectiveCamera(42, W/H, 0.1, 1000);

    const world = new THREE.Group();
    scene.add(world);

    // lights
    scene.add(new THREE.AmbientLight(0x51617a, 0.85));
    scene.add(new THREE.HemisphereLight(0xcfe0f5, 0x0e1420, 0.7));
    const key = new THREE.DirectionalLight(0xdcebff, 1.2); key.position.set(30, 60, 24); scene.add(key);
    const rim = new THREE.DirectionalLight(0x2dd4bf, 0.5);  rim.position.set(-40, 20, -30); scene.add(rim);
    const glow = new THREE.PointLight(0xff8c1a, 0, 40, 2); world.add(glow);

    // ground + bay water
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(600, 600),
      new THREE.MeshStandardMaterial({ color:0x0a1018, roughness:1 })
    );
    ground.rotation.x = -Math.PI/2; ground.position.y = -0.05; world.add(ground);

    const grid = new THREE.GridHelper(220, 55, 0x1b2a3d, 0x111a27);
    grid.material.transparent = true; grid.material.opacity = 0.4; world.add(grid);

    const water = new THREE.Mesh(
      new THREE.PlaneGeometry(240, 120),
      new THREE.MeshStandardMaterial({ color:0x0c2a33, emissive:0x0a3b44,
        emissiveIntensity:0.35, roughness:0.25, metalness:0.6, transparent:true, opacity:0.9 })
    );
    water.rotation.x = -Math.PI/2; water.position.set(0, 0.01, 46); world.add(water);

    // shared podium under the towers (Marina Bay Link Mall)
    const podium = new THREE.Mesh(
      new THREE.BoxGeometry(66, 3.2, 40),
      new THREE.MeshStandardMaterial({ color:0x16202e, roughness:0.8,
        emissive:0x0e161f, emissiveIntensity:0.4 })
    );
    podium.position.set(-1, 1.6, 0); world.add(podium);
    podium.add(new THREE.LineSegments(
      new THREE.EdgesGeometry(podium.geometry),
      new THREE.LineBasicMaterial({ color:0x2a3b52 })
    ));

    // --- build towers ---
    const floorMeshes = [];
    const towerTops = [];  // {id, vec} for projected labels
    const baseColor = new THREE.Color(C.glass);

    TOWERS.forEach((cfg, ti) => {
      const shape = makePlate(cfg);
      const depth = FLOOR_H * 0.8;
      const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled:false, steps:1 });
      geo.rotateX(-Math.PI/2);                // stand upright, base at y=0
      const edgeGeo = new THREE.EdgesGeometry(geo);

      const [px, pz] = cfg.pos;
      const crownStart = cfg.storeys - 6;

      for (let i = 0; i < cfg.storeys; i++) {
        const mat = new THREE.MeshStandardMaterial({
          color: baseColor, transparent:true, opacity:0.16,
          roughness:0.15, metalness:0.35,
          emissive: baseColor, emissiveIntensity:0.14, depthWrite:false,
        });
        const slab = new THREE.Mesh(geo, mat);
        slab.position.set(px, 3.2 + i*FLOOR_H, pz);   // start atop podium

        // crystalline crown: taper + shear the top ~6 floors
        if (i >= crownStart) {
          const t = (i - crownStart) / 6;             // 0..1
          const sc = 1 - 0.5 * t;
          slab.scale.set(cfg.plate==="hex" ? sc : 1 - 0.35*t, 1, sc);
          slab.position.x += cfg.crownDir[0] * t * cfg.w * 0.5;
          slab.position.z += cfg.crownDir[1] * t * cfg.d * 0.5;
        }

        const edges = new THREE.LineSegments(
          edgeGeo,
          new THREE.LineBasicMaterial({ color:C.edge, transparent:true, opacity:0.5 })
        );
        slab.add(edges);

        slab.userData = { tower:cfg.id, floor:i+1, base:baseColor, edges,
                          lit: Math.random() < 0.28 };
        world.add(slab);
        floorMeshes.push(slab);
      }
      towerTops.push({ id:cfg.id, vec:new THREE.Vector3(px, 3.2 + cfg.storeys*FLOOR_H + 3, pz), cfg });
    });

    // center the cluster
    const box = new THREE.Box3().setFromObject(world);
    const ctr = box.getCenter(new THREE.Vector3());
    world.position.x = -ctr.x; world.position.z = -ctr.z;

    camera.position.set(46, 34, 62);
    camera.lookAt(0, 24, 0);

    // --- orbit + pick ---
    const ray = new THREE.Raycaster();
    const ptr = new THREE.Vector2();
    let dragging=false, dx0=0, dy0=0, moved=0;
    let yaw=0, pitch=0, tYaw=0, tPitch=0, dist=78;

    const setPtr = e => {
      const r = renderer.domElement.getBoundingClientRect();
      ptr.x = ((e.clientX-r.left)/r.width)*2-1;
      ptr.y = -((e.clientY-r.top)/r.height)*2+1;
    };
    const pick = () => {
      ray.setFromCamera(ptr, camera);
      const h = ray.intersectObjects(floorMeshes, false);
      return h.length ? h[0].object.userData : null;
    };
    const onDown = e => { dragging=true; moved=0; dx0=e.clientX; dy0=e.clientY;
      renderer.domElement.style.cursor="grabbing"; };
    const onMove = e => {
      if (dragging) {
        const ddx=e.clientX-dx0, ddy=e.clientY-dy0;
        moved += Math.abs(ddx)+Math.abs(ddy);
        tYaw += ddx*0.006;
        tPitch = THREE.MathUtils.clamp(tPitch + ddy*0.004, -0.15, 0.7);
        dx0=e.clientX; dy0=e.clientY;
      } else {
        setPtr(e); const hit = pick();
        setHovered(hit ? { tower:hit.tower, floor:hit.floor } : null);
        renderer.domElement.style.cursor = hit ? "pointer" : "grab";
      }
    };
    const onUp = e => {
      if (dragging && moved < 6) { setPtr(e); const hit = pick();
        if (hit) setSelected({ tower:hit.tower, floor:hit.floor }); }
      dragging=false; renderer.domElement.style.cursor="grab";
    };
    const onWheel = e => { e.preventDefault();
      dist = THREE.MathUtils.clamp(dist + e.deltaY*0.05, 34, 150); };

    const el = renderer.domElement;
    el.addEventListener("pointerdown", onDown);
    el.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    el.addEventListener("pointerleave", ()=>{ dragging=false; setHovered(null); });
    el.addEventListener("wheel", onWheel, { passive:false });

    const ro = new ResizeObserver(()=>{
      W = mount.clientWidth; H = mount.clientHeight;
      renderer.setSize(W,H); camera.aspect=W/H; camera.updateProjectionMatrix();
    });
    ro.observe(mount);

    // --- loop ---
    const orange=new THREE.Color(C.orange), teal=new THREE.Color(C.teal), lit=new THREE.Color(C.lit);
    const clock = new THREE.Clock();
    const tmp = new THREE.Vector3();
    let raf;
    function tick(){
      raf = requestAnimationFrame(tick);
      const t = clock.getElapsedTime();
      const hoveringFloor = hovRef.current !== null;
      if (rotRef.current && !dragging && !hoveringFloor) tYaw += 0.0018;

      yaw += (tYaw-yaw)*0.08; pitch += (tPitch-pitch)*0.08;
      const cy = Math.cos(yaw), sy = Math.sin(yaw);
      camera.position.set(sy*dist*Math.cos(pitch), 20 + Math.sin(pitch)*dist, cy*dist*Math.cos(pitch));
      camera.lookAt(0, 22, 0);

      const sel=selRef.current, hov=hovRef.current, pulse=0.5+0.5*Math.sin(t*3);
      let activeWorld=null;
      for (const m of floorMeshes) {
        const u=m.userData;
        const isSel = u.tower===sel.tower && u.floor===sel.floor;
        const isHov = hov && u.tower===hov.tower && u.floor===hov.floor;
        const towerSel = u.tower===sel.tower;
        if (isSel) {
          m.material.color.copy(orange); m.material.emissive.copy(orange);
          m.material.emissiveIntensity=0.9+pulse*0.5; m.material.opacity=0.55;
          u.edges.material.color.set(C.edgeHot); u.edges.material.opacity=1;
          m.getWorldPosition(tmp); activeWorld=tmp.clone();
        } else if (isHov) {
          m.material.color.copy(teal); m.material.emissive.copy(teal);
          m.material.emissiveIntensity=0.55; m.material.opacity=0.4;
          u.edges.material.color.set(C.teal); u.edges.material.opacity=0.9;
        } else {
          const on = u.lit;
          m.material.color.copy(u.base);
          m.material.emissive.copy(on?lit:u.base);
          m.material.emissiveIntensity = on ? 0.32 : 0.13;
          m.material.opacity = towerSel ? 0.22 : 0.15;
          u.edges.material.color.set(C.edge);
          u.edges.material.opacity = towerSel ? 0.62 : 0.42;
        }
      }
      if (activeWorld){ glow.position.copy(world.worldToLocal(activeWorld.clone()));
        glow.intensity=2.6+pulse*1.4; } else glow.intensity=0;

      // projected tower labels
      towerTops.forEach((tt,i)=>{
        const div = labelRefs.current[i]; if(!div) return;
        const v = tt.vec.clone().add(world.position).project(camera);
        if (v.z>1){ div.style.opacity=0; return; }
        div.style.opacity = 0.95;
        div.style.transform =
          `translate(-50%,-50%) translate(${(v.x*0.5+0.5)*W}px,${(-v.y*0.5+0.5)*H}px)`;
      });

      renderer.render(scene, camera);
    }
    tick();

    return ()=>{
      cancelAnimationFrame(raf); ro.disconnect();
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      el.removeEventListener("wheel", onWheel);
      renderer.dispose();
      if (el.parentNode) mount.removeChild(el);
    };
  }, []);

  const selT = TOWERS.find(t=>t.id===selected.tower);
  const hovT = hovered && TOWERS.find(t=>t.id===hovered.tower);
  const occ = selT ? 40 + ((selected.floor*37) % 55) : 0;  // deterministic mock occupancy

  return (
    <div style={{ background:C.bg, color:C.text }}
         className="w-full min-h-screen flex items-center justify-center p-6 font-mono">
      <div className="relative w-full max-w-4xl rounded-2xl overflow-hidden border"
           style={{ background:"#0b1019", borderColor:"#1a2534", height:640 }}>

        <div className="absolute top-0 left-0 right-0 z-10 flex items-start justify-between p-5 pointer-events-none">
          <div>
            <div className="text-[11px] uppercase tracking-[0.18em]" style={{ color:C.muted }}>
              BayOS · Marina Bay
            </div>
            <div className="mt-1 text-lg font-semibold tracking-tight">
              Marina Bay Financial Centre
            </div>
          </div>
          <div className="flex items-center gap-2 text-[11px]" style={{ color:C.teal }}>
            <span className="inline-block h-2 w-2 rounded-full animate-pulse" style={{ background:C.teal }} />
            Live · KPF crystalline form
          </div>
        </div>

        <div ref={mountRef} className="absolute inset-0" />

        {/* floating tower labels (positioned by the render loop) */}
        {TOWERS.map((t,i)=>(
          <div key={t.id} ref={el=>labelRefs.current[i]=el}
               className="absolute top-0 left-0 z-10 pointer-events-none text-center"
               style={{ opacity:0 }}>
            <div className="px-2 py-1 rounded-md border text-[10px] leading-tight backdrop-blur"
                 style={{ background:"rgba(11,16,25,.8)", borderColor:"#243247",
                          color: selected.tower===t.id ? C.orange : C.text }}>
              <div className="font-semibold">{t.name}</div>
              <div style={{ color:C.muted }}>{t.storeys} st</div>
            </div>
          </div>
        ))}

        {hovered && hovT && (
          <div className="absolute bottom-16 left-1/2 -translate-x-1/2 z-20 pointer-events-none">
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg border text-[11px] backdrop-blur"
                 style={{ background:"rgba(11,16,25,.92)", borderColor:"#243247" }}>
              <span className="h-2 w-2 rounded-sm" style={{ background:C.teal }} />
              <span style={{ color:C.muted }}>{hovT.name}</span>
              <span>Floor {hovered.floor}</span>
              <span style={{ color:C.teal }}>/</span>
              <span style={{ color:C.muted }}>{hovT.storeys}</span>
            </div>
          </div>
        )}

        {selT && (
          <div className="absolute top-20 right-5 z-10 w-52 rounded-xl border p-4 backdrop-blur"
               style={{ background:"rgba(11,16,25,.85)", borderColor:"#243247" }}>
            <div className="text-[10px] uppercase tracking-[0.15em]" style={{ color:C.orange }}>
              {selT.name} · Floor {selected.floor}
            </div>
            <div className="mt-2 text-sm">{selT.storeys}-storey office tower</div>
            <div className="mt-3 flex items-end justify-between">
              <span className="text-2xl font-semibold">{occ}%</span>
              <span className="text-[11px]" style={{ color:C.muted }}>occupancy</span>
            </div>
            <div className="mt-2 h-1.5 w-full rounded-full overflow-hidden" style={{ background:"#182335" }}>
              <div className="h-full rounded-full" style={{ width:`${occ}%`, background:C.orange }} />
            </div>
            <div className="mt-3 text-[10px]" style={{ color:C.muted }}>
              Height {selected.floor} / {selT.storeys} floors
            </div>
          </div>
        )}

        <div className="absolute bottom-4 left-5 right-5 z-10 flex items-center justify-between text-[11px]"
             style={{ color:C.muted }}>
          <span>Drag to orbit · scroll to zoom · click a floor</span>
          <span style={{ color:C.teal }}>{selT?.name} · F{selected.floor}</span>
          <button onClick={()=>setRotating(r=>!r)}
                  className="pointer-events-auto hover:opacity-80" style={{ color:C.muted }}>
            Rotation · {rotating ? "auto" : "paused"}
          </button>
        </div>
      </div>
    </div>
  );
}

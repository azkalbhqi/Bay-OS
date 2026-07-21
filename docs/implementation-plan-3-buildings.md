# BayOS — 3-Building Campus Implementation Plan

> **Scope**: Extend BayOS from 1 building (3 floors / 5 zones) to a **3-building campus** where each building has its own floors, and each floor is treated as **one tenant company**. The 3D visualization must allow users to click any building + floor and drill into that company's data.

---

## 1. Campus Architecture

### Building Registry

| ID | Name | Address | Floors | Accent Color | Theme |
|----|------|---------|--------|-------------|-------|
| bldg-a | **Tower A — Bay HQ** | 350 Main St. | 3 | teal oklch(0.78 0.14 195) | Core tech operations |
| bldg-b | **Tower B — Commerce** | 352 Main St. | 4 | amber oklch(0.80 0.16 55) | Sales & business tenants |
| bldg-c | **Tower C — Research** | 354 Main St. | 3 | violet oklch(0.75 0.18 320) | R&D and labs |

### Floor = Company Model

Each floor in every building is occupied by exactly **one tenant company**. Floors are the primary grouping unit for:
- Occupancy data (company headcount live)
- Energy consumption breakdown (HVAC / Lighting / Monitors / Printers)
- HVAC and lighting policies
- Zone sensors (a floor may contain 1-3 zones)
- Autonomous event feed

---

## 2. Data Model Changes

### 2a. Zone ID naming convention

Current: zoneA, zoneB, zoneC, zoneD, zoneE
New: {buildingId}-f{floorNum}-{suffix}

| New Zone ID | Building | Floor | Company | Room |
|---|---|---|---|---|
| bldg-a-f1-main | Tower A | F1 | Bay Engineering Ltd | Engineering Floor |
| bldg-a-f1-lounge | Tower A | F1 | Bay Engineering Ltd | Break Lounge |
| bldg-a-f2-main | Tower A | F2 | Sales & Ops Co. | Sales Bullpen |
| bldg-a-f2-ctrl | Tower A | F2 | Sales & Ops Co. | Ops Control Room |
| bldg-a-f3-main | Tower A | F3 | Design Studio Inc | Design Floor |
| bldg-b-f1-main | Tower B | F1 | Logistics Corp | Operations Hub |
| bldg-b-f2-main | Tower B | F2 | FinTech Partners | Trading Floor |
| bldg-b-f2-conf | Tower B | F2 | FinTech Partners | Conference Suite |
| bldg-b-f3-main | Tower B | F3 | MedData Systems | Lab Control Room |
| bldg-b-f4-main | Tower B | F4 | CloudScale AI | AI Dev Floor |
| bldg-b-f4-server | Tower B | F4 | CloudScale AI | Server Room |
| bldg-c-f1-main | Tower C | F1 | Quantum Labs | Cleanroom A |
| bldg-c-f2-main | Tower C | F2 | BioData Research | Data Lab |
| bldg-c-f3-main | Tower C | F3 | Material Science Inc | Materials Lab |

### 2b. Updated TypeScript interfaces — src/data/buildings.ts

`	s
export interface FloorConfig {
  id: number;          // 1-based floor number
  floorKey: string;    // "bldg-a-f1"
  name: string;        // "Floor 1"
  company: string;     // tenant company name
  zones: string[];     // zone IDs on this floor
  status: "Optimal" | "Warning" | "Critical";
  temp: number;
  occ: number;
  capacity: number;
  color: string;       // OKLCH color for 3D slab
}

export interface BuildingConfig {
  id: string;          // "bldg-a" | "bldg-b" | "bldg-c"
  name: string;
  address: string;
  accentColor: string;
  floors: FloorConfig[];
}

---

## 7. Decisions — RESOLVED

| # | Question | Decision |
|---|---|---|
| Q1 | Firebase seeding approach | ✅ **Seed real Firebase RTDB now**, build UI against live data |
| Q2 | 3D scene UX | ✅ **All 3 buildings visible simultaneously** — click any to focus |
| Q3 | Tower B height | ✅ **Yes — proportionally taller** in the 3D scene (4F vs 3F, naturally taller from extra slab) |
| Q4 | Building thumbnails | ❌ **No images** — use icon + per-building accent color only |
| Q5 | Floor/company colors | ✅ **Per-floor accent colors** — each floor/company has its own distinct color |

---

## 8. Impact of Decisions on Implementation

### From Q1 — Live Firebase First
- Phase 2 is **Firebase seeding**, not mock data. All 14 zones, devices, staff, and consumption records must be pushed to RTDB before Phase 3 UI work begins.
- `useFirebaseData.tsx` hook paths updated **before** component work starts.

### From Q2 — Simultaneous 3-Building Scene
- `CampusViz` renders all 3 building models in a single `campus-scene` div.
- CSS: inactive buildings get `opacity: 0.45; filter: saturate(0.3)` — not hidden.
- Click on any building triggers `setActiveBuilding()`, lifts that tower, dims others.

### From Q3 — Proportional Tower Heights
- Tower A/C: 3 slabs at 90px gap = ~270px stack height
- Tower B: 4 slabs at 90px gap = ~360px stack height — taller naturally, no special scaling needed.
- Ground plane grid extended to accommodate.

### From Q4 — No Thumbnails
- `BuildingSelector` tabs use: **lucide `Building2` icon** + accent color ring + building name only.
- No image generation needed. Bundle stays lean.

### From Q5 — Per-Floor Colors
- Each `FloorConfig.color` drives: 3D slab fill, floor navigator row highlight, company panel accent.
- Building `accentColor` is used only for: building tab highlight, active building glow aura, breadcrumb label color.
```

### 2c. New Firebase paths

| Data | Old Path | New Path |
|---|---|---|
| Zones | zones/zoneA | zones/bldg-a-f1-main |
| Consumption | consumption_daily/{date}/byZone/{zoneId} | consumption_daily/{date}/byBuilding/{buildingId}/byFloor/{floorKey}/byZone/{zoneId} |
| Sensor logs | logs/sensors/{zoneId}/{date}/{hhmm} | logs/sensors/{buildingId}/{floorKey}/{zoneId}/{date}/{hhmm} |
| Devices | devices/{id} (meta.zoneId) | devices/{id} (add meta.buildingId, meta.floorKey) |

---

## 3. 3D Visualization Plan

### 3a. Campus Scene Layout

The 3D scene renders all 3 buildings simultaneously in a CSS 3D isometric scene:

`
  [ Tower A ]   [ Tower B ]   [ Tower C ]
  [ F3      ]   [ F4      ]   [ F3      ]
  [ F2      ]   [ F3      ]   [ F2      ]
  [ F1      ]   [ F2      ]   [ F1      ]
               [ F1      ]
  ─────────────────────────────────────
                 Ground Grid
`

- **Tower B is rendered taller** — floor slab height scaled proportionally to 4 floors vs 3 (e.g. `slabHeight * 4/3`)
- Buildings are separated ~200-220px apart on the X axis in 3D transform space
- Slow auto-rotation continues (existing buildingSpin animation), pauses on hover
- Active building "lifts" with translateY(-20px) and gets a glow aura

### 3b. Click Interaction Flow

1. **Default**: All 3 buildings shown. Active building glows. Active floor highlighted.
2. **Click building**: Sets activeBuilding → left panel switches to that building's floor list
3. **Click floor slab**: Sets activeFloor → right panel updates to that company's data
4. **Breadcrumb**: "Campus > Tower B > Floor 2 — FinTech Partners"

### 3c. Floor Slab States

| State | Visual |
|---|---|
| Inactive building floor | 25% opacity, no particles, dim border |
| Active building, unselected floor | Normal opacity, muted particles |
| Active building, selected floor | Full glow, dense particles, pulsing border |
| Any floor hovered | Slight brighten, border highlight on hover |

### 3d. CSS Architecture

`css
.campus-scene {
  perspective: 2400px;
  perspective-origin: 50% 35%;
}

.campus-row {
  /* Flexbox of 3 building groups side by side */
  display: flex;
  gap: 0;
  transform-style: preserve-3d;
}

/* Each building inherits base rotation, offset by X */
.building-group {
  transform-style: preserve-3d;
  transform: rotateX(52deg) rotateZ(-30deg);
  transition: transform 0.4s ease, filter 0.4s ease;
}

.building-group.inactive {
  opacity: 0.45;
  filter: saturate(0.3);
}

.building-group.active {
  filter: drop-shadow(0 0 25px var(--building-accent));
  transform: rotateX(52deg) rotateZ(-30deg) translateY(-18px) scale(1.05);
}
`

### 3e. Required Assets

| Asset | Required? | Format | Purpose |
|---|---|---|---|
| No 3D model files | — | — | All geometry is pure CSS divs |
| Building glow SVGs | Optional | SVG radial | Ambient colored aura behind each tower |
| Company logos | Optional | SVG/PNG 32px | Floor navigator + company panel header |

> Pure CSS approach: no Three.js, no Babylon.js, no GLTF/GLB assets needed. Keeps the bundle lean and consistent with the current implementation.

---

## 4. Component Architecture

### New components

`
src/components/
  campus/
    CampusViz.tsx          — Root 3D scene (replaces BuildingViz)
    BuildingModel.tsx      — Single tower stack of FloorSlabs
    FloorSlab.tsx          — One clickable floor with particles + label
    CampusBreadcrumb.tsx   — "Campus > Tower B > Floor 2 — FinTech"
  panels/
    BuildingSelector.tsx   — 3-tab building picker (left sidebar)
    FloorNavigator.tsx     — Floor list within selected building
    CompanyPanel.tsx       — Active company KPIs + zone telemetry
`

### Modified files

`
src/data/floors.ts       → replaced by src/data/buildings.ts
src/hooks/useFirebaseData.tsx → update ZONES_LIST + new building paths
src/routes/index.tsx     → new state (activeBuilding), new components
src/styles.css           → add campus-scene, building-group CSS
`

### State in Dashboard

`	s
const [activeBuilding, setActiveBuilding] = useState<string>("bldg-a");
const [activeFloor, setActiveFloor] = useState<number>(1);

const activeBuildingConfig = BUILDINGS.find(b => b.id === activeBuilding);
const activeFloorConfig = activeBuildingConfig?.floors.find(f => f.id === activeFloor);
`

---

## 5. KPI Aggregation

| KPI | Before | After |
|---|---|---|
| Buildings count | 1 (hardcoded) | 3 (dynamic) |
| Total occupancy | Sum 5 zones | Sum all 14 zones across 3 buildings |
| Total kWh today | Sum 5 zones | Campus total + per-building breakdown |
| vs. baseline | Single building avg | Per-building + campus composite |

### New Campus Summary bar

`
🏢 3 Buildings  |  🧑 142 occupants  |  ⚡ 1,240 kWh  |  📉 -12% vs baseline

Tower A  320 kWh   43 occ   ● Optimal
Tower B  580 kWh   78 occ   ● Optimal
Tower C  340 kWh   21 occ   ⚠ Warning
`

---

## 6. Execution Phases

### Phase 1 — Data Layer
- [ ] Create src/data/buildings.ts (3 buildings × floors × zones)
- [ ] Update FloorConfig + BuildingConfig TypeScript interfaces
- [ ] Update ZONES_LIST in useFirebaseData.tsx

### Phase 2 — Firebase RTDB Seeding (LIVE)
- [ ] Use docs/data-schema.md JSON seeds to populate Firebase RTDB
- [ ] Seed zones (14 zones), devices, staff, consumption_daily, logs/sensors for all 3 buildings
- [ ] Verify Firebase security rules cover new `buildings` node

### Phase 3 — 3D Campus Scene
- [ ] Build CampusViz.tsx (3-building layout)
- [ ] Build BuildingModel.tsx + FloorSlab.tsx
- [ ] Update styles.css (campus-scene, building-group, active states)
- [ ] Wire click handlers (building → floor)

### Phase 4 — Navigator Panels
- [ ] Build BuildingSelector.tsx (3 accent-colored tabs)
- [ ] Build FloorNavigator.tsx (company name + live data per floor)
- [ ] Replace BuildingNavigator in index.tsx

### Phase 5 — Data Panels + Charts
- [ ] Build CompanyPanel.tsx (company info + zone heatmap)
- [ ] Update TelemetryPanel for new zone IDs
- [ ] Update Occupancy vs Load chart to use active building+floor scope
- [ ] Update KPI card for campus-wide totals + per-building breakdown

---

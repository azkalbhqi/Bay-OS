content = r"""# BayOS — 3-Building Campus Implementation Plan

> **Scope**: Extend BayOS from 1 building (3 floors / 5 zones) to a **3-building campus** where each building has its own floors, and each floor is treated as **one tenant company**. The 3D visualization must allow users to click any building + floor and drill into that company's data.

---

## 1. Campus Architecture

### Building Registry

| ID | Name | Address | Floors | Accent Color | Theme |
|----|------|---------|--------|-------------|-------|
| bldg-a | **Tower A — Bay HQ** | 350 Main St. | 3 | teal `oklch(0.78 0.14 195)` | Core tech operations |
| bldg-b | **Tower B — Commerce** | 352 Main St. | 4 | amber `oklch(0.80 0.16 55)` | Sales & business tenants |
| bldg-c | **Tower C — Research** | 354 Main St. | 3 | violet `oklch(0.75 0.18 320)` | R&D and labs |

### Floor = Company Model

Each floor in every building is occupied by exactly **one tenant company**. Floors are the primary grouping unit for:
- Occupancy data (company headcount live)
- Energy consumption breakdown (HVAC / Lighting / Monitors / Printers)
- HVAC and lighting policies
- Zone sensors (a floor may contain 1–3 zones)
- Autonomous event feed

---

## 2. Data Model Changes

### 2a. Zone ID naming convention

Current: `zoneA`, `zoneB`, `zoneC`, `zoneD`, `zoneE`
New pattern: `{buildingId}-f{floorNum}-{suffix}`

| New Zone ID | Building | Floor | Company | Room |
|---|---|---|---|---|
| `bldg-a-f1-main` | Tower A | F1 | Bay Engineering Ltd | Engineering Floor |
| `bldg-a-f1-lounge` | Tower A | F1 | Bay Engineering Ltd | Break Lounge |
| `bldg-a-f2-main` | Tower A | F2 | Sales & Ops Co. | Sales Bullpen |
| `bldg-a-f2-ctrl` | Tower A | F2 | Sales & Ops Co. | Ops Control Room |
| `bldg-a-f3-main` | Tower A | F3 | Design Studio Inc | Design Floor |
| `bldg-b-f1-main` | Tower B | F1 | Logistics Corp | Operations Hub |
| `bldg-b-f2-main` | Tower B | F2 | FinTech Partners | Trading Floor |
| `bldg-b-f2-conf` | Tower B | F2 | FinTech Partners | Conference Suite |
| `bldg-b-f3-main` | Tower B | F3 | MedData Systems | Lab Control Room |
| `bldg-b-f4-main` | Tower B | F4 | CloudScale AI | AI Dev Floor |
| `bldg-b-f4-server` | Tower B | F4 | CloudScale AI | Server Room |
| `bldg-c-f1-main` | Tower C | F1 | Quantum Labs | Cleanroom A |
| `bldg-c-f2-main` | Tower C | F2 | BioData Research | Data Lab |
| `bldg-c-f3-main` | Tower C | F3 | Material Science Inc | Materials Lab |

### 2b. Updated TypeScript interfaces (`src/data/buildings.ts`)

```ts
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
  color: string;       // per-floor OKLCH accent color for 3D slab
}

export interface BuildingConfig {
  id: string;          // "bldg-a" | "bldg-b" | "bldg-c"
  name: string;
  address: string;
  accentColor: string; // building-level accent (used for tab + glow only)
  floors: FloorConfig[];
}
```

### 2c. Firebase path changes

| Data | Old Path | New Path |
|---|---|---|
| Zones | `zones/zoneA` | `zones/bldg-a-f1-main` |
| Consumption | `consumption_daily/{date}/byZone/{zoneId}` | `consumption_daily/{date}/byBuilding/{buildingId}/byFloor/{floorKey}/byZone/{zoneId}` |
| Sensor logs | `logs/sensors/{zoneId}/{date}/{hhmm}` | `logs/sensors/{buildingId}/{floorKey}/{zoneId}/{date}/{hhmm}` |
| Devices | `devices/{id}` with `meta.zoneId` | `devices/{id}` — add `meta.buildingId`, `meta.floorKey` |

---

## 3. 3D Visualization Plan

### 3a. Campus Scene Layout

All 3 buildings rendered **simultaneously** in a single CSS 3D isometric scene:

```
  [ Tower A ]   [ Tower B ]   [ Tower C ]
  [ F3      ]   [ F4      ]   [ F3      ]
  [ F2      ]   [ F3      ]   [ F2      ]
  [ F1      ]   [ F2      ]   [ F1      ]
               [ F1      ]
  ─────────────────────────────────────
                 Ground Grid
```

- **Tower B is naturally taller** — 4 floor slabs stacked at 90px gap = ~360px vs 270px for 3-floor towers
- Buildings separated ~200–220px on the X axis in 3D transform space
- Slow auto-rotation (existing `buildingSpin` animation), pauses on hover
- Active building **lifts** (`translateY(-20px)`) and gets a colored glow aura

### 3b. Click Interaction Flow

1. **Default**: All 3 buildings shown. Active building glows. Active floor highlighted.
2. **Click building**: `setActiveBuilding()` → left panel switches to that building's floor list, building lifts + glows, others dim
3. **Click floor slab**: `setActiveFloor()` → right panel updates to that company's telemetry data
4. **Breadcrumb**: `Campus > Tower B > Floor 2 — FinTech Partners`

### 3c. Floor Slab Visual States

| State | Visual |
|---|---|
| Inactive building, any floor | 25% opacity, desaturated, no particles |
| Active building, unselected floor | Normal opacity, muted particles |
| Active building, selected floor | Full glow (floor color), dense particles, pulsing border |
| Any floor — hover | Slight brighten, border highlight |

### 3d. CSS Architecture

```css
.campus-scene {
  perspective: 2400px;
  perspective-origin: 50% 35%;
}

/* Wrapper row — all 3 buildings side by side */
.campus-row {
  display: flex;
  justify-content: center;
  gap: 40px; /* screen-space gap, 3D offset handled via translateX */
  transform-style: preserve-3d;
}

.building-group {
  transform-style: preserve-3d;
  transform: rotateX(52deg) rotateZ(-30deg);
  transition: transform 0.4s ease, filter 0.4s ease, opacity 0.4s;
  cursor: pointer;
}

.building-group.inactive {
  opacity: 0.45;
  filter: saturate(0.3);
}

.building-group.active {
  filter: drop-shadow(0 0 25px var(--building-accent));
  transform: rotateX(52deg) rotateZ(-30deg) translateY(-18px) scale(1.05);
}
```

### 3e. Required Assets

| Asset | Required? | Decision |
|---|---|---|
| 3D model files (.glb/.obj) | ❌ No | Pure CSS divs — no Three.js/Babylon.js |
| Building thumbnail images | ❌ No | Icon + accent color ring per building tab |
| Company logos | ❌ No | Company name + floor color accent sufficient |
| Building glow SVGs | Optional | Can add ambient radial glow behind each tower |

---

## 4. Component Architecture

### New files to create

```
src/
  data/
    buildings.ts           [NEW] — BUILDINGS config (3 buildings × floors × zones)
  components/
    campus/
      CampusViz.tsx        [NEW] — Root 3D campus scene (replaces BuildingViz)
      BuildingModel.tsx    [NEW] — Single tower: stack of FloorSlabs
      FloorSlab.tsx        [NEW] — One clickable floor with particles + label
      CampusBreadcrumb.tsx [NEW] — "Campus > Tower B > Floor 2 — FinTech"
    panels/
      BuildingSelector.tsx [NEW] — 3-tab building picker (left sidebar)
      FloorNavigator.tsx   [NEW] — Floor list within selected building
      CompanyPanel.tsx     [NEW] — Active company KPIs + zone telemetry heatmap
```

### Files to modify

```
src/data/floors.ts          → REPLACED by src/data/buildings.ts (deprecate)
src/hooks/useFirebaseData.tsx → Update ZONES_LIST + new building-level paths
src/routes/index.tsx          → Add activeBuilding state, replace components
src/styles.css                → Add campus-scene, building-group, active CSS rules
```

### Dashboard state

```ts
const [activeBuilding, setActiveBuilding] = useState<string>("bldg-a");
const [activeFloor, setActiveFloor] = useState<number>(1);

const activeBuildingConfig = BUILDINGS.find(b => b.id === activeBuilding);
const activeFloorConfig = activeBuildingConfig?.floors.find(f => f.id === activeFloor);
```

---

## 5. KPI Aggregation

| KPI | Before | After |
|---|---|---|
| Buildings count | `1` (hardcoded) | `3` (dynamic) |
| Total occupancy | Sum 5 zones | Sum all 14 zones across 3 buildings |
| Total kWh today | Sum 5 zones for date | Campus total + per-building breakdown |
| vs. baseline | Single building avg | Campus composite baseline |

### New Campus Summary bar (top of KPI card)

```
🏢 3 Buildings  |  🧑 142 occupants  |  ⚡ 1,240 kWh  |  📉 -12% vs baseline

Tower A  ■ 320 kWh   43 occ   ● Optimal
Tower B  ■ 580 kWh   78 occ   ● Optimal
Tower C  ■ 340 kWh   21 occ   ⚠ Warning
```

---

## 6. Execution Phases

### Phase 1 — Data Layer
- [ ] Create `src/data/buildings.ts` with all 3 buildings, floors, zones
- [ ] Define `FloorConfig` + `BuildingConfig` TypeScript interfaces
- [ ] Update `ZONES_LIST` in `useFirebaseData.tsx` (5 → 14 zones)
- [ ] Update Firebase subscription paths in the hook

### Phase 2 — Firebase RTDB Seeding (LIVE)
- [ ] Push zone documents (14 zones) to RTDB using `docs/data-schema.md` seed
- [ ] Push devices, staff, consumption_daily, logs/sensors for all 3 buildings
- [ ] Add `buildings` meta node to RTDB
- [ ] Verify Firebase security rules cover new paths

### Phase 3 — 3D Campus Scene
- [ ] Build `CampusViz.tsx` (3-building simultaneous layout)
- [ ] Build `BuildingModel.tsx` + `FloorSlab.tsx`
- [ ] Update `styles.css` (campus-scene, building-group, active/inactive states)
- [ ] Wire click: building → `setActiveBuilding`, floor → `setActiveFloor`

### Phase 4 — Navigator Panels
- [ ] Build `BuildingSelector.tsx` (3 tabs with `Building2` icon + accent color)
- [ ] Build `FloorNavigator.tsx` (floor rows with company name + live metrics)
- [ ] Replace `BuildingNavigator` in `index.tsx`
- [ ] Add `CampusBreadcrumb` above the right panel

### Phase 5 — Data Panels + Charts
- [ ] Build `CompanyPanel.tsx` (company header + zone telemetry heatmap)
- [ ] Update `TelemetryPanel` for new zone ID format
- [ ] Update Occupancy vs. Load chart scope to active building + floor
- [ ] Update KPI card for campus-wide totals + per-building row breakdown

---

## 7. Decisions — RESOLVED

| # | Question | Decision |
|---|---|---|
| Q1 | Firebase seeding approach | ✅ **Seed real Firebase RTDB now**, then build UI against live data |
| Q2 | 3D scene UX | ✅ **All 3 buildings visible simultaneously** — click any building to focus |
| Q3 | Tower B height | ✅ **Proportionally taller** — 4 slabs naturally taller than 3, no special scaling |
| Q4 | Building thumbnails | ❌ **No images** — lucide icon + per-building accent color ring only |
| Q5 | Floor/company colors | ✅ **Per-floor accent colors** — each floor/company has its own distinct OKLCH color |

---

## 8. Impact of Decisions on Implementation

### Q1 — Live Firebase First
- Phase 2 is **real RTDB seeding** (not mock data). All 14 zones, devices, staff, and consumption must be in Firebase **before** Phase 3 UI work begins.
- `useFirebaseData.tsx` paths updated alongside Phase 1 data layer work.

### Q2 — Simultaneous 3-Building Scene
- `CampusViz` renders all 3 `BuildingModel` components in one `campus-scene` div.
- Inactive buildings: `opacity: 0.45; filter: saturate(0.3)` — still visible, not hidden.
- Any building click → `setActiveBuilding()` → lifts that tower, dims others.

### Q3 — Natural Height Proportionality
- Tower A/C: 3 slabs × 90px = ~270px stack
- Tower B: 4 slabs × 90px = ~360px stack — taller naturally, **no special scaling logic needed**.
- Ground grid extended in the CSS to accommodate the taller silhouette.

### Q4 — No Thumbnails
- `BuildingSelector` tabs: `Building2` (lucide) icon + colored accent ring + building name label.
- No `generate_image` calls needed. Bundle stays lean.

### Q5 — Per-Floor Colors
- `FloorConfig.color` (unique per floor) drives: 3D slab fill, floor navigator row highlight, company panel header accent.
- `BuildingConfig.accentColor` (per building) drives: building selector tab highlight, active building glow filter color, breadcrumb accent text.
- These two color systems are **independent** — a floor's color and its building's accent color can differ.
"""

with open('docs/implementation-plan-3-buildings.md', 'w', encoding='utf-8') as f:
    f.write(content)

print("Done. Lines:", content.count("\n"), "Bytes:", len(content.encode('utf-8')))

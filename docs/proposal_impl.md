# BayOS Dashboard — Stakeholder Proposal & Implementation Brief
### Marina Bay Financial Centre (MBFC) — CDL Group

> **Document Type**: Implementation Proposal & Technical Brief  
> **Prepared For**: Marina Bay Financial Centre Stakeholders & Property Management  
> **Prepared By**: CDL BayOS Development Team  
> **Date**: July 2026  
> **Version**: 1.0

---

## Table of Contents

1. [Executive Summary](#1-executive-summary)
2. [Project Objective & Vision](#2-project-objective--vision)
3. [Property Context — Marina Bay Financial Centre](#3-property-context--marina-bay-financial-centre)
4. [System Architecture Overview](#4-system-architecture-overview)
5. [Data Model & Firebase Schema](#5-data-model--firebase-schema)
6. [3D Digital Twin Visualization](#6-3d-digital-twin-visualization)
7. [Dashboard Panels & Features](#7-dashboard-panels--features)
8. [Data Flow & Real-Time Pipeline](#8-data-flow--real-time-pipeline)
9. [Mobile Integration](#9-mobile-integration)
10. [Technology Stack](#10-technology-stack)
11. [Implementation Phases](#11-implementation-phases)
12. [KPIs & Success Metrics](#12-kpis--success-metrics)
13. [Security & Compliance](#13-security--compliance)
14. [Appendix — Zone & Floor Registry](#14-appendix--zone--floor-registry)

---

## 1. Executive Summary

**BayOS** (Building Operating System) is a real-time, occupant-centric smart building intelligence platform designed specifically for the Marina Bay Financial Centre (MBFC) campus — a three-tower Grade A office complex totaling 33, 50, and 46 storeys above the Marina Bay Link Mall podium.

The dashboard acts as the central command interface for property operations teams, facility managers, and enterprise tenants. It streams live telemetry from IoT sensors across all three towers, presents the campus as an interactive **3D digital twin**, and delivers actionable insights around **energy consumption, occupancy, HVAC performance, and device health** — all in a single, real-time web interface.

### What It Delivers

| Capability | Description |
|---|---|
| **Live Campus Visibility** | Real-time occupancy, temperature, CO₂, humidity, and lux data per zone, floor, and tower |
| **3D Digital Twin** | Interactive Three.js model of MBFC's 3 towers with floor-by-floor drill-down |
| **Energy Intelligence** | kWh tracking by building, floor, zone, and utility type (HVAC / Lighting / Monitors / Printers) |
| **Tenant Analytics** | Per-company (per-floor) occupancy and energy attribution |
| **Autonomous Event Log** | Real-time log of automated building actions (HVAC setback, daylight dimming, check-in events) |
| **Mobile Companion** | Employee check-in, comfort controls, and desk attribution via iOS/Android app |

---

## 2. Project Objective & Vision

### 2.1 The Problem

Managing a Grade A, multi-tenant financial district campus like MBFC generates enormous operational complexity:

- **Fragmented visibility** — property teams have no unified view of all three towers simultaneously
- **Reactive operations** — HVAC and lighting decisions are based on schedules rather than live occupancy
- **Opaque energy attribution** — energy is billed at building-level; floor-level tenant attribution is impossible
- **No occupant feedback loop** — employees have no way to influence their comfort environment
- **Manual reporting** — daily, weekly, and monthly data reports require significant manual effort

### 2.2 The BayOS Solution

BayOS transforms MBFC from a passively monitored facility into an **event-driven, intelligently managed campus**. The system:

1. **Ingests** real-time telemetry from IoT sensor nodes deployed across all zones
2. **Processes** occupancy signals, energy draws, and environmental readings continuously
3. **Visualizes** the campus in a 3D digital twin — interactive, floor-selectable, live-colored by conditions
4. **Automates** HVAC and lighting responses based on occupancy state (predictive setback, harvest dimming)
5. **Attributes** energy costs down to the individual tenant floor and desk level
6. **Empowers** employees with mobile controls for personal comfort

### 2.3 Strategic Alignment

| Objective | BayOS Contribution |
|---|---|
| **Green Mark Certification** | Automated energy tracking, baseline deviation monitoring, per-floor reporting |
| **Tenant Retention** | Comfort analytics, occupancy-driven HVAC, employee mobile controls |
| **ESG Reporting** | Granular kWh data by building, floor, and utility type, historical trends |
| **Operational Efficiency** | Fewer manual inspections, predictive HVAC, automated event log |
| **Data Monetization** | Tenant-facing dashboards, usage reports, occupancy benchmarking |

---

## 3. Property Context — Marina Bay Financial Centre

### 3.1 Campus Configuration

MBFC is a mixed-use integrated development in Singapore's Marina Bay precinct, co-developed by Hongkong Land, Keppel Land, and Cheung Kong Holdings. The campus comprises:

| Tower | Storeys | Address | BayOS ID | Footprint Style | Primary Use |
|---|---|---|---|---|---|
| **Tower 1** | 33 | 8 Marina Blvd | `bldg-a` | Octagonal (chamfered) | Professional services, banking |
| **Tower 2** | 50 | 10 Marina Blvd | `bldg-b` | Elongated hexagonal | Financial institutions, trading |
| **Tower 3** | 46 | 12 Marina Blvd | `bldg-c` | Rectangular with angled corners | Legal, consultancy, R&D |

> The Marina Bay Link Mall podium connects all three towers at basement and lower-ground levels — represented in the 3D scene as the shared podium structure.

### 3.2 Tenant Profile

Each floor is treated as **one independent tenant company** for the purpose of data attribution. This is intentional — in a Grade A financial district tower, a full floor is typically leased to a single enterprise tenant, enabling precise energy billing and occupancy analytics per company.

**Representative tenants modelled in the system:**

- Bay Engineering Ltd · Sales & Ops Co. · Design Studio Inc (Tower 1, Floors 1–3)
- Logistics Corp · FinTech Partners · MedData Systems · CloudScale AI (Tower 2, Floors 1–4)
- Quantum Labs · BioData Research · Material Science Inc (Tower 3, Floors 1–3)
- Remaining floors auto-populated from a 20-company roster (Apex Consulting, Vertex Solutions, Alpha Capital, Nirvana Technologies, etc.)

---

## 4. System Architecture Overview

```mermaid
graph TD
    subgraph DataSources["Data Sources & Simulators"]
        IoT["IoT Sensors (per zone)"]
        Mobile["Mobile Companion App (Check-ins, Comfort)"]
        Producer["BayOS Producer (Telemetry Simulator)"]
    end

    subgraph Backend["Real-Time Backend (Firebase)"]
        Auth["Firebase Auth (Anonymous Sign-In)"]
        RTDB[("Firebase Realtime Database")]
        
        ZonesNode["/zones"]
        DevicesNode["/devices"]
        StaffNode["/staff"]
        ConsumptionNode["/consumption_daily"]
        LogsNode["/logs/sensors & activity"]
        
        RTDB --- ZonesNode
        RTDB --- DevicesNode
        RTDB --- StaffNode
        RTDB --- ConsumptionNode
        RTDB --- LogsNode
    end

    subgraph Presentation["Presentation Layer (BayOS Dashboard)"]
        Hook["useFirebaseData Hook (WebSocket Streams)"]
        Store["Zustand Global State (activeBuilding, activeFloor)"]
        
        subgraph Views["Dashboard Views & Components"]
            Twin["3D Digital Twin (Three.js WebGL)"]
            KPIs["Campus KPI Card"]
            Selector["Building Selector"]
            Navigator["Floor Navigator"]
            Heatmap["Company Live Heatmap"]
            Utility["Utility Energy Chart"]
            OccChart["Occupancy vs Load Area Chart"]
            DeviceGrid["Device Status Grid"]
            Events["Autonomous Event Feed"]
        end
    end

    DataSources -->|WebSocket / HTTP Write| RTDB
    Auth -->|Authorize| Hook
    RTDB -->|Live 'onValue' Stream| Hook
    Hook --> Views
    Store <--> Views
```

### 4.1 Component Map

```mermaid
graph LR
    subgraph Routes["Routes"]
        Index["index.tsx (Main Overview)"]
        Workforce["workforce.tsx (Analytics)"]
    end

    subgraph CampusComponents["3D Campus Components"]
        CampusViz["CampusViz.tsx (Three.js)"]
        BuildingModel["BuildingModel.tsx (Floor Slabs)"]
    end

    subgraph Panels["Dashboard Panels"]
        KPICard["CampusKpiCard.tsx"]
        BldgSelector["BuildingSelector.tsx"]
        FloorNav["FloorNavigator.tsx"]
        CompanyPan["CompanyPanel.tsx (Heatmap)"]
        UtilPan["UtilityPanel.tsx"]
        DevGrid["DeviceGrid.tsx"]
    end

    subgraph Shared["Shared Components"]
        Navbar["Navbar.tsx"]
        Hero["Hero.tsx"]
        Breadcrumb["CampusBreadcrumb.tsx"]
    end

    subgraph Core["Data & State"]
        BldgsData["buildings.ts (Campus Config)"]
        FbaseHook["useFirebaseData.tsx"]
        ZustandStore["useBayOSStore.ts"]
    end

    Index --> CampusComponents
    Index --> Panels
    Index --> Shared
    Panels --> Core
    CampusComponents --> Core
```

---

## 5. Data Model & Firebase Schema

### 5.1 Zone Naming Convention

All data paths and IDs follow a hierarchical naming system:

```
{buildingId}-f{floorNumber}-{suffix}

Examples:
  bldg-a-f1-main    -> Tower 1, Floor 1, Main workspace
  bldg-a-f1-lounge  -> Tower 1, Floor 1, Break lounge
  bldg-b-f2-conf    -> Tower 2, Floor 2, Conference suite
  bldg-b-f4-server  -> Tower 2, Floor 4, Server room
```

### 5.2 Firebase Realtime Database Schema

The entire platform state lives in Firebase RTDB under the following top-level nodes:

```mermaid
graph TD
    Root[("Firebase RTDB Root")]
    
    Root --> Zones["/zones/{zoneId}"]
    Zones --> ZMeta["meta (name, buildingId, floorKey, capacity)"]
    Zones --> ZSensors["liveSensors (tempC, humidity, co2ppm, lux, occupancy)"]

    Root --> Devices["/devices/{deviceId}"]
    Devices --> DMeta["meta (type, buildingId, floorKey, zoneId, label)"]
    Devices --> DStatus["status (online, lastPing, powerW)"]

    Root --> Staff["/staff/{staffId}"]
    Staff --> SProf["profile (name, department, deskId)"]
    Staff --> SStat["status (present, lastSeen)"]

    Root --> Cons["/consumption_daily/{date}"]
    Cons --> CByBldg["byBuilding/{buildingId}/byFloor/{floorKey}/byZone/{zoneId}"]
    Cons --> CByStaff["byStaff/{staffId}"]

    Root --> Logs["/logs"]
    Logs --> LSens["sensors/{buildingId}/{floorKey}/{zoneId}/{date}/{hhmm}"]
    Logs --> LAct["activity/{staffId}/{date}/{hhmm}"]
```

#### Node 1: `zones/{zoneId}` — Live IoT Sensor State

```json
"zones": {
  "bldg-a-f1-main": {
    "meta": {
      "name": "Engineering Floor",
      "buildingId": "bldg-a",
      "floorKey": "bldg-a-f1",
      "company": "Bay Engineering Ltd",
      "capacity": 20
    },
    "liveSensors": {
      "tempC": 22.4,
      "humidity": 54,
      "co2ppm": 487,
      "lux": 410,
      "occupancy": 14
    }
  }
}
```

**What each field means:**

| Field | Unit | Source | Dashboard Use |
|---|---|---|---|
| `tempC` | °C | HVAC sensor / mobile override | Zone heatmap color, Warning trigger |
| `humidity` | % RH | Environmental sensor | Zone heatmap tooltip |
| `co2ppm` | ppm | Air quality sensor | Zone detail card |
| `lux` | lux | Lighting sensor / mobile override | Lighting efficiency gauge |
| `occupancy` | integer (people) | Wi-Fi probing / mobile check-in | KPI bar, floor navigator, chart |

---

#### Node 2: `devices/{deviceId}` — Device Registry & Status

```json
"devices": {
  "dev-bldg-a-f1-001": {
    "meta": {
      "type": "HVAC",
      "buildingId": "bldg-a",
      "floorKey": "bldg-a-f1",
      "zoneId": "bldg-a-f1-main",
      "label": "HVAC Unit A1-F1"
    },
    "status": {
      "online": true,
      "lastPing": "2026-07-21 09:15",
      "powerW": 1800
    }
  }
}
```

Device types tracked: **HVAC units, lighting controllers, workstation monitors, network access points, printers**.

---

#### Node 3: `staff/{staffId}` — Employee Profiles & Presence

```json
"staff": {
  "bldg-a-f1-main_s1": {
    "profile": {
      "name": "Alice Chen",
      "department": "Engineering",
      "buildingId": "bldg-a",
      "floorKey": "bldg-a-f1",
      "zoneId": "bldg-a-f1-main",
      "deskId": "A-F1-D01"
    },
    "status": {
      "present": true,
      "lastSeen": "2026-07-21 08:47"
    }
  }
}
```

---

#### Node 4: `consumption_daily/{date}` — Energy Attribution

The consumption tree enables energy drill-down at every level from campus to individual zone utility type:

```json
"consumption_daily": {
  "2026-07-21": {
    "byBuilding": {
      "bldg-a": {
        "kwhTotal": 320.4,
        "byFloor": {
          "bldg-a-f1": {
            "byZone": {
              "bldg-a-f1-main": {
                "kwhTotal": 14.2,
                "kwhByType": {
                  "hvac": 7.8,
                  "monitor": 3.4,
                  "light": 2.1,
                  "printer": 0.9
                }
              }
            }
          }
        }
      }
    },
    "byStaff": {
      "bldg-a-f1-main_s1": {
        "kwhAttributed": 0.485
      }
    }
  }
}
```

> This hierarchical structure enables the dashboard's **building → floor → zone → utility type** drill-down in a single Firebase read. All levels are pre-aggregated by the BayOS Producer simulator.

---

#### Node 5: `logs/sensors/{buildingId}/{floorKey}/{zoneId}/{date}/{hhmm}` — Sensor Time Series

```json
"logs": {
  "sensors": {
    "bldg-a": {
      "bldg-a-f1": {
        "bldg-a-f1-main": {
          "2026-07-21": {
            "0800": { "occupancy": 4,  "tempC": 21.8, "co2ppm": 420 },
            "0830": { "occupancy": 11, "tempC": 22.1, "co2ppm": 460 },
            "0900": { "occupancy": 16, "tempC": 22.4, "co2ppm": 487 }
          }
        }
      }
    }
  },
  "activity": {
    "bldg-a-f1-main_s1": {
      "2026-07-21": {
        "0830": {
          "event": "check_in",
          "deskId": "A-F1-D01",
          "zoneId": "bldg-a-f1-main"
        }
      }
    }
  }
}
```

These 30-minute time-tick records power the **Occupancy vs. Load** area chart — showing how energy draw correlates with headcount across the business day.

---

### 5.3 TypeScript Data Interfaces

The dashboard enforces strict typing over this schema via:

```typescript
export interface FloorConfig {
  id: number;           // 1-based floor number
  floorKey: string;     // "bldg-a-f1"
  name: string;         // "Floor 1"
  company: string;      // Tenant company name
  zones: string[];      // Zone IDs on this floor
  status: "Optimal" | "Warning" | "Critical";
  temp: number;         // Live average temp from zones
  occ: number;          // Live total occupancy from zones
  capacity: number;     // Configured desk capacity
  color: string;        // Per-floor OKLCH accent color
}

export interface BuildingConfig {
  id: string;           // "bldg-a" | "bldg-b" | "bldg-c"
  name: string;         // "Tower 1 — MBFC A"
  shortName: string;    // "Tower 1"
  address: string;      // "8 Marina Blvd, Marina Bay"
  accentColor: string;  // Building accent for UI highlights
  floors: FloorConfig[];
}
```

---

## 6. 3D Digital Twin Visualization

### 6.1 What It Is

The centerpiece of the BayOS dashboard is a **real-time 3D digital twin** of the MBFC campus. Using Three.js (WebGL), the system renders an accurate, interactive model of all three towers with:

- **Correct storey counts**: Tower 1 = 33F, Tower 2 = 50F, Tower 3 = 46F
- **Accurate KPF architectural forms**: Tower 1 is octagonal, Tower 2 hexagonal, Tower 3 rectangular with chamfered corners — matching MBFC's actual crystalline facade geometry
- **Real-time floor coloring**: Each floor slab glows based on live sensor state (occupancy, temperature)
- **Full interactivity**: Drag to orbit, scroll to zoom, click any floor slab to drill into that tenant's data
- **Marina Bay context**: Ground plane, simulated bay water, and shared podium (Marina Bay Link Mall) rendered beneath the towers

### 6.2 Tower Geometry Specifications

```javascript
const TOWERS = [
  { id: "bldg-a", name: "Tower 1", storeys: 33,
    plate: "oct",     w: 5.2, d: 5.2, c: 1.7,  // octagonal chamfer
    pos: [-19, 5],    crownDir: [1, 0] },

  { id: "bldg-b", name: "Tower 2", storeys: 50,
    plate: "hex",     w: 6.4, d: 5.0, c: 2.1,  // elongated hexagon
    pos: [0, -7],     crownDir: [-1, 0] },

  { id: "bldg-c", name: "Tower 3", storeys: 46,
    plate: "rectang", w: 5.8, d: 5.0, c: 1.9,  // rectangle with angled corners
    pos: [18, 6],     crownDir: [0, 1] },
];
```

Each floor is a real **extruded slab** (not a flat face) with proper depth, occlusion, and a chamfered/faceted silhouette. The crown of each tower tapers and shears over the top 6 floors, replicating the crystalline crown forms visible in MBFC's architecture.

### 6.3 Floor State Visual System

Every floor slab in the 3D scene changes appearance in real time based on its live data state:

| State | Visual Treatment | Trigger |
|---|---|---|
| **Inactive tower** | 15% opacity, muted edges | Any non-selected building |
| **Active tower, unselected floor** | 22% opacity, moderate edges | Building selected but not this floor |
| **Hovered floor** | Teal glow, 40% opacity, teal edges | Mouse hover |
| **Active (selected) floor** | Orange glow, 55% opacity, pulsing orange edges + point light | Click to select |
| **Randomly lit floors** | Teal emissive glow at 32% intensity | 28% probability (office windows lit) |

The pulsing active floor also emits a **dynamic point light** (`intensity = 2.6 + 1.4 × sin(t×3)`) that illuminates surrounding geometry, creating a high-end visualization effect.

### 6.4 Interaction Model

```mermaid
flowchart TD
    User([User Interactive Action])
    
    User -->|1. Drag / Orbit| Cam[Rotate Three.js Camera]
    User -->|2. Scroll / Zoom| Zoom[Dolly Camera In/Out]
    User -->|3. Hover Floor| Hover[Show Floor Tooltip & Highlight Edge]
    User -->|4. Click Floor Slab| Click[Raycast Pick Event]
    
    Click --> SetState["Update Zustand Store\n(setActiveBuilding & setActiveFloor)"]
    
    SetState -->|Highlight Slab| TwinRender["3D Scene: Lift & Pulse Active Slab\n(Pulsing Orange Light)"]
    SetState -->|Sync Right Panel| Company["Company Panel: Update Heatmap & Sensors"]
    SetState -->|Sync Utility Panel| Utility["Utility Panel: Energy Breakdown"]
    SetState -->|Sync Charts| Chart["Occupancy vs Load Area Chart"]
    SetState -->|Sync Devices| DevGrid["Device Grid: Filter by Active Floor"]
```

| User Action | Dashboard Response |
|---|---|
| Drag (orbit) | Rotate 3D camera around campus |
| Scroll (zoom) | Camera dolly in/out (34–150 unit range) |
| Hover floor slab | Tooltip: "Tower 2 · Floor 38 / 50" |
| Click floor slab | Sets activeBuilding + activeFloor; updates all panels |
| Auto-rotation (default) | Slow 0.0018 rad/frame yaw while not hovered/dragging |

### 6.5 Projected Tower Labels

Floating tower name labels are positioned above each tower peak using **3D-to-2D projection** computed in the render loop. Labels track the camera as it orbits and display the tower name + storey count. The active tower label renders in orange; others in white.

### 6.6 Technical Rendering Notes

- **No external 3D asset files** — all geometry is procedurally generated via Three.js `ExtrudeGeometry` from 2D `Shape` outlines
- **Bundle-lean** — no GLTF/GLB files, no Babylon.js or Unity WebGL — just Three.js geometry
- **Anti-aliased WebGL** — `antialias: true`, pixel ratio capped at 2× for Retina display quality
- **Fog** — `THREE.Fog(0x070b11, 90, 210)` creates atmospheric depth at scene edges
- **Responsive** — `ResizeObserver` keeps the renderer synchronized to the panel container

---

## 7. Dashboard Panels & Features

The dashboard is organized as a **responsive 12-column grid** with four zones:

```
+-------------+----------------------+-----------+
|  LEFT       |  CENTER              |  RIGHT    |
|  (3 cols)   |  (6 cols)            |  (3 cols) |
|             |                      |           |
|  Campus     |  3D Digital Twin     |  Company  |
|  KPI Bar    |  (Three.js WebGL)    |  Panel    |
|             |                      |           |
|  Building   |                      |  Utility  |
|  Selector   |                      |  Chart    |
|             |                      |           |
|  Floor      |                      |           |
|  Navigator  |                      |           |
+-------------+----------------------+-----------+
+-----------------------------------+------------+
|  Occupancy vs. Load Area Chart    |  Autonomous|
|  (30-minute time ticks)           |  Event Feed|
+-----------------------------------+------------+
+----------------------------------------------------+
|  Device Grid (HVAC / Lighting / Monitors / APs)    |
+----------------------------------------------------+
```

### 7.1 Campus KPI Card

**Purpose**: Instant campus-wide health at a glance.

| Metric | Data Source | Description |
|---|---|---|
| **Total Energy Today** | `consumption_daily/{date}/byBuilding/*/kwhTotal` | Sum of all kWh across 3 buildings |
| **Buildings Count** | Static config | Always 3 (MBFC campus) |
| **Total Occupants** | `zones/*/liveSensors/occupancy` | Sum across all live zones |
| **vs. Baseline** | Calculated from `consumption_daily` history | % deviation from average daily kWh |
| **Per-Building kWh** | Per-building consumption node | Individual tower breakdown |

Status pills show `Optimal` (green) or `Warning` (amber) based on whether any floor temperature is outside 19.5°C – 24.5°C.

### 7.2 Building Selector

Three accent-colored tabs — one per tower. Clicking a tab:
- Updates `activeBuilding` in the Zustand store
- Resets `activeFloor` to 1
- Triggers all downstream panels to reload data for the new building context

### 7.3 Floor Navigator

A scrollable list of all floors in the currently selected building:
- Tower 1: 33 rows
- Tower 2: 50 rows
- Tower 3: 46 rows

Each row shows: floor number, company name, live occupancy count, status dot, and per-floor accent color.

### 7.4 3D Campus Visualization

*(See Section 6 for full detail)*

### 7.5 Company Panel — Live Zone Heatmap

Displays the live zone heatmap for the **active tenant** (active building × active floor).

Each zone tile's background gradient encodes the live temperature:

| Temperature | Color | Status |
|---|---|---|
| < 20°C | Blue radial gradient | Cold |
| 20–22.5°C | Teal radial gradient | Optimal |
| 22.5–24.5°C | Amber radial gradient | Warm |
| > 24.5°C | Orange-red radial gradient | Hot |

Each tile also shows: zone name, occupancy count (live/capacity), temperature, humidity (%RH), CO₂ (ppm), and a pulsing dot if the zone is occupied.

### 7.6 Utility Panel — Energy Breakdown

A horizontal bar chart breaking energy down by utility type for the active floor:

| Utility | Typical Share | Data Path |
|---|---|---|
| HVAC | ~55% | `kwhByType.hvac` |
| Monitors | ~24% | `kwhByType.monitor` |
| Lighting | ~15% | `kwhByType.light` |
| Printers | ~6% | `kwhByType.printer` |

### 7.7 Occupancy vs. Load Chart

An area chart rendering two overlaid time series across the business day in 30-minute ticks:

1. **Wi-Fi Occupancy** (teal) — sum of `occupancy` from sensor logs for all zones on the active floor
2. **Total Power Load in kW** (amber) — computed from occupancy × device load model:

```
totalLoadW = hvacW + lightW + printerW + monitorW

Where:
  hvacW    = 1800W if occupied, 120W if empty (HVAC setback)
  lightW   = 196W if occupied, 8W if empty (harvest dimming)
  printerW = 150W if occupied, 8W in standby
  monitorW = occ x 32W + (capacity - occ) x 2W (standby draws)
```

This chart is the key operational proof-point — it visually demonstrates the **correlation between headcount and energy draw**, and proves the energy-saving effect of occupancy-driven automation.

### 7.8 Autonomous Event Feed

A live feed of the last 5 building automation events for the active floor:

1. **Staff activity events** — check-in/check-out records from `logs/activity/{staffId}` filtered to the active building and floor
2. **Default system events** — HVAC setback confirmations, daylight harvest activation

Each event shows: title, metadata (desk ID, zone, timestamp), and a status badge.

### 7.9 Device Grid

A full table of all devices registered to the active building and floor:

| Column | Source | Description |
|---|---|---|
| Device Name | `devices/{id}/meta.label` | Human-readable device label |
| Type | `devices/{id}/meta.type` | HVAC / Lighting / Monitor / AP / Printer |
| Zone | `devices/{id}/meta.zoneId` | Zone the device belongs to |
| Status | `devices/{id}/status.online` | Online (green) / Offline (red) |
| Last Ping | `devices/{id}/status.lastPing` | Last heartbeat timestamp |
| Power Draw | `devices/{id}/status.powerW` | Current consumption in Watts |
| Assigned Staff | Matched from `staff` by zone | Staff member using the device |

---

## 8. Data Flow & Real-Time Pipeline

### 8.1 How Live Data Reaches the Dashboard

```mermaid
sequenceDiagram
    autonumber
    participant Sensor as IoT Sensor / Mobile
    participant RTDB as Firebase Realtime DB
    participant Hook as useFirebaseData (Context)
    participant Store as Zustand Store
    participant UI as Dashboard Components
    participant Three as Three.js 3D Twin Scene

    Sensor->>RTDB: Push live telemetry update (tempC, occupancy, powerW)
    RTDB-->>Hook: Trigger WebSocket 'onValue' event (< 200ms)
    Hook->>UI: React state update (Zones / Consumption / Logs)
    UI->>UI: Re-calculate KPIs & chart series
    Store->>Three: Active selection signal (Imperative subscription)
    Three->>Three: Animate active slab color & emissive glow (Render loop)
```

```
IoT Sensor / Mobile App
        |
        v  (HTTP/SDK write)
Firebase Realtime Database (RTDB)
        |
        v  (WebSocket onValue subscription)
useFirebaseData hook (React Context)
        |
        v  (React state / useMemo)
Dashboard Components
        |
        +-> CampusViz (Three.js render loop reads refs, not state)
        +-> CampusKpiCard (totalOccupancy, totalKwhToday, baselineComparison)
        +-> FloorNavigator (dynamicBuildings with live temp/occ per floor)
        +-> CompanyPanel (zones object for active floor's zone IDs)
        +-> UtilityPanel (utilityData from consumption_daily)
        +-> AreaChart (chartData from sensorLogs time series)
        +-> EventFeed (dynamicEvents from staff activity logs)
        +-> DeviceGrid (devices + staff cross-referenced)
```

### 8.2 Firebase Subscriptions

The `useFirebaseData` hook establishes **persistent WebSocket subscriptions** via Firebase's `onValue` listener — every write to the database is reflected on the dashboard in under 200ms without any polling:

```typescript
// Subscriptions established on authenticated user:
onValue(ref(db, "zones"))                      // live sensor state
onValue(ref(db, "devices"))                    // device registry
onValue(ref(db, "consumption_daily"))          // energy attribution
onValue(ref(db, "staff"))                      // employee presence
onValue(ref(db, "leaderboard"))                // workforce analytics
onValue(ref(db, `logs/sensors/${buildingId}/${floorKey}/${zoneId}`))
                                               // per-zone 30-min time series
```

All subscriptions are initialized after **Firebase Anonymous Authentication** is established.

### 8.3 State Management

Global UI state is managed by a **Zustand store** (`useBayOSStore`):

```typescript
interface BayOSStore {
  activeBuilding: string;    // "bldg-a" | "bldg-b" | "bldg-c"
  activeFloor: number;       // 1-based floor number
  hovered: { building: string; floor: number } | null;
  setActiveBuilding: (id: string) => void;
  setActiveFloor: (floor: number) => void;
  setHovered: (h: HoveredState | null) => void;
}
```

The 3D visualization subscribes to this store **imperatively** (via `useBayOSStore.subscribe`) instead of re-rendering on state changes — this prevents Three.js from being reconstructed on every click while keeping the floor selection highlight synchronized.

---

## 9. Mobile Integration

### 9.1 Overview

The **BayOS Mobile Companion App** (iOS / Android) integrates with the same Firebase RTDB, allowing employees to:

1. **Check in/out** via QR code desk scan or geofencing
2. **Override comfort settings** — zone temperature and lux level
3. **View their own energy attribution** — personal kWh dashboard

### 9.2 Check-In Flow

```mermaid
sequenceDiagram
    autonumber
    actor Employee
    participant App as Mobile Companion App
    participant RTDB as Firebase RTDB
    participant Dash as BayOS Dashboard

    Employee->>App: Scans Desk QR Code / Geofence Check-in
    App->>RTDB: Multi-path Atomic Write (staff status & activity log)
    App->>RTDB: Transaction Increment (zones/{zoneId}/liveSensors/occupancy)
    RTDB-->>Dash: Stream updated occupancy & activity log (< 200ms)
    Dash->>Dash: Update 3D Twin Occupancy Dots & Heatmap
    Dash->>Dash: Append entry to Autonomous Event Feed
```

When an employee checks in, an atomic multi-path write fires:

```json
{
  "staff/{staffId}/status/present": true,
  "staff/{staffId}/status/lastSeen": "2026-07-21 08:30",
  "logs/activity/{staffId}/2026-07-21/0830": {
    "event": "check_in",
    "deskId": "A-F1-D01",
    "zoneId": "bldg-a-f1-main"
  }
}
```

Followed by a transaction-safe increment to `zones/bldg-a-f1-main/liveSensors/occupancy`.

This immediately updates: zone occupancy counter, floor navigator row, 3D twin occupancy dots, and the event feed.

### 9.3 Comfort Control

```json
// Mobile comfort override:
// Path: zones/bldg-a-f1-main/liveSensors
{
  "tempC": 21.8,
  "lux": 450
}
```

The zone heatmap updates in real time. If temperature crosses a threshold, floor status changes to Warning.

### 9.4 Energy Attribution

```json
// Path: consumption_daily/2026-07-21/byStaff/{staffId}
{
  "kwhAttributed": 0.485
}
```

Powers the Workforce Analytics page and enables per-employee sustainability scoring.

#### Mobile SDK Examples

**Kotlin (Android)**:
```kotlin
val database = FirebaseDatabase.getInstance().reference

fun checkInEmployee(staffId: String, zoneId: String, deskId: String) {
    val updates = hashMapOf<String, Any>(
        "staff/$staffId/status/present" to true,
        "staff/$staffId/status/lastSeen" to "2026-07-21 08:30",
        "logs/activity/$staffId/2026-07-21/0830" to mapOf(
            "event" to "check_in",
            "deskId" to deskId,
            "zoneId" to zoneId
        )
    )
    database.updateChildren(updates).addOnSuccessListener {
        val occRef = database.child("zones/$zoneId/liveSensors/occupancy")
        occRef.runTransaction(object : Transaction.Handler {
            override fun doTransaction(mutableData: MutableData): Transaction.Result {
                val current = mutableData.getValue(Int::class.java) ?: 0
                mutableData.value = current + 1
                return Transaction.success(mutableData)
            }
            override fun onComplete(e: DatabaseError?, c: Boolean, s: DataSnapshot?) {}
        })
    }
}
```

**Swift (iOS)**:
```swift
func checkInEmployee(staffId: String, zoneId: String, deskId: String) {
    let ref = Database.database().reference()
    let updates: [String: Any] = [
        "staff/\(staffId)/status/present": true,
        "staff/\(staffId)/status/lastSeen": "2026-07-21 08:30",
        "logs/activity/\(staffId)/2026-07-21/0830": [
            "event": "check_in", "deskId": deskId, "zoneId": zoneId
        ]
    ]
    ref.updateChildValues(updates) { (error, dbRef) in
        if error == nil {
            let occRef = ref.child("zones/\(zoneId)/liveSensors/occupancy")
            occRef.runTransactionBlock({ (currentData) -> TransactionResult in
                let current = currentData.value as? Int ?? 0
                currentData.value = current + 1
                return TransactionResult.success(withValue: currentData)
            })
        }
    }
}
```

---

## 10. Technology Stack

### 10.1 Frontend

| Technology | Version | Role |
|---|---|---|
| **React** | 19 | UI component framework |
| **TypeScript** | 5.x | Type-safe development |
| **TanStack Start** | Latest | Full-stack framework (SSR + hydration) |
| **TanStack Router** | Latest | Type-safe file-based routing |
| **Zustand** | 5.x | Lightweight global state management |
| **Three.js** | r165+ | WebGL 3D digital twin rendering |
| **Recharts** | 2.x | Responsive charting library |
| **TailwindCSS** | v4 | Utility-first styling via Vite plugin |
| **Lucide React** | Latest | Icon set |

### 10.2 Color System — OKLCH

BayOS uses the **OKLCH color space** — a perceptually uniform model that allows precise control over lightness, chroma, and hue. All colors are authored as `oklch(L C H)` values, ensuring vibrant, harmonious dark-mode palettes:

```css
--color-teal:    oklch(0.88 0.15 190);   /* primary accent — live indicators */
--color-orange:  oklch(0.82 0.14 90);    /* energy / load data */
--color-warning: oklch(0.82 0.18 60);    /* warning states */
--color-success: oklch(0.82 0.16 150);   /* optimal states */
```

### 10.3 Backend / Database

| Technology | Role |
|---|---|
| **Firebase Realtime Database** | Low-latency WebSocket streaming for all live data |
| **Firebase Authentication** | Anonymous sign-in for client-side read access |
| **BayOS Producer** | Background simulator generating realistic telemetry ticks |
| **Cloudflare Workers / Nitro** | Edge deployment of the SSR server |

### 10.4 Development Tooling

| Tool | Role |
|---|---|
| **Vite** | Development server and production bundler |
| **Bun** | Package manager and runtime |
| **ESLint** | Code quality enforcement |
| **Prettier** | Code formatting |

---

## 11. Implementation Phases

```mermaid
flowchart LR
    P1["Phase 1: Data Layer<br/>(TypeScript Interfaces)"] --> P2["Phase 2: Firebase Seeding<br/>(Live RTDB Nodes)"]
    P2 --> P3["Phase 3: 3D Campus Scene<br/>(Three.js WebGL MBFC Towers)"]
    P3 --> P4["Phase 4: Navigator Panels<br/>(Building/Floor Selectors)"]
    P4 --> P5["Phase 5: Data Panels & Charts<br/>(Heatmaps, Utility, Occ/Load)"]
    P5 --> P6["Phase 6: Mobile Integration<br/>(Check-in & Comfort Controls)"]
    P6 --> P7["Phase 7: Production Hardening<br/>(Security, Performance & Edge SSR)"]

    style P1 fill:#10b981,stroke:#059669,color:#fff
    style P3 fill:#10b981,stroke:#059669,color:#fff
    style P4 fill:#10b981,stroke:#059669,color:#fff
    style P5 fill:#10b981,stroke:#059669,color:#fff
    style P2 fill:#f59e0b,stroke:#d97706,color:#fff
    style P6 fill:#6366f1,stroke:#4f46e5,color:#fff
    style P7 fill:#6366f1,stroke:#4f46e5,color:#fff
```

### Phase 1 — Data Layer ✅ Complete

- [x] `src/data/buildings.ts` — 3-building campus config (Tower 1: 33F, Tower 2: 50F, Tower 3: 46F)
- [x] `BuildingConfig` and `FloorConfig` TypeScript interfaces
- [x] `ALL_ZONES` array (derived from BUILDINGS, used by Firebase hook)
- [x] Zone naming convention: `{buildingId}-f{floor}-{suffix}`

### Phase 2 — Firebase RTDB Seeding (In Progress)

- [ ] Push all 14 named zones to Firebase (`bldg-a-f1-main` through `bldg-c-f3-main`)
- [ ] Seed device records for all 3 buildings × floors
- [ ] Seed staff profiles for all buildings
- [ ] Seed `consumption_daily` with multi-day historical records per nested path schema
- [ ] Seed `logs/sensors/{buildingId}/{floorKey}/{zoneId}` time series data
- [ ] Verify Firebase security rules cover new `byBuilding` consumption node

### Phase 3 — 3D Campus Scene ✅ Complete

- [x] `CampusViz.tsx` — Three.js scene with MBFC tower geometries (octagonal T1, hexagonal T2, rectangular T3)
- [x] `BuildingModel.tsx` — Floor slab layer management
- [x] Crystalline crown taper on top 6 floors of each tower
- [x] Marina Bay podium structure + bay water plane
- [x] Ground grid + atmospheric fog
- [x] Orbit controls (drag, scroll-zoom)
- [x] Raycast pick — click floor slab → sets Zustand `activeBuilding` + `activeFloor`
- [x] Projected tower labels (3D position → 2D screen coordinates)
- [x] Auto-rotation with hover/drag pause
- [x] `styles.css` — campus scene, panel, glow, and animation tokens

### Phase 4 — Navigator Panels ✅ Complete

- [x] `BuildingSelector.tsx` — 3 accent-colored building tabs
- [x] `FloorNavigator.tsx` — Per-building floor list with live occ + status
- [x] `CampusKpiCard.tsx` — Campus-wide energy + occupancy + baseline comparison
- [x] `CampusBreadcrumb.tsx` — Campus > Tower X > Floor Y — Company Name

### Phase 5 — Data Panels & Charts ✅ Complete

- [x] `CompanyPanel.tsx` — Zone heatmap with temperature gradient + live sensor readings
- [x] `UtilityPanel.tsx` — Energy breakdown by HVAC / Monitors / Lighting / Printers
- [x] `DeviceGrid.tsx` — Device table filtered by active building + floor key
- [x] Occupancy vs. Load area chart — 30-minute time series for active floor
- [x] Autonomous Event Feed — staff check-in/out events + system events
- [x] `workforce.tsx` — Full workforce analytics page with department charts

### Phase 6 — Mobile App Integration (Upcoming)

- [ ] iOS app — Firebase SDK integration for check-in atomic writes
- [ ] Android app — same specification in Kotlin
- [ ] Geofencing trigger for automatic check-in on campus arrival
- [ ] QR code desk assignment flow
- [ ] Comfort control UI (temperature + lux sliders)
- [ ] Personal energy dashboard (daily kWh attributed)

### Phase 7 — Production Hardening (Upcoming)

- [ ] Firebase security rules review — production-safe write rules for mobile app paths
- [ ] Rate limiting on mobile writes (prevent occupancy count drift)
- [ ] Historical data archiving (move logs older than 90 days to cold storage)
- [ ] Performance audit — Three.js geometry instancing for 129 floor slabs
- [ ] Error boundary implementation for Firebase subscription failures
- [ ] Cloudflare Workers deployment for edge SSR

---

## 12. KPIs & Success Metrics

### 12.1 Operational KPIs (Tracked in Dashboard)

| KPI | Formula | Target |
|---|---|---|
| **Campus Energy Today** | Sum kWh across all 3 buildings | Reduction vs. baseline |
| **Occupancy Rate** | Sum occ / Sum capacity × 100% | > 70% during business hours |
| **HVAC Efficiency** | HVAC kWh / occupied hours | Trend down vs. prior periods |
| **Baseline Deviation** | (today kWh - avg kWh) / avg kWh | <= -5% target (energy savings) |
| **Zone Temp Compliance** | % zones in 20–24.5°C band | > 95% |
| **Device Uptime** | % devices showing `online: true` | > 98% |

### 12.2 Business Outcomes (Stakeholder Level)

| Outcome | Measurement | Timeline |
|---|---|---|
| **Energy Cost Reduction** | % reduction in monthly utility bills vs. pre-BayOS baseline | 6 months post-deployment |
| **Tenant Satisfaction** | NPS improvement via comfort analytics and mobile controls | 3 months post-mobile launch |
| **ESG Reporting Automation** | Hours saved per quarterly sustainability report | Month 3 onwards |
| **Green Mark Score** | Verified energy metering data submitted to BCA | Annual certification cycle |
| **Operational Staff Savings** | Fewer manual floor inspections per week | Month 6 onwards |

---

## 13. Security & Compliance

### 13.1 Authentication

All Firebase RTDB reads require **Anonymous Authentication** (`signInAnonymously`). This means:
- Unauthenticated clients cannot read any data
- The dashboard authenticates silently on load without requiring user login credentials
- Mobile app writes use **Firebase App Check** + JWT tokens in production

### 13.2 Data Residency

Firebase RTDB is configured on the **asia-southeast1 (Singapore)** region, keeping all MBFC sensor data within Singapore's jurisdiction and compliant with PDPA requirements.

### 13.3 Environment Variables

All Firebase credentials are stored as environment variables and never committed to version control:

```
VITE_FIREBASE_API_KEY
VITE_FIREBASE_AUTH_DOMAIN
VITE_FIREBASE_PROJECT_ID
VITE_FIREBASE_DATABASE_URL
VITE_FIREBASE_MEASUREMENT_ID
```

### 13.4 Data Privacy

- Staff presence data (`staff/{staffId}/status`) contains names and desk assignments
- In production, this data must only be readable by authenticated admin users, not anonymous clients
- Employee-facing views will use employee-specific JWT tokens scoped to their own data paths only

---

## 14. Appendix — Zone & Floor Registry

### Tower 1 (bldg-a) — 33 Floors — 8 Marina Blvd

| Floor | Floor Key | Company | Zones |
|---|---|---|---|
| 1 | bldg-a-f1 | Bay Engineering Ltd | bldg-a-f1-main, bldg-a-f1-lounge |
| 2 | bldg-a-f2 | Sales & Ops Co. | bldg-a-f2-main, bldg-a-f2-ctrl |
| 3 | bldg-a-f3 | Design Studio Inc | bldg-a-f3-main |
| 4–33 | bldg-a-f{n} | Auto-assigned (20-company roster) | bldg-a-f{n}-main |

### Tower 2 (bldg-b) — 50 Floors — 10 Marina Blvd

| Floor | Floor Key | Company | Zones |
|---|---|---|---|
| 1 | bldg-b-f1 | Logistics Corp | bldg-b-f1-main |
| 2 | bldg-b-f2 | FinTech Partners | bldg-b-f2-main, bldg-b-f2-conf |
| 3 | bldg-b-f3 | MedData Systems | bldg-b-f3-main |
| 4 | bldg-b-f4 | CloudScale AI | bldg-b-f4-main, bldg-b-f4-server |
| 5–50 | bldg-b-f{n} | Auto-assigned (20-company roster) | bldg-b-f{n}-main |

### Tower 3 (bldg-c) — 46 Floors — 12 Marina Blvd

| Floor | Floor Key | Company | Zones |
|---|---|---|---|
| 1 | bldg-c-f1 | Quantum Labs | bldg-c-f1-main |
| 2 | bldg-c-f2 | BioData Research | bldg-c-f2-main |
| 3 | bldg-c-f3 | Material Science Inc | bldg-c-f3-main |
| 4–46 | bldg-c-f{n} | Auto-assigned (20-company roster) | bldg-c-f{n}-main |

---

### Named Tenant Company Roster

| # | Company | Domain |
|---|---|---|
| 1 | Bay Engineering Ltd | Technology |
| 2 | Sales & Ops Co. | Operations |
| 3 | Design Studio Inc | Creative |
| 4 | Logistics Corp | Supply Chain |
| 5 | FinTech Partners | Finance |
| 6 | MedData Systems | Healthcare IT |
| 7 | CloudScale AI | Artificial Intelligence |
| 8 | Quantum Labs | Research |
| 9 | BioData Research | Life Sciences |
| 10 | Material Science Inc | Research & Development |
| 11 | Apex Consulting | Management Consulting |
| 12 | Vertex Solutions | Technology Services |
| 13 | Alpha Capital | Asset Management |
| 14 | Nirvana Technologies | Deep Tech |
| 15 | Helix Informatics | Data Analytics |
| 16 | Sentinel Security | Cybersecurity |
| 17 | Meridian Legal | Legal Services |
| 18 | Oasis Creative | Brand & Marketing |
| 19 | Stratum Analytics | Business Intelligence |
| 20 | Nexus Media | Media & Communications |

---

> **Document End**  
> For technical questions, contact the CDL BayOS Development Team.  
> For business enquiries regarding BayOS deployment at MBFC, contact CDL Property Management.


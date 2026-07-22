# BayOS Dashboard — Building Operating System UI/UX Design System Specification
### Marina Bay Financial Centre (MBFC) — RQAM Property Operations & Digital Twin Dashboard

> **Document Type**: UI/UX Design System Specification & Component Architecture Guidelines  
> **Application Target**: `bayos-dashboard` (Building Operations & Digital Twin Dashboard)  
> **Property Target**: Marina Bay Financial Centre (MBFC Singapore), Managed by Raffles Quay Asset Management (RQAM) / CDL  
> **Design Philosophy**: Enterprise Telemetry, 3D Isometric Commercial Twin, Light-Mode OKLCH Aesthetic  
> **Target Screen Sizes**: 1280px – 1920px+ High-Resolution Desktop Viewports  
> **Date**: July 2026 — Version 2.1  

---

## Executive Summary

The **BayOS Dashboard** (`bayos-dashboard`) is an enterprise-grade **Building Operating System (BOS)** and **Digital Twin Command Center** designed for property managers, sustainability directors, and executive operators at **Marina Bay Financial Centre (MBFC Singapore)** under Raffles Quay Asset Management (RQAM).

Unlike individual occupant companion apps, `bayos-dashboard` consolidates high-frequency IoT telemetry from **3 prime commercial towers (Towers 1, 2 & 3)**, **10 tenant companies**, and **14 floor zones**. It fuses real-time occupancy counts, HVAC thermal load, lighting power draw, and air quality telemetry into an interactive, high-density WebGL digital twin and comprehensive workforce analytics suite.

---

## Table of Contents

1. [Design Philosophy & Operating System Strategy](#1-design-philosophy--operating-system-strategy)
2. [Color System & Design Tokens (Light Mode OKLCH)](#2-color-system--design-tokens-light-mode-oklch)
3. [Typography & Hierarchy](#3-typography--hierarchy)
4. [Dashboard Layout Architecture](#4-dashboard-layout-architecture)
5. [Special Deep-Dive: 3D Commercial Digital Twin (`CampusViz.tsx`)](#5-special-deep-dive-3d-commercial-digital-twin-campusviztsx)
   - [5.1 Three.js WebGL Scene Architecture](#51-threejs-webgl-scene-architecture)
   - [5.2 3-Tower Geometry & Plate Specs](#52-3-tower-geometry--plate-specs)
   - [5.3 Crystalline Floor Slab Extrusions & Interactive States](#53-crystalline-floor-slab-extrusions--interactive-states)
   - [5.4 Anchor Projection Math for HTML Tower Labels](#54-anchor-projection-math-for-html-tower-labels)
   - [5.5 Daylight Lighting, Marina Bay Water & Podium Geometry](#55-daylight-lighting-marina-bay-water--podium-geometry)
6. [Special Deep-Dive: Workforce & Seating Analytics (`workforce.tsx`)](#6-special-deep-dive-workforce--seating-analytics-workforcetsx)
   - [6.1 Department Color Taxonomy Matrix](#61-department-color-taxonomy-matrix)
   - [6.2 Occupancy & Capacity Metrics](#62-occupancy--capacity-metrics)
   - [6.3 Per-Company Energy & Leaderboard Analytics](#63-per-company-energy--leaderboard-analytics)
   - [6.4 Search, Filtering & Data Tables](#64-search-filtering--data-tables)
   - [6.5 Recharts Analytics Visualization Suite](#65-recharts-analytics-visualization-suite)
7. [Panel Component Library](#7-panel-component-library)
8. [Real-time Telemetry & Data Binding](#8-real-time-telemetry--data-binding)

---

## 1. Design Philosophy & Operating System Strategy

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│ Top Navigation Bar (Logo, MBFC Complex Live Pill, Date/Sim Selector, Route Tabs)      │
├────────────────────────────────────────────────────────────────────────────────────────┤
│ Hero Title Banner: "Building OS that reacts to every company, on every floor"          │
├───────────────────────┬────────────────────────────────────────┬───────────────────────┤
│ Left Column (3 cols)  │ Center Column (6 cols)                 │ Right Column (3 cols) │
│ - Building KPI Card   │                                        │ - Company Telemetry   │
│ - Building Selector   │  3D Isometric Towers Digital Twin      │ - Utility Panel       │
│ - Floor Navigator     │  (`CampusViz.tsx` WebGL Canvas)         │ - Autonomous Actions  │
│                       │                                        │                       │
├───────────────────────┴────────────────────────────────────────┴───────────────────────┤
│ Full-Width Device Telemetry Grid & Recharts Load Trends (`DeviceGrid.tsx`)             │
└────────────────────────────────────────────────────────────────────────────────────────┘
```

### Key Design Pillars

1. **Information Density with Zero Clutter**: Present thousands of live data points (temperature, humidity, CO₂, power draw, occupant counts) using crisp typography, color-coded badges, and micro-cards.
2. **Glassmorphic Daylight Aesthetic**: Translucent frosted card containers (`backdrop-filter: blur(12px)`), crisp light slate background (`oklch(0.98 0.005 220)`), subtle border outlines, and neon OKLCH status accents.
3. **Instant Spatial Context**: Property operators immediately locate issues in 3D space via the interactive 3-tower MBFC model (`CampusViz.tsx`) before zooming into specific floors or device nodes.

---

## 2. Color System & Design Tokens (Light Mode OKLCH)

The color palette is built on the **OKLCH color space**, providing high daylight legibility, clean slate contrast, and vibrant status indicators.

```css
/* Core Light Backgrounds */
--bg-app:          oklch(0.98 0.005 220);   /* Crisp light slate background #f8fafc */
--surface-card:    oklch(1.0 0 0 / 0.85);   /* Translucent frosted white card surface */
--surface-subtle:  oklch(0.96 0.01 220 / 0.8);  /* Inner container fill #f1f5f9 */
--border-glass:    oklch(0.90 0.015 220 / 0.8); /* Crisp subtle border outline */

/* Brand & Status Accents */
--accent-teal:     oklch(0.55 0.16 190);   /* Primary active indicator #0d9488 */
--accent-teal-glow: oklch(0.55 0.16 190 / 0.15);
--accent-orange:   oklch(0.62 0.18 45);    /* Energy & load indicators #ea580c */
--accent-warning:  oklch(0.65 0.18 60);    /* Thermal warning / attention state */
--accent-purple:   oklch(0.55 0.18 305);   /* Eco badges & special features #9333ea */

/* Text Colors */
--text-primary:    oklch(0.20 0.02 220);   /* Crisp dark slate #0f172a */
--text-muted:      oklch(0.52 0.02 220);   /* Secondary slate muted #64748b */
--text-dim:        oklch(0.65 0.015 220);  /* Caption & micro-copy */
```

---

## 3. Typography & Hierarchy

`bayos-dashboard` employs three Google Fonts loaded via Vite:

- **Display & Headings**: `Space Grotesk` (Bold, geometric, tech aesthetic)
- **Body & Controls**: `Inter` (Optimized for screen legibility)
- **Data & Telemetry**: `JetBrains Mono` (Monospaced alignment for numbers, power loads, °C, CO₂ ppm)

### Type Scale Matrix

| Class / Level | Font Family | Size | Weight | Line Height | Dashboard Use Case |
|---|---|---|---|---|---|
| **Header 1 (`.text-h1`)** | Space Grotesk | 26px | 700 Bold | 32px | Page titles, primary KPI numbers |
| **Header 2 (`.text-h2`)** | Space Grotesk | 20px | 600 SemiBold | 26px | Panel headers, building titles |
| **Body Lead (`.text-body-lead`)** | Inter | 16px | 500 Medium | 22px | Section lead text, hero description |
| **Body Small (`.text-body-sm`)** | Inter | 14px | 400 Regular | 20px | Descriptions, table cell body |
| **Caption (`.text-caption`)** | Inter | 12px | 500 Medium | 16px | Field labels, timestamps, muted tags |
| **Mono Data (`.text-mono-data`)** | JetBrains Mono | 15px | 500 Medium | 20px | Live wattage, °C readouts, occupant numbers |

---

## 4. Dashboard Layout Architecture

```css
/* Flexible Max-Width Container */
main {
  max-width: 1600px;
  margin: 0 auto;
  padding: 0 1.5rem 2.5rem 1.5rem;
}

/* Glass Panel Styling */
.panel {
  background: linear-gradient(180deg, oklch(1.0 0 0 / 0.90), oklch(0.97 0.008 220 / 0.90));
  border: 1px solid oklch(0.90 0.015 220 / 0.8);
  border-radius: 0.75rem;
  box-shadow: 0 10px 30px -10px oklch(0.20 0.02 220 / 0.08);
  backdrop-filter: blur(12px);
}
```

---

## 5. Special Deep-Dive: 3D Commercial Digital Twin (`CampusViz.tsx`)

The central highlight of `bayos-dashboard` is [`CampusViz.tsx`](file:///d:/KERJA%20BRODI/CDL%20BAYBAY/DEV/bayos-dashboard/src/components/campus/CampusViz.tsx), a high-performance **Three.js WebGL scene** that renders an isometric digital twin of the Marina Bay Financial Centre (MBFC Towers 1, 2, and 3).

```
                  ┌────────────────────────┐
                  │   Tower 2 (50 Floors)  │
                  │   Hexagonal Core       │
                  │   Sky Glass Slabs      │
   ┌──────────────┼────────────────────────┼──────────────┐
   │ Tower 1      │                        │ Tower 3      │
   │ 33 Storeys   │                        │ 46 Storeys   │
   │ Octagonal    │                        │ Rectangular  │
   └──────────────┴────────────────────────┴──────────────┘
─────────────────────────────────────────────────────────────
        Marina Bay Water Mesh (Turquoise Cyan Plane)
```

### 5.1 Three.js WebGL Scene Architecture
- **Perspective Camera**: 42° Field-of-View positioned at `(46, 34, 62)` looking at center `(0, 22, 0)`.
- **Fog Atmosphere**: Daylight fog (`THREE.Fog(0xf8fafc, 90, 220)`) seamlessly blending the WebGL canvas into the light slate app background.
- **Lighting Setup**:
  - `AmbientLight(0xffffff, 1.25)` for even daylight illumination.
  - `HemisphereLight(0xf8fafc, 0xe2e8f0, 0.9)` simulating sky dome scattering.
  - Key `DirectionalLight(0xffffff, 1.5)` placed at `(30, 60, 24)` casting crisp directional shadows.
  - Rim `DirectionalLight(0x0d9488, 0.6)` at `(-40, 20, -30)` adding a subtle teal edge glow.

### 5.2 3-Tower Geometry & Plate Specs

| Tower ID | Tower Name | Storeys | Floor Plate Shape | Base Width & Depth | Crown Direction |
|---|---|---|---|---|---|
| `bldg-a` | **Tower 1** | 33 storeys | Octagonal (`oct`) | 5.2m x 5.2m | `[1, 0]` |
| `bldg-b` | **Tower 2** | 50 storeys | Hexagonal (`hex`) | 6.4m x 5.0m | `[-1, 0]` |
| `bldg-c` | **Tower 3** | 46 storeys | Rectangular (`rectang`) | 5.8m x 5.0m | `[0, 1]` |

### 5.3 Crystalline Floor Slab Extrusions & Interactive States
Each floor slab is extruded using `THREE.ExtrudeGeometry` with height `FLOOR_H = 1.05` and rendered using transparent glass materials:

```typescript
const mat = new THREE.MeshStandardMaterial({
  color: 0x38bdf8,         // Crystalline sky glass
  transparent: true,
  opacity: 0.28,
  roughness: 0.1,
  metalness: 0.2,
  emissive: 0x38bdf8,
  emissiveIntensity: 0.2,
});
```

#### Visual State Engine:
1. **Default State**: Translucent cyan glass (`opacity: 0.28`) with blue edge wireframes (`opacity: 0.65`).
2. **Hovered State**: Teal highlight (`#0d9488`) with `emissiveIntensity = 0.55`.
3. **Active/Selected State**: Vivid orange glow (`#ea580c`) with pulsing `emissiveIntensity = 0.9 - 1.4` and PointLight aura attached to the selected floor's 3D coordinates.

### 5.4 Anchor Projection Math for HTML Tower Labels
To avoid misaligned floating labels, HTML tower tags use screen-space projection from 3D roof coordinates:

```typescript
// Position outer wrapper div at (0, 0)
// className: "absolute top-0 left-0 pointer-events-none z-10"

towerTops.forEach((tt, i) => {
  const div = labelRefs.current[i];
  if (!div) return;
  
  // 1. Fetch 3D world position of the top roof slab
  const v = tt.mesh.getWorldPosition(new THREE.Vector3());
  v.y += 2.0; // Offset 2 units above top roof
  
  // 2. Project 3D coordinate to Normalized Device Coordinates (-1 to +1)
  v.project(camera);
  
  if (v.z > 1) {
    div.style.opacity = "0"; // Behind camera
    return;
  }
  
  // 3. Convert NDC to Pixel Screen Coordinates and apply translate(-50%, -100%)
  const screenX = (v.x * 0.5 + 0.5) * canvasWidth;
  const screenY = (-v.y * 0.5 + 0.5) * canvasHeight;
  
  div.style.opacity = "0.95";
  div.style.transform = `translate(-50%, -100%) translate(${screenX}px, ${screenY}px)`;
});
```

Using `translate(-50%, -100%)` anchors the **bottom-center** of the label card directly onto the top roof point of each tower regardless of window resizing or orbit rotation.

### 5.5 Daylight Lighting, Marina Bay Water & Podium Geometry
- **Podium Base**: 66m x 3.2m x 40m light slate block (`0xe2e8f0`) representing the MBFC retail subterranean linkway and podium.
- **Marina Bay Water Mesh**: 240m x 120m turquoise cyan plane (`0x0284c7`) with subtle emissive shimmer (`0x0ea5e9`).
- **Ground Grid**: 220m x 55m slate grid helper (`0x94a3b8`) providing spatial depth.

---

## 6. Special Deep-Dive: Workforce & Seating Analytics (`workforce.tsx`)

The [`workforce.tsx`](file:///d:/KERJA%20BRODI/CDL%20BAYBAY/DEV/bayos-dashboard/src/routes/workforce.tsx) page provides enterprise tenant management, seat allocation, headcount density, and company energy leaderboard analytics across all MBFC towers.

### 6.1 Department Color Taxonomy Matrix

`workforce.tsx` defines a distinct OKLCH color token for each tenant department:

| Department Key | Department Label | Company Name | OKLCH Color Token | Hex Color Equivalent |
|---|---|---|---|---|
| `engineering` | Engineering | Bay Engineering | `oklch(0.55 0.16 220)` | `#0284c7` (Deep Cyan) |
| `sales` | Sales | Apex Global | `oklch(0.55 0.16 190)` | `#0d9488` (Teal Accent) |
| `ops` | Operations | Vertex Logistics | `oklch(0.50 0.16 270)` | `#7c3aed` (Purple) |
| `design` | Design | Studio Nexus | `oklch(0.55 0.18 190)` | `#06b6d4` (Light Cyan) |
| `logistics` | Logistics | FreightFlow | `oklch(0.62 0.18 60)` | `#d97706` (Amber) |
| `fintech` | FinTech | Quantum Pay | `oklch(0.62 0.18 45)` | `#ea580c` (Orange) |
| `medical` | MedData | HealthPulse | `oklch(0.58 0.15 45)` | `#dc2626` (Red) |
| `ai` | CloudScale | Synapse AI | `oklch(0.55 0.13 40)` | `#b91c1c` (Dark Red) |
| `research` | Research | DeepLab | `oklch(0.55 0.19 325)` | `#c026d3` (Magenta) |

### 6.2 Occupancy & Capacity Metrics
- **On-Site Count vs. Capacity Gauge**: Displays current present occupants against desk capacity (e.g. `142 / 180 On-Site`).
- **Presence Ratio**: Visualized via progress bar and monospaced percentage readout.
- **Building Filter Tabs**: Filter analytics globally or per tower (`Tower 1`, `Tower 2`, `Tower 3`).

### 6.3 Per-Company Energy & Leaderboard Analytics
- **Company Energy Consumption**: Calculates real-time kWh draw per tenant based on active staff desks and HVAC allocations.
- **Efficiency Leaderboard**: Ranks companies by energy intensity per present occupant (`kWh / occupant`).

### 6.4 Search, Filtering & Data Tables
- **Global Search Bar**: Instant filtering across staff names, desk IDs, departments, and companies.
- **Staff Directory Grid**: Micro-cards detailing staff profile, present status, desk location, and last seen timestamp.

### 6.5 Recharts Analytics Visualization Suite
- **Department Distribution PieChart**: Donut chart showing headcount split across departments using `DEPT_METADATA` colors.
- **Energy Draw BarChart**: Horizontal bar chart comparing kWh consumption across companies.
- **Load Trend LineChart**: Real-time 24-hour occupancy vs. power load timeline.

---

## 7. Panel Component Library

All dashboard panels use standard modular components:

1. [BuildingKpiCard.tsx](file:///d:/KERJA%20BRODI/CDL%20BAYBAY/DEV/bayos-dashboard/src/components/panels/BuildingKpiCard.tsx): Displays total MBFC building occupants, daily kWh energy consumed, and baseline comparison stats.
2. [BuildingSelector.tsx](file:///d:/KERJA%20BRODI/CDL%20BAYBAY/DEV/bayos-dashboard/src/components/panels/BuildingSelector.tsx): Tower selection pills for switching active building focus between Tower 1, Tower 2, and Tower 3.
3. [FloorNavigator.tsx](file:///d:/KERJA%20BRODI/CDL%20BAYBAY/DEV/bayos-dashboard/src/components/panels/FloorNavigator.tsx): Per-floor list displaying floor status (`Optimal`, `Warning`), temperature, occupant count, and tenant company label.
4. [CompanyPanel.tsx](file:///d:/KERJA%20BRODI/CDL%20BAYBAY/DEV/bayos-dashboard/src/components/panels/CompanyPanel.tsx): Active floor tenant profile, zone telemetry summary, and HVAC setback indicators.
5. [UtilityPanel.tsx](file:///d:/KERJA%20BRODI/CDL%20BAYBAY/DEV/bayos-dashboard/src/components/panels/UtilityPanel.tsx): Power draw breakdown (HVAC, Lighting, Workstations) with real-time kW meters.
6. [DeviceGrid.tsx](file:///d:/KERJA%20BRODI/CDL%20BAYBAY/DEV/bayos-dashboard/src/components/panels/DeviceGrid.tsx): IoT hardware device node grid displaying status, battery, and live readings.

---

## 8. Real-time Telemetry & Data Binding

`bayos-dashboard` connects to Firebase Realtime Database via [`useFirebaseData.ts`](file:///d:/KERJA%20BRODI/CDL%20BAYBAY/DEV/bayos-dashboard/src/hooks/useFirebaseData.ts):

- **Live Sensor Sync**: Synchronizes temperature (°C), humidity (% RH), CO₂ (ppm), and ambient lux every 2 seconds.
- **Simulation Fallback**: If offline or using historical date selector, seamless transition to deterministic simulation logs without UI disruption.

---

> **Document End**  
> Refer to [`package.json`](file:///d:/KERJA%20BRODI/CDL%20BAYBAY/DEV/bayos-dashboard/package.json) for dependencies and [`styles.css`](file:///d:/KERJA%20BRODI/CDL%20BAYBAY/DEV/bayos-dashboard/src/styles.css) for full CSS tokens.

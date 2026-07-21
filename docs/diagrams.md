# BayOS Dashboard — Visual Architecture & System Diagrams
### Marina Bay Financial Centre (MBFC) Smart Campus Integration

> **Document Type**: Architecture & System Visual Diagrams Reference  
> **Target Audience**: MBFC Property Stakeholders, Technical Leads, & Engineering Teams  
> **Project**: BayOS Dashboard (`bayos-dashboard`)  
> **Date**: July 2026  

---

## Executive Overview

This document compiles the complete set of visual system diagrams for the **BayOS Smart Building Operating System** deployed at the **Marina Bay Financial Centre (MBFC)** campus. These diagrams illustrate the platform's multi-tiered architecture, real-time data streaming pipeline, database hierarchy, 3D WebGL digital twin interactions, mobile integration flows, and project implementation roadmap.

---

## Table of Contents

1. [High-Level System Architecture Diagram](#1-high-level-system-architecture-diagram)
2. [Dashboard Component Map Diagram](#2-dashboard-component-map-diagram)
3. [Firebase Realtime Database Schema Diagram](#3-firebase-realtime-database-schema-diagram)
4. [3D Digital Twin Interaction & State Sync Flowchart](#4-3d-digital-twin-interaction--state-sync-flowchart)
5. [Real-Time Telemetry Pipeline Sequence Diagram](#5-real-time-telemetry-pipeline-sequence-diagram)
6. [Mobile App Check-In & Comfort Control Sequence Diagram](#6-mobile-app-check-in--comfort-control-sequence-diagram)
7. [Implementation Phases Roadmap Diagram](#7-implementation-phases-roadmap-diagram)

---

## 1. High-Level System Architecture Diagram

This diagram presents the end-to-end data pipeline from physical/simulated IoT sensor sources up to the presentation layer.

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

### Technical Highlights
- **Data Ingestion**: IoT sensors and the mobile companion app write telemetry directly to Firebase Realtime Database.
- **WebSocket Streaming**: React frontend connects via persistent WebSocket listeners (`onValue`), ensuring sub-200ms latency without HTTP polling.
- **Decoupled 3D & UI**: Zustand manages global selection (`activeBuilding`, `activeFloor`), isolating heavy WebGL 3D rendering loops from UI re-renders.

---

## 2. Dashboard Component Map Diagram

This diagram shows how code files in `src/` are organized and connected across routes, components, and shared modules.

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

## 3. Firebase Realtime Database Schema Diagram

This diagram outlines the JSON document hierarchy across all top-level Firebase database nodes powering the MBFC campus.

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

---

## 4. 3D Digital Twin Interaction & State Sync Flowchart

This flowchart demonstrates the exact event cascade that occurs when a user interacts with the Three.js 3D campus model.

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

---

## 5. Real-Time Telemetry Pipeline Sequence Diagram

This sequence diagram depicts the chronological timeline of sensor data updates propagating to the web interface.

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

---

## 6. Mobile App Check-In & Comfort Control Sequence Diagram

This diagram shows how mobile app check-ins and temperature overrides interact atomically with Firebase and instantly reflect on the dashboard.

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

---

## 7. Implementation Phases Roadmap Diagram

This roadmap diagram details the 7 execution phases of the BayOS deployment at MBFC.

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

---

> **Document End**  
> For complete technical context, refer to [`proposal_impl.md`](file:///d:/KERJA%20BRODI/CDL%20BAYBAY/DEV/bayos-dashboard/docs/proposal_impl.md).


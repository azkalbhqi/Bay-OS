# BayOS Data Processing Architecture

This document describes how data flows from Firebase Realtime Database (RTDB), gets processed in the client-side state hooks, and is rendered as visual output charts, controls, and 3D digital twins in the BayOS dashboard.

---

## 1. System Architecture & Data Flow Diagram

The following Mermaid diagram maps out the data ingestion, user context state inputs, processing calculations, and output visual targets.

```mermaid
flowchart TD
    %% Styling
    classDef database fill:#1E293B,stroke:#334155,stroke-width:2px,color:#F1F5F9;
    classDef context fill:#0D9488,stroke:#0F766E,stroke-width:2px,color:#F0FDFA;
    classDef compute fill:#7C2D12,stroke:#9A3412,stroke-width:2px,color:#FFF7ED;
    classDef ui fill:#581C87,stroke:#6B21A8,stroke-width:2px,color:#FAF5FF;

    subgraph DB ["1. Data Sources (Firebase RTDB)"]
        A[/"zones"/]:::database
        B[/"devices"/]:::database
        C[/"consumption_daily"/]:::database
        D[/"staff"/]:::database
        E[/"logs/sensors/{buildingId}/{floor}/{zone}"/]:::database
    end

    subgraph State ["2. Navigation & Date Context"]
        S1["activeBuilding"]:::context
        S2["activeFloor"]:::context
        S3["effectiveDs (Selected Date)"]:::context
    end

    subgraph Process ["3. Computations & Aggregations (React useMemo)"]
        P1["Floor Status Aggregator<br/>- Computes average TempC & Occupancy per floor<br/>- Determines status (Optimal / Warning / Critical)"]:::compute
        
        P2["Campus KPIs<br/>- totalOccupancy = Sum of all zones<br/>- totalKwhToday = Sum of selected date kwhTotal<br/>- baselineComparison = Current vs historical average"]:::compute
        
        P3["Utility Breakdown<br/>- Rolls up kwhByType (HVAC, Monitors, Light, Printers)<br/>  for the active floor & selected date"]:::compute
        
        P4["Load & Occupancy Model<br/>- Maps historical logs to half-hour slots<br/>- Models active load: HVAC (1.8kW occupied / 120W standby),<br/>  Lights (196W/8W), Monitors (32W/2W), Printers (150W/8W)"]:::compute
        
        P5["Event Logger<br/>- Identifies check-in / check-out times<br/>  for active floor and selected date"]:::compute

        P6["Workforce Analytics<br/>- Aggregates headcount, presence, and energy<br/>  attributed per department (Fintech, AI, Design, etc.)<br/>- Computes cumulative Eco-Savings (MWh)"]:::compute
    end

    subgraph UI ["4. Visual Outputs & Controls"]
        O1["3D Digital Twin (Three.js)<br/>- Glowing floor colors mapped to temp/occupancy"]:::ui
        O2["Campus KPI Cards<br/>- Real-time headcounts, kwh, and baseline %"]:::ui
        O3["Floor Navigator Panel<br/>- Floor metrics status badges"]:::ui
        O4["Utility Panel Chart (Recharts)<br/>- Power distribution chart"]:::ui
        O5["Load Trend Plot (Recharts)<br/>- Occupancy vs Load curve"]:::ui
        O6["Activity Log Panel<br/>- Recent staff check-ins"]:::ui
        O7["Device Grid (IoT Control)<br/>- Interactive toggle states & setpoints"]:::ui
        O8["Workforce Overview Panel<br/>- Department energy & presence charts"]:::ui
    end

    %% Database to Processors
    A --> P1
    D --> P1
    
    A --> P2
    C --> P2
    
    C --> P3
    
    E --> P4
    A --> P4
    
    D --> P5
    
    D --> P6
    C --> P6

    %% Context to Processors
    S1 --> P3
    S2 --> P3
    S3 --> P3

    S3 --> P2
    
    S3 --> P4
    S2 --> P4
    
    S1 --> P5
    S2 --> P5
    S3 --> P5

    S1 --> P6
    S3 --> P6

    S1 --> P1
    S2 --> P1

    %% Processors to UI Outputs
    P1 --> O1
    P1 --> O3
    P2 --> O2
    P3 --> O4
    P4 --> O5
    P5 --> O6
    P6 --> O8
    
    %% IoT Control Loop
    B --> O7
    O7 --"Toggles & adjustments write back"--> B
```

---

## 2. Input Data Breakdown (What Data is Processed)

| Data Node | Source | Fields / Structure | Purpose |
| :--- | :--- | :--- | :--- |
| **`zones`** | Firebase RTDB | `{ zoneId: { liveSensors: { tempC, occupancy }, meta: { capacity, name } } }` | Live sensor feeds mapping occupant numbers and room temperatures. |
| **`devices`** | Firebase RTDB | `{ deviceId: { status, value, type, name, buildingId, floorKey, zoneId } }` | Actuator variables for HVAC states (cool, heat, auto, off), target temps, and lighting levels. |
| **`consumption_daily`** | Firebase RTDB | `{ dateStr: { byBuilding: { buildingId: { kwhTotal, byFloor: { floorKey: { byZone: { zoneId: { kwhByType: { hvac, monitor, light, printer } } } } } } }, byStaff: { staffId: { kwhAttributed } } } }` | Historical and simulated power usage rolls aggregated at daily boundaries. |
| **`staff`** | Firebase RTDB | `{ staffId: { profile: { name, dept, deskId, buildingId, floorKey }, status: { present, lastSeen } } }` | Active directory information + live-updating building presence tracking. |
| **`sensorLogs`** | Firebase RTDB | `{ zoneId: { dateStr: { hhmm: { occupancy, temp } } } }` | Historical timeseries entries containing half-hourly occupancy/temp logs. |

---

## 3. Data Processing & Rollups (How Data is Processed)

All aggregations run inside React state hooks using memoized computations to minimize renders:

1. **Floor Status Aggregator**:
   - Loops through every zone assigned to the selected building/floor.
   - Calculates the average floor temperature: `avg = sum(tempC) / count`.
   - Compares the average to safety limits: returns `"Warning"` if outside the `[19.5°C, 24.5°C]` bracket, else `"Optimal"`.

2. **Campus KPI Rollup**:
   - Calculates `totalOccupancy` by summing occupant counts across all active zones.
   - Extracts daily total consumption for the currently selected date.
   - Computes baseline comparison `%`: calculates average total daily draw across all recorded days in `consumption_daily` and calculates standard percentage difference.

3. **Active Floor Utility Distribution**:
   - Pulls the zone-by-zone energy usage for the selected date, building, and floor.
   - Sums the consumption by category (`hvac`, `monitor`, `light`, `printer`) into a clean format readable by Recharts.

4. **IoT Power & Occupancy Modeling**:
   - Maps half-hour timestamps for the current floor from `sensorLogs`.
   - Models the expected power draw ($W$) based on occupancy status:
     - **HVAC**: $1.8\text{ kW}$ if occupied, $120\text{ W}$ standby if vacant.
     - **Lighting**: $196\text{ W}$ if occupied, $8\text{ W}$ standby if vacant.
     - **Printers**: $150\text{ W}$ if occupied, $8\text{ W}$ standby.
     - **Smart Monitors**: $32\text{ W}$ per present occupant + $2\text{ W}$ standby for empty desks (derived from zone capacity).
   - Combines and maps the resulting data to generate a detailed curve matching occupancy counts against power draw ($kW$).

5. **Workforce & Departmental Metrics**:
   - Separates employees by department (`logistics`, `design`, `fintech`, `medical`, `ai`, `research`).
   - Counts presence ratios per department for the active filters.
   - Computes dynamic cumulative **Eco-Savings** (MWh) by comparing actual energy draws against standard baselines (e.g. $150\text{ kWh}$ baseline per building per day).

---

## 4. Visual Outputs (What Output is Generated)

- **3D Digital Twin**: Displays color-coded building models (with glowing nodes) corresponding to live occupancy densities and temperatures.
- **KPI Summary Widgets**: Displays the overall occupancy headcounts, daily consumption values, and baseline comparison changes.
- **Interactive Control Grid**: Renders individual cards for active HVAC, light units, and displays switches to toggle power, alter thermostat setpoints, and set lighting dim percentages.
- **Floor Navigator Tabs**: Show list of floor selectors with color-coded status indicator dots matching floor-wide calculations.
- **Power Draw Charts**: Line graphs plotting modeled occupant headcounts side-by-side with utility power curves, alongside bar charts showing breakdown percentages by device category.

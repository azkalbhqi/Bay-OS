# BayOS Mobile Companion App — Product Requirement Document (PRD)
### Marina Bay Financial Centre (MBFC) — Tenant Client Application

> **Document Type**: Product Requirement Document (PRD) & Technical Specification  
> **Product Name**: BayOS Mobile Companion App (`bayos-client-app`)  
> **Target Platforms**: iOS (Swift / SwiftUI) & Android (Kotlin / Jetpack Compose)  
> **Integrated Systems**: BayOS Dashboard (`bayos-dashboard`), Firebase Realtime Database (RTDB)  
> **Target Audience**: Enterprise Tenant Employees, Property Managers, Mobile Engineering Team  
> **Version**: 1.0 — July 2026  

---

## Executive Summary

The **BayOS Mobile Companion App** is the occupant-facing mobile client designed for enterprise employees working within the **Marina Bay Financial Centre (MBFC)** campus (Towers 1, 2, and 3). 

While the central **BayOS Dashboard** provides facility managers with campus-wide 3D digital twin visualization and macro-analytics, the **Mobile Companion App** serves as the primary **data producer and interaction layer**. It empowers employees to check in at workstations, adjust personal thermal and lighting comfort settings, track individual energy footprints, and reserve flexible workspaces. Every action performed in the mobile app triggers low-latency atomic writes to Firebase Realtime Database (RTDB), driving the live telemetry, heatmaps, and autonomous event feeds rendered on the central property dashboard.

---

## Table of Contents

1. [Product Vision & Objectives](#1-product-vision--objectives)
2. [User Personas](#2-user-personas)
3. [System Integration Architecture](#3-system-integration-architecture)
4. [Detailed Feature Specifications](#4-detailed-feature-specifications)
   - [4.1 Authentication & Profile Provisioning](#41-authentication--profile-provisioning)
   - [4.2 Smart Desk Check-In & Presence System](#42-smart-desk-check-in--presence-system)
   - [4.3 Personal Workspace Comfort Controls](#43-personal-workspace-comfort-controls)
   - [4.4 Workstation Energy Attribution & Personal Eco-Dashboard](#44-workstation-energy-attribution--personal-eco-dashboard)
   - [4.5 Interactive Hot-Desking & Room Reservation](#45-interactive-hot-desking--room-reservation)
   - [4.6 Automated Building Action Alerts & Notifications](#46-automated-building-action-alerts--notifications)
5. [Data Production & Firebase Schema Specification](#5-data-production--firebase-schema-specification)
6. [User Workflows & Sequence Diagrams](#6-user-workflows--sequence-diagrams)
7. [Non-Functional & Security Requirements](#7-non-functional--security-requirements)
8. [UI/UX Design Tokens & Aesthetics](#8-uiux-design-tokens--aesthetics)
9. [Release Roadmap & Development Phases](#9-release-roadmap--development-phases)

---

## 1. Product Vision & Objectives

### 1.1 Product Vision
To transform the daily workplace experience at MBFC by bridging the gap between enterprise occupants and building infrastructure—converting every employee into an active participant in smart building energy efficiency and personalized workplace comfort.

### 1.2 Core Objectives

| Objective | Target Metric / Outcome |
|---|---|
| **Zero-Friction Check-In** | < 3 seconds from QR scan / geofence trigger to database check-in |
| **Instant Comfort Control** | Sub-200ms propagation of temperature & lux changes to 3D Digital Twin |
| **Occupant Energy Transparency** | 100% workstation power draw attributed down to staff IDs |
| **Green Mark / ESG Support** | Drive occupant energy conservation via gamified Eco-Scores |
| **Cross-Platform Reliability** | 99.9% uptime on iOS 17+ and Android 13+ |

---

## 2. User Personas

### Persona A: Enterprise Employee ("Alice Chen")
- **Role**: Senior Software Engineer at *Bay Engineering Ltd* (Tower 1, Floor 1)
- **Goal**: Quickly check in at her desk, maintain comfortable 22°C temperature, and track her daily workstation carbon/energy footprint.
- **Pain Points**: Office is often too cold or bright; manual facility ticket requests take hours to adjust thermostat.

### Persona B: Hybrid / Hot-Desking Worker ("Marcus Vance")
- **Role**: Management Consultant at *Apex Consulting* (Tower 2, Floor 5)
- **Goal**: Find an available desk in Tower 2 on hot-desking days, check in via QR code, and book huddle rooms for team syncs.
- **Pain Points**: Arrives at office without knowing desk availability; struggles to find quiet meeting spaces.

### Persona C: Workplace & Sustainability Manager ("Sarah Tan")
- **Role**: Facilities Lead at CDL Property Management
- **Goal**: Rely on real-time mobile check-in data to drive occupancy-based HVAC setback schedules and verify ESG energy reduction targets.

---

## 3. System Integration Architecture

```mermaid
graph TD
    subgraph MobileApp["BayOS Mobile Companion App (iOS / Android)"]
        UI["SwiftUI / Jetpack Compose UI"]
        Scanner["Camera QR & NFC Reader"]
        Location["Geofence / BLE Engine"]
        SDK["Firebase Realtime DB SDK"]
    end

    subgraph FirebaseBackend["Firebase Cloud Infrastructure (asia-southeast1)"]
        Auth["Firebase Auth (Enterprise SSO / SAML)"]
        AppCheck["Firebase App Check"]
        RTDB[("Firebase Realtime Database")]
        
        NodeStaff["/staff/{staffId}"]
        NodeZones["/zones/{zoneId}"]
        NodeLogs["/logs/activity/{staffId}"]
        NodeCons["/consumption_daily/{ds}/byStaff"]
        
        RTDB --- NodeStaff
        RTDB --- NodeZones
        RTDB --- NodeLogs
        RTDB --- NodeCons
    end

    subgraph Dashboard["BayOS Property Dashboard"]
        WebTwin["3D Digital Twin (Three.js)"]
        PanelOcc["Live Zone Heatmap & Event Feed"]
    end

    Scanner --> UI
    Location --> UI
    UI --> SDK
    Auth --> AppCheck --> SDK
    SDK -->|Multi-path Atomic Write| RTDB
    RTDB -->|WebSocket onValue Stream| Dashboard
```

---

## 4. Detailed Feature Specifications

### 4.1 Authentication & Profile Provisioning

#### Description
Employees sign in using corporate credentials (SAML 2.0 / OAuth2 / Azure AD / Okta). Upon login, the app authenticates with Firebase Auth and retrieves/initializes the staff profile document under `/staff/{staffId}`.

#### Functional Requirements
- **FR-1.1**: Support Enterprise Single Sign-On (SSO) and biometric authentication (FaceID, TouchID, Android Biometrics).
- **FR-1.2**: Auto-provision user profile with building, floor, zone, and default desk assignments based on company corporate directory.
- **FR-1.3**: Store session tokens securely in iOS Keychain / Android EncryptedSharedPreferences.

#### UI Components
- Splash / Login Screen with Corporate SSO button.
- Biometric unlock prompt on app launch.
- Profile tab displaying staff ID, tenant company name, assigned tower (`bldg-a`, `bldg-b`, `bldg-c`), floor key (`bldg-a-f1`), and default desk ID (`A-F1-D01`).

---

### 4.2 Smart Desk Check-In & Presence System

#### Description
Provides three flexible ways for employees to check in at their assigned or hot-desk workstation:
1. **QR Code Scan**: Camera scans QR sticker on desk (`A-F1-D01`).
2. **NFC Tap**: Tapping phone against desk NFC tag.
3. **Geofence / BLE Auto Check-In**: Automatic prompt when entering MBFC tower perimeter or specific floor BLE beacon zone.

#### Data Production Trigger
Executing a check-in executes a **multi-path atomic write** to Firebase RTDB:
- Writes `true` to `staff/{staffId}/status/present`.
- Writes timestamp to `staff/{staffId}/status/lastSeen`.
- Appends `check_in` event log to `logs/activity/{staffId}/{date}/{hhmm}`.
- Executes a **transactional increment** (`+1`) on `zones/{zoneId}/liveSensors/occupancy`.

#### Check-Out Trigger
Executing a check-out (manual button press or geofence exit):
- Writes `false` to `staff/{staffId}/status/present`.
- Appends `check_out` event log to `logs/activity/{staffId}/{date}/{hhmm}`.
- Executes a **transactional decrement** (`-1`) on `zones/{zoneId}/liveSensors/occupancy`.

#### Functional Requirements
- **FR-2.1**: Camera scanner must decode BayOS QR format (`bayos://checkin?bldg=bldg-a&floor=bldg-a-f1&zone=bldg-a-f1-main&desk=A-F1-D01`) in < 500ms.
- **FR-2.2**: Show prominent active check-in status card on home screen with desk location, check-in duration timer, and one-tap Check-Out button.
- **FR-2.3**: Automatic check-out reminder notification when geofence detects user leaving MBFC campus boundary.

---

### 4.3 Personal Workspace Comfort Controls

#### Description
Allows employees to directly influence the environmental conditions (temperature and lighting lux) of their active workspace zone.

#### Data Production Trigger
Modifying temperature or lux sliders updates the live sensor node `zones/{zoneId}/liveSensors`:
- Temperature setpoint adjustment $\rightarrow$ writes `tempC` (e.g. `21.8`).
- Lighting level adjustment $\rightarrow$ writes `lux` (e.g. `450`).

#### Functional Requirements
- **FR-3.1**: Temperature Slider control with 0.5°C increments within safe comfort boundary (19.0°C to 26.0°C).
- **FR-3.2**: Lighting Lux Slider control (100 lux to 800 lux) with quick presets (*Focus Mode*, *Standard*, *Energy Saver*).
- **FR-3.3**: Live environmental telemetry cards showing current real-time readings in the user's active zone:
  - Temperature (°C)
  - Humidity (% RH)
  - Air Quality / CO₂ (ppm)
  - Ambient Light (lux)
- **FR-3.4**: Visual feedback indicator showing setpoint status (e.g., *"HVAC adjusting zone temperature to 21.5°C"*).

---

### 4.4 Workstation Energy Attribution & Personal Eco-Dashboard

#### Description
Tracks and attributes daily workstation energy consumption to individual employees, fostering sustainability awareness through gamified feedback and personal carbon metrics.

#### Data Production Trigger
Workstation device draws (laptop charger, monitors, task light) are aggregated and pushed to:
- `consumption_daily/{date}/byStaff/{staffId}/kwhAttributed`.

#### Functional Requirements
- **FR-4.1**: Display real-time personal power draw meter (Watts) for currently assigned desk devices.
- **FR-4.2**: Display cumulative daily energy footprint (kWh) and equivalent carbon footprint (kg CO₂e).
- **FR-4.3**: Provide personal **Eco-Score** (0–100 rating) comparing employee's daily efficiency against tenant department average.
- **FR-4.4**: Award gamified badges (*"Off-Peak Champion"*, *"Daylight Harvester"*, *"Zero Standby Hero"*).

---

### 4.5 Interactive Hot-Desking & Room Reservation

#### Description
Enables flexible hybrid workers to view real-time desk availability maps, reserve hot-desks, and book huddle rooms across MBFC towers.

#### Functional Requirements
- **FR-5.1**: Interactive floor plan view displaying live green (available) / red (occupied) desk nodes for selected tower and floor.
- **FR-5.2**: Filter desks by equipment (dual monitor, standing desk, quiet zone).
- **FR-5.3**: Instant reservation booking (15 min, 1 hour, half-day, full-day slots).
- **FR-5.4**: Automatic cancellation if employee does not scan desk QR code within 15 minutes of reservation start time.

---

### 4.6 Automated Building Action Alerts & Notifications

#### Description
Delivers push notifications and in-app alerts regarding automated building responses, energy savings confirmations, and emergency notices.

#### Functional Requirements
- **FR-6.1**: Notify employee when automated energy-saving routines activate (e.g. *"Daylight harvest dimming active in Engineering Zone — saving 15% power"*).
- **FR-6.2**: Notify user if active zone temperature exceeds 24.5°C with option to trigger instant HVAC boost.
- **FR-6.3**: Push urgent facility management alerts (fire drill, maintenance notices).

---

## 5. Data Production & Firebase Schema Specification

The mobile companion app acts as a **direct writer** to Firebase Realtime Database. The following schema defines the exact structure, data types, and paths required from mobile client SDK calls:

```
Firebase RTDB Root
├── staff/
│   └── {staffId}/
│       ├── profile/
│       │   ├── name: string
│       │   ├── department: string
│       │   ├── buildingId: string          // "bldg-a" | "bldg-b" | "bldg-c"
│       │   ├── floorKey: string            // "bldg-a-f1"
│       │   ├── zoneId: string              // "bldg-a-f1-main"
│       │   └── deskId: string              // "A-F1-D01"
│       └── status/
│           ├── present: boolean            // true on check-in, false on check-out
│           └── lastSeen: string            // "YYYY-MM-DD HH:mm"
├── zones/
│   └── {zoneId}/
│       └── liveSensors/
│           ├── tempC: number               // float °C (written by comfort slider)
│           ├── lux: number                 // integer lux (written by lighting slider)
│           └── occupancy: number           // integer (incremented/decremented by transaction)
├── logs/
│   └── activity/
│       └── {staffId}/
│           └── {YYYY-MM-DD}/
│               └── {HHmm}/
│                   ├── event: string       // "check_in" | "check_out" | "comfort_override"
│                   ├── deskId: string
│                   └── zoneId: string
└── consumption_daily/
    └── {YYYY-MM-DD}/
        └── byStaff/
            └── {staffId}/
                └── kwhAttributed: number  // accumulated float kWh
```

### 5.1 Code Implementation Reference

#### Kotlin (Android SDK Implementation)

```kotlin
package com.cdl.bayos.mobile.data

import com.google.firebase.database.DataSnapshot
import com.google.firebase.database.DatabaseError
import com.google.firebase.database.FirebaseDatabase
import com.google.firebase.database.MutableData
import com.google.firebase.database.Transaction
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

object BayOSDataManager {

    private val database = FirebaseDatabase.getInstance().reference

    /**
     * Executes atomic multi-path check-in write and transactionally increments zone occupancy.
     */
    fun checkInEmployee(
        staffId: String,
        buildingId: String,
        floorKey: String,
        zoneId: String,
        deskId: String,
        onSuccess: () -> Unit,
        onError: (String) -> Unit
    ) {
        val dateFormat = SimpleDateFormat("yyyy-MM-dd", Locale.getDefault())
        val timeFormat = SimpleDateFormat("HHmm", Locale.getDefault())
        val fullFormat = SimpleDateFormat("yyyy-MM-dd HH:mm", Locale.getDefault())
        val now = Date()

        val dateStr = dateFormat.format(now)
        val timeStr = timeFormat.format(now)
        val fullStr = fullFormat.format(now)

        // 1. Prepare multi-path atomic updates
        val updates = hashMapOf<String, Any>(
            "staff/$staffId/status/present" to true,
            "staff/$staffId/status/lastSeen" to fullStr,
            "staff/$staffId/profile/buildingId" to buildingId,
            "staff/$staffId/profile/floorKey" to floorKey,
            "staff/$staffId/profile/zoneId" to zoneId,
            "staff/$staffId/profile/deskId" to deskId,
            "logs/activity/$staffId/$dateStr/$timeStr" to mapOf(
                "event" to "check_in",
                "deskId" to deskId,
                "zoneId" to zoneId
            )
        )

        // 2. Commit atomic write
        database.updateChildren(updates).addOnSuccessListener {
            // 3. Increment zone occupancy count safely via Transaction
            val occupancyRef = database.child("zones/$zoneId/liveSensors/occupancy")
            occupancyRef.runTransaction(object : Transaction.Handler {
                override fun doTransaction(mutableData: MutableData): Transaction.Result {
                    val current = mutableData.getValue(Int::class.java) ?: 0
                    mutableData.value = current + 1
                    return Transaction.success(mutableData)
                }

                override fun onComplete(error: DatabaseError?, committed: Boolean, snapshot: DataSnapshot?) {
                    if (error == null) {
                        onSuccess()
                    } else {
                        onError(error.message)
                    }
                }
            })
        }.addOnFailureListener { err ->
            onError(err.message ?: "Check-in write failed")
        }
    }

    /**
     * Updates zone comfort override settings (Temperature & Lux).
     */
    fun updateComfortSettings(
        zoneId: String,
        targetTempC: Double,
        targetLux: Int,
        onSuccess: () -> Unit,
        onError: (String) -> Unit
    ) {
        val updates = hashMapOf<String, Any>(
            "zones/$zoneId/liveSensors/tempC" to targetTempC,
            "zones/$zoneId/liveSensors/lux" to targetLux
        )

        database.updateChildren(updates)
            .addOnSuccessListener { onSuccess() }
            .addOnFailureListener { err -> onError(err.message ?: "Comfort update failed") }
    }
}
```

#### Swift (iOS SDK Implementation)

```swift
import Foundation
import FirebaseDatabase

final class BayOSDataManager {
    
    static let shared = BayOSDataManager()
    private let ref = Database.database().reference()
    
    private init() {}
    
    /// Executes atomic multi-path check-in write and transactionally increments zone occupancy.
    func checkInEmployee(
        staffId: String,
        buildingId: String,
        floorKey: String,
        zoneId: String,
        deskId: String,
        completion: @escaping (Result<Void, Error>) -> Void
    ) {
        let now = Date()
        let dateFormatter = DateFormatter()
        dateFormatter.dateFormat = "yyyy-MM-dd"
        
        let timeFormatter = DateFormatter()
        timeFormatter.dateFormat = "HHmm"
        
        let fullFormatter = DateFormatter()
        fullFormatter.dateFormat = "yyyy-MM-dd HH:mm"
        
        let dateStr = dateFormatter.string(from: now)
        let timeStr = timeFormatter.string(from: now)
        let fullStr = fullFormatter.string(from: now)
        
        // 1. Multi-path update dictionary
        let updates: [String: Any] = [
            "staff/\(staffId)/status/present": true,
            "staff/\(staffId)/status/lastSeen": fullStr,
            "staff/\(staffId)/profile/buildingId": buildingId,
            "staff/\(staffId)/profile/floorKey": floorKey,
            "staff/\(staffId)/profile/zoneId": zoneId,
            "staff/\(staffId)/profile/deskId": deskId,
            "logs/activity/\(staffId)/\(dateStr)/\(timeStr)": [
                "event": "check_in",
                "deskId": deskId,
                "zoneId": zoneId
            ]
        ]
        
        // 2. Execute atomic write
        ref.updateChildValues(updates) { [weak self] error, _ in
            if let error = error {
                completion(.failure(error))
                return
            }
            
            // 3. Increment zone occupancy counter
            let occRef = self?.ref.child("zones/\(zoneId)/liveSensors/occupancy")
            occRef?.runTransactionBlock({ currentData in
                var current = currentData.value as? Int ?? 0
                current += 1
                currentData.value = current
                return TransactionResult.success(withValue: currentData)
            }, andCompletionBlock: { error, committed, _ in
                if let error = error {
                    completion(.failure(error))
                } else {
                    completion(.success(()))
                }
            })
        }
    }
    
    /// Updates live zone comfort parameters (Temp & Lux).
    func updateComfortSettings(
        zoneId: String,
        targetTemp: Double,
        targetLux: Int,
        completion: @escaping (Result<Void, Error>) -> Void
    ) {
        let updates: [String: Any] = [
            "zones/\(zoneId)/liveSensors/tempC": targetTemp,
            "zones/\(zoneId)/liveSensors/lux": targetLux
        ]
        
        ref.updateChildValues(updates) { error, _ in
            if let error = error {
                completion(.failure(error))
            } else {
                completion(.success(()))
            }
        }
    }
}
```

---

## 6. User Workflows & Sequence Diagrams

### 6.1 Employee Check-In & Real-time Dashboard Synchronization

```mermaid
sequenceDiagram
    autonumber
    actor Employee
    participant Camera as Mobile Camera / NFC
    participant App as BayOS Mobile App
    participant RTDB as Firebase Realtime DB
    participant Dashboard as BayOS Property Dashboard (Three.js)

    Employee->>Camera: Scans Desk QR Sticker (A-F1-D01)
    Camera->>App: Parse URI (bldg-a, bldg-a-f1, bldg-a-f1-main)
    App->>RTDB: Multi-path Atomic Write (staff status & log activity)
    App->>RTDB: Transaction Increment (zones/bldg-a-f1-main/occupancy +1)
    RTDB-->>Dashboard: WebSocket 'onValue' event (< 200ms)
    Dashboard->>Dashboard: Render new Occupancy Dot on Active 3D Floor
    Dashboard->>Dashboard: Update Live Zone Heatmap & KPI Counter
    App-->>Employee: Display "Checked In at Desk A-F1-D01" Card
```

### 6.2 Personal Comfort Control Override

```mermaid
flowchart TD
    Start([Employee opens Comfort Tab]) --> ReadLive["Fetch liveSensors for active zone\n(tempC, humidity, co2ppm, lux)"]
    ReadLive --> DisplayUI["Display Thermal & Lighting Sliders"]
    
    DisplayUI --> UserAction{User Action}
    
    UserAction -->|Adjust Temp to 21.5°C| TempChange["Write tempC = 21.5 to zones/{zoneId}/liveSensors"]
    UserAction -->|Adjust Lux to 500| LuxChange["Write lux = 500 to zones/{zoneId}/liveSensors"]
    
    TempChange --> RTDB[("Firebase RTDB")]
    LuxChange --> RTDB
    
    RTDB -->|WebSocket Stream| Dash["BayOS Property Dashboard"]
    Dash --> UpdateHeatmap["Update Company Zone Heatmap Tile Color"]
    Dash --> TriggerHVAC["Trigger Automated HVAC Controller Response"]
```

---

## 7. Non-Functional & Security Requirements

### 7.1 Performance SLAs
- **Local App Launch**: Cold start < 1.5 seconds; warm start < 400ms.
- **Database Write Propagation**: Updates pushed to Firebase RTDB must be delivered to central dashboard in < 200ms under standard 4G/5G/Wi-Fi connection.
- **Offline Data Sync**: When offline, write operations must queue locally in Room DB (Android) / CoreData (iOS) and automatically flush upon network restoration.

### 7.2 Security & Data Privacy
- **Firebase App Check**: Enforce DeviceCheck (iOS) and Play Integrity API (Android) to ensure only verified mobile app binaries can execute database writes.
- **Location Privacy & PDPA Compliance**: Geofence location monitoring must execute strictly on-device using OS Region Monitoring APIs. No continuous GPS coordinates are sent to external servers—only binary enter/exit events inside the MBFC campus boundary.
- **Encryption**: Key-value credentials, auth tokens, and local offline queues must be encrypted at rest using AES-256 via Android Keystore / iOS Keychain.

---

## 8. UI/UX Design Tokens & Aesthetics

The mobile companion app inherits the same **luxurious, dark-mode, futuristic aesthetic** established by the BayOS web dashboard.

### 8.1 Color Palette (OKLCH System)

```css
/* Core Palette Tokens */
--bg-background:   oklch(0.14 0.02 220);    /* Deep dark blue-slate background */
--bg-surface:      oklch(0.19 0.025 220);   /* Glassmorphic card surface */
--border-subtle:   oklch(0.28 0.03 215);    /* Subtle panel border */

/* Accents */
--accent-teal:     oklch(0.88 0.15 190);    /* Primary live indicator / check-in active */
--accent-orange:   oklch(0.82 0.14 90);     /* Energy & load indicators */
--accent-warning:  oklch(0.82 0.18 60);     /* Temperature warning / attention */
--accent-purple:   oklch(0.75 0.18 320);    /* Research & eco badges */

/* Typography */
--font-sans:       "Inter", -apple-system, sans-serif;
--font-display:    "Space Grotesk", sans-serif;
--font-mono:       "JetBrains Mono", monospace;
```

### 8.2 Design Guidelines
- **Glassmorphism**: Use translucent card backgrounds (`backdrop-filter: blur(16px)`) with subtle 1px borders (`oklch(0.28 0.03 215)`).
- **Haptic Feedback**: Provide subtle tactile feedback (iOS `UIImpactFeedbackGenerator`, Android `HapticFeedbackConstants`) on QR scan success, slider adjustments, and check-in confirmation.
- **Micro-Animations**: Smooth spring animations (`response: 0.3, dampingFraction: 0.7`) on check-in state transitions and thermal gauge updates.

---

## 9. Release Roadmap & Development Phases

```mermaid
flowchart LR
    M1["Sprint 1-2: Core SDK & Auth<br/>(SSO, Firebase Auth, Profile setup)"] --> M2["Sprint 3-4: Check-in Engine<br/>(QR Scanner, NFC, Multi-path writes)"]
    M2 --> M3["Sprint 5-6: Comfort & Telemetry<br/>(Thermal/Lux Sliders, Sensor Readouts)"]
    M3 --> M4["Sprint 7-8: Eco-Dashboard<br/>(kWh Attribution & Eco-Scores)"]
    M4 --> M5["Sprint 9-10: Hot-Desking & Map<br/>(Floor plan desk reservation)"]
    M5 --> M6["Sprint 11-12: QA & Pilot<br/>(MBFC Tower 1 Pilot Launch)"]

    style M1 fill:#10b981,stroke:#059669,color:#fff
    style M2 fill:#10b981,stroke:#059669,color:#fff
    style M3 fill:#6366f1,stroke:#4f46e5,color:#fff
    style M4 fill:#6366f1,stroke:#4f46e5,color:#fff
    style M5 fill:#f59e0b,stroke:#d97706,color:#fff
    style M6 fill:#f59e0b,stroke:#d97706,color:#fff
```

### Phase Details

| Milestone | Scope | Deliverables | Target Date |
|---|---|---|---|
| **Phase 1 (MVP)** | Auth & Check-in | Enterprise SSO, QR code desk scanner, atomic check-in/out writes | Month 1 |
| **Phase 2 (v1.1)** | Comfort & Live Telemetry | Thermal slider, lux controls, real-time zone sensor cards | Month 2 |
| **Phase 3 (v1.2)** | Energy & Eco-Score | Workstation kWh attribution, carbon meter, gamified badges | Month 3 |
| **Phase 4 (v2.0)** | Hot-Desking & Room Booking | Interactive floor plan map, desk reservation, BLE auto check-in | Month 4 |

---

> **Document End**  
> For technical dashboard integration questions, refer to [`proposal_impl.md`](file:///d:/KERJA%20BRODI/CDL%20BAYBAY/DEV/bayos-dashboard/docs/proposal_impl.md) and [`diagrams.md`](file:///d:/KERJA%20BRODI/CDL%20BAYBAY/DEV/bayos-dashboard/docs/diagrams.md).


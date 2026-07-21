# BayOS Mobile App Data Integration Specification

This specification document outlines what data must be produced and pushed to the Firebase Realtime Database by the **BayOS Mobile Companion App** to integrate employee check-ins, personal comfort controls, and workspace telemetry into the main dashboard.

---

## 🗺️ Realtime Database Schema Overview

```mermaid
graph TD
    subgraph "Firebase RTDB Root"
        A[staff] -->|Updates status| B(Live Presence)
        C[logs] -->|Appends ticks| D(activity)
        E[zones] -->|Alters values| F(liveSensors)
        G[consumption_daily] -->|Attributes draw| H(byStaff)
    end
```

---

## 1. Employee Presence & Check-In Events

When an employee arrives at the office, scans a desk QR code, or checks in/out via geofencing on their mobile app, the phone app must execute a multi-path atomic write.

### 📍 Firebase Database Paths
* **Live Status**: `staff/{staffId}/status`
* **Timeline Activity**: `logs/activity/{staffId}/{ds}/{hhmm}`
* **Zone Live Occupancy Count**: `zones/{zoneId}/liveSensors/occupancy`

### 📦 Payload Formats

#### A. Staff Status update
Updates the current profile status of the checked-in employee:
```json
// Path: staff/bldg-a-f1-main_s1/status
{
  "present": true,
  "lastSeen": "2026-07-21 08:30"
}
```

#### B. Activity Event append
Adds an event to the daily timeline history (read by charts and directories):
```json
// Path: logs/activity/bldg-a-f1-main_s1/2026-07-21/0830
{
  "event": "check_in",
  "deskId": "A-F1-D01",
  "zoneId": "bldg-a-f1-main"
}
```

#### C. Zone Occupancy Increment (or Decrement)
Adjusts the live count of occupants inside the workspace zone. When checking in, read the current count, increment it by 1, and write:
```json
// Path: zones/bldg-a-f1-main/liveSensors/occupancy
16
```

---

## 2. Personal Workspace Comfort Controls

The mobile app allows employees to override HVAC thermostat parameters and workstation lighting settings for their current zone.

### 📍 Firebase Database Paths
* **Zone Sensors**: `zones/{zoneId}/liveSensors`

### 📦 Payload Formats
Updates the comfort telemetry for the target zone:
```json
// Path: zones/bldg-a-f1-main/liveSensors
{
  "tempC": 21.8,
  "lux": 450
}
```
> [!NOTE]
> Writing these parameters will instantly update the 3D twin's active floor state and the Live Zone Heatmap cards on the right-hand panel of the dashboard.

---

## 3. Workstation Energy Attribution

As employees consume energy through monitors, chargers, and task lighting at their assigned desks, the app attributes this load to the user.

### 📍 Firebase Database Paths
* **Daily Attribution**: `consumption_daily/{ds}/byStaff/{staffId}`

### 📦 Payload Formats
Accumulates total kilowatt-hours consumed by the staff member during the day:
```json
// Path: consumption_daily/2026-07-21/byStaff/bldg-a-f1-main_s1
{
  "kwhAttributed": 0.485
}
```

---

## 💻 Mobile App Code Examples

Here is how the phone application should push this telemetry using standard Firebase SDKs:

### Kotlin (Android)
```kotlin
val database = FirebaseDatabase.getInstance().reference

fun checkInEmployee(staffId: String, buildingId: String, floorKey: String, zoneId: String, deskId: String) {
    val dateStr = "2026-07-21"
    val timeStr = "0830"
    val dateTimeStr = "2026-07-21 08:30"
    
    val updates = hashMapOf<String, Any>(
        "staff/$staffId/status/present" to true,
        "staff/$staffId/status/lastSeen" to dateTimeStr,
        "logs/activity/$staffId/$dateStr/$timeStr" to mapOf(
            "event" to "check_in",
            "deskId" to deskId,
            "zoneId" to zoneId
        )
    )
    
    // Atomically commit check-in updates
    database.updateChildren(updates).addOnSuccessListener {
        // Increment zone occupancy count
        val occupancyRef = database.child("zones/$zoneId/liveSensors/occupancy")
        occupancyRef.runTransaction(object : Transaction.Handler {
            override fun doTransaction(mutableData: MutableData): Transaction.Result {
                val current = mutableData.getValue(Int::class.java) ?: 0
                mutableData.value = current + 1
                return Transaction.success(mutableData)
            }
            override fun onComplete(error: DatabaseError?, committed: Boolean, snapshot: DataSnapshot?) {}
        })
    }
}
```

### Swift (iOS)
```swift
import FirebaseDatabase

func checkInEmployee(staffId: String, zoneId: String, deskId: String) {
    let ref = Database.database().reference()
    let dateStr = "2026-07-21"
    let timeStr = "0830"
    let dateTimeStr = "2026-07-21 08:30"
    
    let updates = [
        "staff/\(staffId)/status/present": true,
        "staff/\(staffId)/status/lastSeen": dateTimeStr,
        "logs/activity/\(staffId)/\(dateStr)/\(timeStr)": [
            "event": "check_in",
            "deskId": deskId,
            "zoneId": zoneId
        ]
    ] as [String : Any]
    
    ref.updateChildValues(updates) { (error, dbRef) in
        if error == nil {
            // Increment zone occupancy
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

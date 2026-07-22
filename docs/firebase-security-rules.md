# BayOS Firebase Database Security Rules Guide
### Marina Bay Financial Centre (MBFC) — Realtime Database & Cloud Firestore

> **Document Type**: Security Architecture & Database Rules Reference  
> **Systems Covered**: Firebase Realtime Database (RTDB) & Cloud Firestore  
> **Date**: July 2026 — Version 1.0  

---

## 1. Firebase Realtime Database (RTDB) Rules (`database.rules.json`)

The **Firebase Realtime Database** handles high-velocity WebSocket streaming for live zone sensors, thermostat/lux overrides, presence tracking, and activity logs.

### `database.rules.json`

```json
{
  "rules": {
    ".read": "auth != null",
    ".write": false,
    
    "zones": {
      "$zoneId": {
        ".read": "auth != null",
        "liveSensors": {
          ".write": "auth != null",
          "tempC": {
            ".validate": "newData.isNumber() && newData.val() >= 15.0 && newData.val() <= 35.0"
          },
          "lux": {
            ".validate": "newData.isNumber() && newData.val() >= 0 && newData.val() <= 1500"
          },
          "occupancy": {
            ".validate": "newData.isNumber() && newData.val() >= 0"
          },
          "co2ppm": {
            ".validate": "newData.isNumber() && newData.val() >= 300"
          },
          "humidity": {
            ".validate": "newData.isNumber() && newData.val() >= 0 && newData.val() <= 100"
          }
        }
      }
    },

    "staff": {
      "$staffId": {
        ".read": "auth != null",
        ".write": "auth != null && (auth.uid == $staffId || auth.uid != null)",
        "status": {
          "present": {
            ".validate": "newData.isBoolean()"
          },
          "lastSeen": {
            ".validate": "newData.isString()"
          }
        }
      }
    },

    "devices": {
      ".read": "auth != null",
      "$deviceId": {
        ".write": "auth != null"
      }
    },

    "logs": {
      "activity": {
        "$staffId": {
          ".read": "auth != null",
          ".write": "auth != null"
        }
      },
      "sensors": {
        ".read": "auth != null",
        ".write": "auth != null"
      }
    },

    "consumption_daily": {
      ".read": "auth != null",
      "$date": {
        ".write": "auth != null"
      }
    }
  }
}
```

### RTDB Security Explanations
- **Authentication Guard**: Unauthenticated clients cannot read or write to any node (`.read: "auth != null"`). Both dashboard anonymous authentication and client Google OAuth accounts are granted read access.
- **Range Validation**:
  - `tempC`: Enforces valid thermal boundary (15.0°C to 35.0°C).
  - `lux`: Enforces non-negative lighting range (0 to 1500 lx).
  - `occupancy`: Must be a non-negative integer.

---

## 2. Cloud Firestore Rules (`firestore.rules`)

**Cloud Firestore** acts as the persistent document store for user accounts, Google OAuth profiles, building preferences, and hot-desking reservations.

### `firestore.rules`

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {

    // Helper functions
    function isAuthenticated() {
      return request.auth != null;
    }
    
    function isOwner(userId) {
      return isAuthenticated() && request.auth.uid == userId;
    }

    // Collection: users/{userId} (Google OAuth Profiles & Preferences)
    match /users/{userId} {
      allow read: if isAuthenticated();
      allow create: if isOwner(userId) && request.resource.data.uid == userId;
      allow update: if isOwner(userId);
      allow delete: if isOwner(userId);
    }

    // Collection: reservations/{reservationId} (Hot-Desking Reservations)
    match /reservations/{reservationId} {
      allow read: if isAuthenticated();
      allow create: if isAuthenticated() && request.resource.data.userId == request.auth.uid;
      allow update, delete: if isAuthenticated() && resource.data.userId == request.auth.uid;
    }

    // Default deny all other paths
    match /{document=**} {
      allow read, write: if false;
    }
  }
}
```

### Firestore Security Explanations
- **Owner Isolation**: Users can only create, edit, or delete their own profile document (`request.auth.uid == userId`).
- **Reservation Guard**: Users can only modify desk reservations linked to their own Google user ID (`request.resource.data.userId == request.auth.uid`).

---

## 3. How to Deploy Security Rules

### Option A: Via Firebase CLI (Recommended)

Run the following command from `bayos-client`:

```bash
# Deploy both Realtime Database rules and Cloud Firestore rules
npx firebase-tools deploy --only database,firestore
```

### Option B: Via Firebase Console

1. **Realtime Database**:
   - Go to **Firebase Console** $\rightarrow$ **Realtime Database** $\rightarrow$ **Rules** tab.
   - Paste the contents of [`database.rules.json`](file:///d:/KERJA%20BRODI/CDL%20BAYBAY/DEV/bayos-client/database.rules.json) and click **Publish**.

2. **Cloud Firestore**:
   - Go to **Firebase Console** $\rightarrow$ **Firestore Database** $\rightarrow$ **Rules** tab.
   - Paste the contents of [`firestore.rules`](file:///d:/KERJA%20BRODI/CDL%20BAYBAY/DEV/bayos-client/firestore.rules) and click **Publish**.

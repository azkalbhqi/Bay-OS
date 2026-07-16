import React, { createContext, useContext, useState, useEffect, useMemo } from "react";
import { db } from "../lib/firebase";
import { ref, onValue } from "firebase/database";
import { getAuth, onAuthStateChanged, signInAnonymously } from "firebase/auth";

export interface FirebaseDataContextType {
  zones: any;
  devices: any;
  consumption: any;
  staff: any;
  leaderboard: any;
  sensorLogs: any;
  loading: boolean;
  authError: string | null;
  currentDs: string;
  currentHhmm: string;
  latestDateWithLogs: string | null;
  availableDates: string[];
}

const FirebaseDataContext = createContext<FirebaseDataContextType | undefined>(undefined);

const ZONES_LIST = ["zoneA", "zoneB", "zoneC", "zoneD", "zoneE"];

export function FirebaseDataProvider({ children }: { children: React.ReactNode }) {
  const [zones, setZones] = useState<any>(null);
  const [devices, setDevices] = useState<any>(null);
  const [consumption, setConsumption] = useState<any>(null);
  const [staff, setStaff] = useState<any>(null);
  const [leaderboard, setLeaderboard] = useState<any>(null);
  const [sensorLogs, setSensorLogs] = useState<any>({});
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  // Authenticate first, then subscribe to database nodes to avoid PERMISSION_DENIED races
  useEffect(() => {
    const authInstance = getAuth();
    let dbCleanup: (() => void) | null = null;

    // Trigger anonymous sign in on the client side
    if (typeof window !== "undefined") {
      signInAnonymously(authInstance).catch((err) => {
        console.error("Anonymous authentication failed:", err);
        setAuthError(err.code || err.message);
      });
    }

    const unsubAuth = onAuthStateChanged(authInstance, (user) => {
      if (!user) {
        console.log("[Firebase RTDB] Waiting for anonymous authentication...");
        return;
      }

      console.log("[Firebase RTDB] Authenticated. Initializing database subscriptions...");
      setAuthError(null);

      const zonesRef = ref(db, "zones");
      const devicesRef = ref(db, "devices");
      const consumptionRef = ref(db, "consumption_daily");
      const staffRef = ref(db, "staff");
      const leaderboardRef = ref(db, "leaderboard");

      // Root subscribers
      const unsubZones = onValue(zonesRef, (snapshot) => {
        setZones(snapshot.val());
      }, (err) => console.warn("Zones subscription failed:", err.message));

      const unsubDevices = onValue(devicesRef, (snapshot) => {
        setDevices(snapshot.val());
      }, (err) => console.warn("Devices subscription failed:", err.message));

      const unsubConsumption = onValue(consumptionRef, (snapshot) => {
        setConsumption(snapshot.val());
      }, (err) => console.warn("Consumption subscription failed:", err.message));

      const unsubStaff = onValue(staffRef, (snapshot) => {
        setStaff(snapshot.val());
      }, (err) => console.warn("Staff subscription failed:", err.message));

      const unsubLeaderboard = onValue(leaderboardRef, (snapshot) => {
        setLeaderboard(snapshot.val());
      }, (err) => console.warn("Leaderboard subscription failed:", err.message));

      // Dynamic per-zone subscribers for sensor logs
      const unsubSensors = ZONES_LIST.map((zoneId) => {
        const zoneLogRef = ref(db, `logs/sensors/${zoneId}`);
        return onValue(zoneLogRef, (snapshot) => {
          setSensorLogs((prev: any) => ({
            ...prev,
            [zoneId]: snapshot.val(),
          }));
        }, (err) => console.warn(`Sensors subscription failed for ${zoneId}:`, err.message));
      });

      dbCleanup = () => {
        console.log("[Firebase RTDB] Cleaning up database subscriptions...");
        unsubZones();
        unsubDevices();
        unsubConsumption();
        unsubStaff();
        unsubLeaderboard();
        unsubSensors.forEach((unsub) => unsub());
      };
    });

    return () => {
      unsubAuth();
      if (dbCleanup) dbCleanup();
    };
  }, []);

  // Update loading state once main data nodes are received
  useEffect(() => {
    if (zones && staff && devices) {
      setLoading(false);
    }
  }, [zones, staff, devices]);

  // Derived current simulated day & hour
  const { currentDs, currentHhmm } = useMemo(() => {
    if (!staff) return { currentDs: "2026-07-17", currentHhmm: "00:00" };
    const firstStaffId = Object.keys(staff)[0];
    const lastSeen = staff[firstStaffId]?.status?.lastSeen;
    if (lastSeen) {
      const parts = lastSeen.split(" ");
      return { currentDs: parts[0], currentHhmm: parts[1] };
    }
    return { currentDs: "2026-07-17", currentHhmm: "00:00" };
  }, [staff]);

  // Derived latest date from sensor logs
  const latestDateWithLogs = useMemo(() => {
    if (!sensorLogs || Object.keys(sensorLogs).length === 0) return null;
    let allDates: string[] = [];
    Object.values(sensorLogs).forEach((zoneDates: any) => {
      if (zoneDates) {
        allDates = allDates.concat(Object.keys(zoneDates));
      }
    });
    if (allDates.length === 0) return null;
    const sortedDates = Array.from(new Set(allDates)).sort();
    return sortedDates[sortedDates.length - 1] || null;
  }, [sensorLogs]);

  // Derived list of all unique dates available across logs and consumption
  const availableDates = useMemo(() => {
    const datesSet = new Set<string>();
    
    if (consumption) {
      Object.keys(consumption).forEach(d => datesSet.add(d));
    }
    
    if (sensorLogs) {
      Object.values(sensorLogs).forEach((zoneDates: any) => {
        if (zoneDates) {
          Object.keys(zoneDates).forEach(d => datesSet.add(d));
        }
      });
    }

    if (datesSet.size === 0) return [currentDs];
    return Array.from(datesSet).sort().reverse();
  }, [consumption, sensorLogs, currentDs]);

  const val = useMemo(() => ({
    zones,
    devices,
    consumption,
    staff,
    leaderboard,
    sensorLogs,
    loading,
    authError,
    currentDs,
    currentHhmm,
    latestDateWithLogs,
    availableDates
  }), [
    zones,
    devices,
    consumption,
    staff,
    leaderboard,
    sensorLogs,
    loading,
    authError,
    currentDs,
    currentHhmm,
    latestDateWithLogs,
    availableDates
  ]);

  return (
    <FirebaseDataContext.Provider value={val}>
      {children}
    </FirebaseDataContext.Provider>
  );
}

export function useFirebaseData() {
  const context = useContext(FirebaseDataContext);
  if (context === undefined) {
    throw new Error("useFirebaseData must be used within a FirebaseDataProvider");
  }
  return context;
}

import AsyncStorage from "@react-native-async-storage/async-storage";

const SESSIONS_KEY = "local:sessions:v1";
const SETTINGS_KEY = "local:settings:v1";
const EQUIPMENT_KEY = "local:equipment:v1";

export async function getLocalSessions() {
  try {
    const raw = await AsyncStorage.getItem(SESSIONS_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed;
  } catch (error) {
    console.error("getLocalSessions failed", error);
    return [];
  }
}

export async function upsertLocalSession(session) {
  try {
    const sessions = await getLocalSessions();
    const next = [session, ...sessions.filter((s) => s.id !== session.id)];
    next.sort((a, b) => {
      const at = new Date(a.timestamp || a.createdAt || 0).getTime();
      const bt = new Date(b.timestamp || b.createdAt || 0).getTime();
      return bt - at;
    });
    await AsyncStorage.setItem(SESSIONS_KEY, JSON.stringify(next));
    return { ok: true };
  } catch (error) {
    console.error("upsertLocalSession failed", error);
    return { ok: false, error };
  }
}

export async function deleteLocalSession(sessionId) {
  try {
    const sessions = await getLocalSessions();
    const next = sessions.filter((s) => s.id !== sessionId);
    await AsyncStorage.setItem(SESSIONS_KEY, JSON.stringify(next));
    return { ok: true };
  } catch (error) {
    console.error("deleteLocalSession failed", error);
    return { ok: false, error };
  }
}

export async function clearAllLocalSessions() {
  try {
    await AsyncStorage.removeItem(SESSIONS_KEY);
    return { ok: true };
  } catch (error) {
    console.error("clearAllLocalSessions failed", error);
    return { ok: false, error };
  }
}

const DEFAULT_SETTINGS = {
  captureGpsTrack: true,
  hapticEnabled: true,
};

export async function getLocalSettings() {
  try {
    const raw = await AsyncStorage.getItem(SETTINGS_KEY);
    if (!raw) {
      return { ...DEFAULT_SETTINGS };
    }
    const parsed = JSON.parse(raw);
    return {
      captureGpsTrack: parsed?.captureGpsTrack !== false,
      hapticEnabled: parsed?.hapticEnabled !== false,
    };
  } catch (error) {
    console.error("getLocalSettings failed", error);
    return { ...DEFAULT_SETTINGS };
  }
}

export async function setLocalSettings(nextSettings) {
  try {
    // Merge with existing so toggles don’t wipe each other.
    const current = await getLocalSettings();
    const merged = { ...current, ...(nextSettings || {}) };
    await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(merged));
    return { ok: true, settings: merged };
  } catch (error) {
    console.error("setLocalSettings failed", error);
    return { ok: false, error };
  }
}

const DEFAULT_EQUIPMENT = {
  emfDetector: true,
  evpRecorder: false,
  motionDetector: true,
  thermalScanner: true,
  gyroCompass: false,
};

export async function getLocalEquipment() {
  try {
    const raw = await AsyncStorage.getItem(EQUIPMENT_KEY);
    if (!raw) {
      return { ...DEFAULT_EQUIPMENT };
    }
    const parsed = JSON.parse(raw);
    return {
      emfDetector: parsed?.emfDetector !== false,
      evpRecorder: Boolean(parsed?.evpRecorder),
      motionDetector: parsed?.motionDetector !== false,
      thermalScanner: parsed?.thermalScanner !== false,
      gyroCompass: Boolean(parsed?.gyroCompass),
    };
  } catch (error) {
    console.error("getLocalEquipment failed", error);
    return { ...DEFAULT_EQUIPMENT };
  }
}

export async function setLocalEquipment(nextEquipment) {
  try {
    const current = await getLocalEquipment();
    const merged = { ...current, ...(nextEquipment || {}) };
    await AsyncStorage.setItem(EQUIPMENT_KEY, JSON.stringify(merged));
    return { ok: true, equipment: merged };
  } catch (error) {
    console.error("setLocalEquipment failed", error);
    return { ok: false, error };
  }
}

export function makeLocalId(prefix = "sess") {
  return `${prefix}_${Date.now()}_${Math.random().toString(16).slice(2)}`;
}

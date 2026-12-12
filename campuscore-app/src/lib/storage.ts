import * as SecureStore from "expo-secure-store";
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { MobileUser, RoleInfo, SchoolInfo } from "./types";

const TOKEN_KEY = "campuscore_jwt_token";
const SCHOOL_KEY = "campuscore_selected_school";
const SESSION_META_KEY = "campuscore_session_meta";

export async function saveAuthToken(token: string): Promise<void> {
  try {
    await SecureStore.setItemAsync(TOKEN_KEY, token);
  } catch {
    // Fallback to AsyncStorage if SecureStore is unavailable
    try {
      await AsyncStorage.setItem(TOKEN_KEY, token);
    } catch {
      // ignore
    }
  }
}

export async function getAuthToken(): Promise<string | null> {
  try {
    const val = await SecureStore.getItemAsync(TOKEN_KEY);
    if (val) return val;
  } catch {
    // ignore and try AsyncStorage fallback
  }
  try {
    return await AsyncStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export async function clearAuthToken(): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(TOKEN_KEY);
  } catch {
    // ignore
  }
  try {
    await AsyncStorage.removeItem(TOKEN_KEY);
  } catch {
    // ignore
  }
}

export async function saveSelectedSchool(school: SchoolInfo): Promise<void> {
  try {
    await AsyncStorage.setItem(SCHOOL_KEY, JSON.stringify(school));
  } catch {
    // ignore
  }
}

export async function getSelectedSchool(): Promise<SchoolInfo | null> {
  try {
    const raw = await AsyncStorage.getItem(SCHOOL_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as SchoolInfo;
  } catch {
    return null;
  }
}

export async function clearSelectedSchool(): Promise<void> {
  try {
    await AsyncStorage.removeItem(SCHOOL_KEY);
  } catch {
    // ignore
  }
}

export interface StoredSessionMeta {
  user: MobileUser;
  activeRole: string;
  roles: RoleInfo[];
  permissions: string[];
  homeRoute: string;
}

export async function saveSessionMeta(meta: StoredSessionMeta): Promise<void> {
  try {
    await AsyncStorage.setItem(SESSION_META_KEY, JSON.stringify(meta));
  } catch {
    // ignore
  }
}

export async function getSessionMeta(): Promise<StoredSessionMeta | null> {
  try {
    const raw = await AsyncStorage.getItem(SESSION_META_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as StoredSessionMeta;
  } catch {
    return null;
  }
}

export async function clearSessionMeta(): Promise<void> {
  try {
    await AsyncStorage.removeItem(SESSION_META_KEY);
  } catch {
    // ignore
  }
}

import * as SecureStore from "expo-secure-store";
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { MobileUser, RoleInfo, SchoolInfo } from "./types";

const TOKEN_KEY = "campuscore_jwt_token";
const SCHOOL_KEY = "campuscore_selected_school";
const SESSION_META_KEY = "campuscore_session_meta";

export async function saveAuthToken(token: string): Promise<void> {
  await SecureStore.setItemAsync(TOKEN_KEY, token);
}

export async function getAuthToken(): Promise<string | null> {
  try {
    return await SecureStore.getItemAsync(TOKEN_KEY);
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
}

export async function saveSelectedSchool(school: SchoolInfo): Promise<void> {
  await AsyncStorage.setItem(SCHOOL_KEY, JSON.stringify(school));
}

export async function getSelectedSchool(): Promise<SchoolInfo | null> {
  const raw = await AsyncStorage.getItem(SCHOOL_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as SchoolInfo;
  } catch {
    return null;
  }
}

export async function clearSelectedSchool(): Promise<void> {
  await AsyncStorage.removeItem(SCHOOL_KEY);
}

export interface StoredSessionMeta {
  user: MobileUser;
  activeRole: string;
  roles: RoleInfo[];
  permissions: string[];
  homeRoute: string;
}

export async function saveSessionMeta(meta: StoredSessionMeta): Promise<void> {
  await AsyncStorage.setItem(SESSION_META_KEY, JSON.stringify(meta));
}

export async function getSessionMeta(): Promise<StoredSessionMeta | null> {
  const raw = await AsyncStorage.getItem(SESSION_META_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as StoredSessionMeta;
  } catch {
    return null;
  }
}

export async function clearSessionMeta(): Promise<void> {
  await AsyncStorage.removeItem(SESSION_META_KEY);
}

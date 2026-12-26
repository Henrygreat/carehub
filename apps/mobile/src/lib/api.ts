import Constants from "expo-constants";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

const TOKEN_KEY = "encare_mobile_bearer_token";
const SESSION_META_KEY = "encare_mobile_session_meta";

export type MobileSessionMeta = {
  user: { id: string; email: string; name: string };
  membershipId: string;
  role: string;
  organisation: {
    id: string;
    name: string;
    brandName: string | null;
    brandColour: string;
    slug: string;
  };
};

export function getApiBaseUrl(): string {
  return (
    process.env.EXPO_PUBLIC_API_BASE_URL ||
    (Constants.expoConfig?.extra?.apiBaseUrl as string | undefined) ||
    "https://app.myencare.com"
  );
}

export async function getStoredToken(): Promise<string | null> {
  return SecureStore.getItemAsync(TOKEN_KEY);
}

export async function getStoredSessionMeta(): Promise<MobileSessionMeta | null> {
  const raw = await SecureStore.getItemAsync(SESSION_META_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as MobileSessionMeta;
  } catch {
    return null;
  }
}

export async function clearStoredSession(): Promise<void> {
  await Promise.all([
    SecureStore.deleteItemAsync(TOKEN_KEY),
    SecureStore.deleteItemAsync(SESSION_META_KEY),
  ]);
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = await getStoredToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${getApiBaseUrl()}${path}`, {
    ...options,
    headers,
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(body.error ?? `Request failed (${response.status})`);
  }
  return body as T;
}

export async function loginMobile(email: string, password: string): Promise<MobileSessionMeta> {
  const body = await apiRequest<{
    data: MobileSessionMeta & { token: string; expiresAt: string };
  }>("/api/v1/auth/mobile/login", {
    method: "POST",
    body: JSON.stringify({
      email,
      password,
      platform: Platform.OS === "ios" || Platform.OS === "android" ? Platform.OS : "web",
      deviceName: `${Platform.OS} EnCare Carer`,
    }),
  });

  const { token, ...meta } = body.data;
  await Promise.all([
    SecureStore.setItemAsync(TOKEN_KEY, token),
    SecureStore.setItemAsync(SESSION_META_KEY, JSON.stringify(meta)),
  ]);
  return meta;
}

export async function logoutMobile(): Promise<void> {
  try {
    await apiRequest("/api/v1/auth/mobile/logout", { method: "POST" });
  } catch {
    // Ignore network errors on sign out
  } finally {
    await clearStoredSession();
  }
}

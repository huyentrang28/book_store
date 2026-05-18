import { Platform } from "react-native";

const isExpoDevServer = () => {
  // Check if we're running through Expo development server (Metro)
  // This is true when: 1) In development, 2) Not in production
  if (process.env.NODE_ENV === "production") return false;
  
  // On web, we always use relative URLs that work with the current host
  if (Platform.OS === "web") return false;
  
  // On mobile through Expo, we'll use relative paths
  // The Metro proxy will handle routing to backend
  return true;
};

const resolveApiUrl = () => {
  // In production, you MUST set EXPO_PUBLIC_API_URL
  const envApiUrl = process.env.EXPO_PUBLIC_API_URL;
  if (envApiUrl && envApiUrl.trim()) {
    // Remove /api suffix if present to avoid double /api
    const normalized = envApiUrl.replace(/\/+$/, "").replace(/\/api$/, "");
    return `${normalized}/api`;
  }

  // Web platform - use current window location
  if (Platform.OS === "web") {
    try {
      if (typeof window !== "undefined" && window.location) {
        const protocol = window.location.protocol;
        const hostname = window.location.hostname;
        const port = window.location.port;
        // Use same port for API on web (usually 8081 for Expo dev, or 3000 for direct backend)
        if (port && port !== "80" && port !== "443") {
          return `${protocol}//${hostname}:${port}/api`;
        }
        return `${protocol}//${hostname}/api`;
      }
    } catch (e) {
      // Fallback for SSR or iframe environments
    }
    return "/api"; // Use relative path for web
  }

  // For Expo dev server (iOS/Android through Metro)
  // The metro.config.js proxy will forward /api/* to backend
  if (isExpoDevServer()) {
    // When running through Expo Metro, use relative URL
    // Metro proxy will forward to http://localhost:3000
    return "/api";
  }

  // Fallback for production builds without EXPO_PUBLIC_API_URL
  // Try to detect host for Expo Go
  try {
    const { Constants } = require("expo-constants");
    const hostUri = Constants.expoConfig?.hostUri || "";
    if (hostUri) {
      const parts = hostUri.split(":");
      if (parts.length >= 2) {
        const host = parts[0];
        if (host !== "localhost" && host !== "127.0.0.1") {
          return `http://${host}:3000/api`;
        }
      }
    }
  } catch (e) {
    // Constants may not be available
  }

  // Android emulator fallback
  if (Platform.OS === "android") {
    return "http://10.0.2.2:3000/api";
  }

  // iOS simulator or other
  return "http://localhost:3000/api";
};

export const API_URL = resolveApiUrl();

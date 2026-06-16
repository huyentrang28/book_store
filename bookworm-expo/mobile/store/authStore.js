import { create } from "zustand";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { API_URL } from "../constants/api";

export const useAuthStore = create((set, get) => ({
  user: null,
  token: null,
  isLoading: false,
  isCheckingAuth: true,

  // Dang ky tai khoan moi - luu token va user vao AsyncStorage
  register: async (username, email, password) => {
    set({ isLoading: true });
    try {
      const response = await fetch(`${API_URL}/auth/register`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          username,
          email,
          password,
        }),
      });

      let data;
      try {
        data = await response.json();
      } catch (jsonError) {
        throw new Error("Invalid response from server. Please check if the server is running.");
      }

      if (!response.ok) {
        throw new Error(data.message || "Something went wrong");
      }

      await AsyncStorage.setItem("user", JSON.stringify(data.user));
      await AsyncStorage.setItem("token", data.token);

      set({ token: data.token, user: data.user, isLoading: false });

      return { success: true };
    } catch (error) {
      set({ isLoading: false });
      console.error("Register error:", error.message);
      return { success: false, error: error.message };
    }
  },

  // Dang nhap - luu token va user vao AsyncStorage
  login: async (email, password) => {
    set({ isLoading: true });

    try {
      const response = await fetch(`${API_URL}/auth/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email,
          password,
        }),
      });

      let data;
      try {
        data = await response.json();
      } catch (jsonError) {
        throw new Error("Invalid response from server. Please check if the server is running.");
      }

      if (!response.ok) {
        throw new Error(data.message || "Something went wrong");
      }

      await AsyncStorage.setItem("user", JSON.stringify(data.user));
      await AsyncStorage.setItem("token", data.token);

      set({ token: data.token, user: data.user, isLoading: false });

      return { success: true };
    } catch (error) {
      set({ isLoading: false });
      console.error("Login error:", error.message);
      return { success: false, error: error.message };
    }
  },

  // Kiem tra nguoi dung da dang nhap chua - doc token va user tu AsyncStorage
  checkAuth: async () => {
    try {
      const rawToken = await AsyncStorage.getItem("token");
      const userJson = await AsyncStorage.getItem("user");
      let user = null;
      let token = rawToken;

      // Clear stale token — a real JWT has 3 dot-separated segments
      if (token && token.split(".").length !== 3) {
        await AsyncStorage.removeItem("token");
        await AsyncStorage.removeItem("user");
        token = null;
      }

      try {
        user = userJson ? JSON.parse(userJson) : null;
      } catch (e) {
        // Invalid JSON, clear storage
        await AsyncStorage.removeItem("token");
        await AsyncStorage.removeItem("user");
        user = null;
        token = null;
      }

      set({ token, user });
    } catch (error) {
      console.error("CheckAuth error:", error);
      // On error, assume not authenticated
      set({ token: null, user: null });
    } finally {
      set({ isCheckingAuth: false });
    }
  },

  // Dang xuat - xoa token va user khoi AsyncStorage va state
  logout: async () => {
    try {
      await AsyncStorage.removeItem("token");
      await AsyncStorage.removeItem("user");
    } catch (error) {
      console.error("Logout error:", error);
    } finally {
      set({ token: null, user: null });
    }
  },

  updateUser: async (updatedUser) => {
    try {
      const currentUser = get().user;
      if (!currentUser) return;
      
      const mergedUser = { ...currentUser, ...updatedUser };
      await AsyncStorage.setItem("user", JSON.stringify(mergedUser));
      set({ user: mergedUser });
    } catch (error) {
      console.error("UpdateUser error:", error);
    }
  },
}));

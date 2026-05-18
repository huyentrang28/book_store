import { create } from "zustand";
import { API_URL } from "../constants/api";

export const useNotificationStore = create((set, get) => ({
  unreadCount: 0,

  setUnreadCount: (count) => set({ unreadCount: count }),

  incrementUnread: () => set((state) => ({ unreadCount: state.unreadCount + 1 })),

  decrementUnread: () =>
    set((state) => ({ unreadCount: Math.max(0, state.unreadCount - 1) })),

  fetchUnreadCount: async (token) => {
    if (!token) return;
    try {
      const res = await fetch(`${API_URL}/notifications/unread-count`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok) {
        set({ unreadCount: data.unreadCount });
      }
    } catch {
      // silent fail
    }
  },

  markAllRead: async (token) => {
    if (!token) return;
    try {
      await fetch(`${API_URL}/notifications/read`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      });
      set({ unreadCount: 0 });
    } catch {
      // silent fail
    }
  },
}));

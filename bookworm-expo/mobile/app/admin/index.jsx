import { useEffect, useState, useCallback } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  RefreshControl,
  TouchableOpacity,
  Alert,
  Platform,
} from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { useAuthStore } from "../../store/authStore";
import { API_URL } from "../../constants/api";
import COLORS from "../../constants/colors";
import { Ionicons } from "@expo/vector-icons";
import Loader from "../../components/Loader";

export default function AdminDashboard() {
  const { token, user } = useAuthStore();
  const router = useRouter();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchStats = useCallback(async () => {
    try {
      const response = await fetch(`${API_URL}/admin/stats`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      const data = await response.json();
      if (response.ok) {
        setStats(data.stats);
      } else {
        const errorMsg = data.message || "Không thể tải dữ liệu";
        if (response.status === 403) {
          if (Platform.OS === "web") {
            alert("Không có quyền: Bạn không có quyền truy cập trang admin");
          } else {
            Alert.alert("Không có quyền", "Bạn không có quyền truy cập trang admin");
          }
          router.replace("/");
        } else {
          if (Platform.OS === "web") {
            alert("Lỗi: " + errorMsg);
          } else {
            Alert.alert("Lỗi", errorMsg);
          }
        }
      }
    } catch (error) {
      console.error("Error fetching stats:", error);
      const errorMsg = "Không thể kết nối server";
      if (Platform.OS === "web") {
        alert("Lỗi: " + errorMsg);
      } else {
        Alert.alert("Lỗi", errorMsg);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [token, router]);

  useFocusEffect(
    useCallback(() => {
      fetchStats();
    }, [fetchStats])
  );

  const handleRefresh = () => {
    setRefreshing(true);
    fetchStats();
  };

  if (loading) {
    return <Loader />;
  }

  if (!stats) {
    return (
      <View style={styles.container}>
        <Text style={styles.errorText}>Không thể tải dữ liệu</Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
      }
    >
      <View style={styles.header}>
        <Text style={styles.title}>Admin Dashboard</Text>
        <Text style={styles.subtitle}>Xin chào, {user?.username}</Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Tổng quan</Text>
        <View style={styles.statsGrid}>
          <View style={styles.statCard}>
            <View style={[styles.iconContainer, { backgroundColor: "#e3f2fd" }]}>
              <Ionicons name="people" size={28} color="#1976d2" />
            </View>
            <Text style={styles.statValue}>{stats.totalUsers || 0}</Text>
            <Text style={styles.statLabel}>Người dùng</Text>
          </View>

          <View style={styles.statCard}>
            <View style={[styles.iconContainer, { backgroundColor: "#f3e5f5" }]}>
              <Ionicons name="book" size={28} color="#7b1fa2" />
            </View>
            <Text style={styles.statValue}>{stats.totalBooks || 0}</Text>
            <Text style={styles.statLabel}>Bài viết</Text>
          </View>

          <View style={styles.statCard}>
            <View style={[styles.iconContainer, { backgroundColor: "#e8f5e9" }]}>
              <Ionicons name="chatbubbles" size={28} color="#388e3c" />
            </View>
            <Text style={styles.statValue}>{stats.totalComments || 0}</Text>
            <Text style={styles.statLabel}>Bình luận</Text>
          </View>

          <View style={styles.statCard}>
            <View style={[styles.iconContainer, { backgroundColor: "#fff3e0" }]}>
              <Ionicons name="alert-circle" size={28} color="#f57c00" />
            </View>
            <Text style={styles.statValue}>{stats.pendingReports || 0}</Text>
            <Text style={styles.statLabel}>Báo cáo chờ</Text>
          </View>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Báo cáo vi phạm</Text>
        <View style={styles.statsGrid}>
          <TouchableOpacity
            style={[styles.statCard, styles.clickableCard]}
            onPress={() => router.push("/admin/reports")}
          >
            <View style={[styles.iconContainer, { backgroundColor: "#fff8e1" }]}>
              <Ionicons name="document-text" size={28} color="#ffc107" />
            </View>
            <Text style={styles.statValue}>{stats.pendingReports || 0}</Text>
            <Text style={styles.statLabel}>Chờ duyệt</Text>
            <View style={styles.arrow}>
              <Ionicons name="chevron-forward" size={20} color={COLORS.gray} />
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.statCard, styles.clickableCard]}
            onPress={() => router.push("/admin/users?filter=banned")}
          >
            <View style={[styles.iconContainer, { backgroundColor: "#ffebee" }]}>
              <Ionicons name="ban" size={28} color="#d32f2f" />
            </View>
            <Text style={styles.statValue}>{stats.bannedUsers || 0}</Text>
            <Text style={styles.statLabel}>Đã ban</Text>
            <View style={styles.arrow}>
              <Ionicons name="chevron-forward" size={20} color={COLORS.gray} />
            </View>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Hoạt động tuần này</Text>
        <View style={styles.activityCard}>
          <View style={styles.activityRow}>
            <View style={styles.activityItem}>
              <Ionicons name="person-add" size={24} color="#4caf50" />
              <Text style={styles.activityValue}>{stats.recentUsers || 0}</Text>
              <Text style={styles.activityLabel}>Người dùng mới</Text>
            </View>
            <View style={styles.divider} />
            <View style={styles.activityItem}>
              <Ionicons name="create" size={24} color="#2196f3" />
              <Text style={styles.activityValue}>{stats.recentBooks || 0}</Text>
              <Text style={styles.activityLabel}>Bài viết mới</Text>
            </View>
          </View>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Quản lý</Text>
        <View style={styles.menuContainer}>
          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => router.push("/admin/users")}
          >
            <View style={styles.menuIcon}>
              <Ionicons name="people-outline" size={24} color={COLORS.primary} />
            </View>
            <View style={styles.menuContent}>
              <Text style={styles.menuTitle}>Quản lý người dùng</Text>
              <Text style={styles.menuSubtitle}>Xem, ban, xóa người dùng</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={COLORS.gray} />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => router.push("/admin/reports")}
          >
            <View style={styles.menuIcon}>
              <Ionicons name="flag-outline" size={24} color="#f57c00" />
            </View>
            <View style={styles.menuContent}>
              <Text style={styles.menuTitle}>Quản lý báo cáo</Text>
              <Text style={styles.menuSubtitle}>Xử lý báo cáo vi phạm</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={COLORS.gray} />
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.footer}>
        <Text style={styles.footerText}>Bookworm Admin Panel</Text>
        <Text style={styles.versionText}>v1.0.0</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    padding: 20,
    backgroundColor: COLORS.primary,
  },
  title: {
    fontSize: 28,
    fontWeight: "bold",
    color: "#fff",
  },
  subtitle: {
    fontSize: 14,
    color: "rgba(255,255,255,0.8)",
    marginTop: 4,
  },
  section: {
    padding: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: COLORS.text,
    marginBottom: 16,
  },
  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  statCard: {
    backgroundColor: COLORS.card,
    borderRadius: 12,
    padding: 16,
    width: "47%",
    alignItems: "center",
  },
  clickableCard: {
    position: "relative",
  },
  iconContainer: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  statValue: {
    fontSize: 28,
    fontWeight: "bold",
    color: COLORS.text,
  },
  statLabel: {
    fontSize: 12,
    color: COLORS.gray,
    marginTop: 4,
  },
  arrow: {
    position: "absolute",
    top: 12,
    right: 12,
  },
  activityCard: {
    backgroundColor: COLORS.card,
    borderRadius: 12,
    padding: 20,
  },
  activityRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  activityItem: {
    flex: 1,
    alignItems: "center",
  },
  activityValue: {
    fontSize: 24,
    fontWeight: "bold",
    color: COLORS.text,
    marginTop: 8,
  },
  activityLabel: {
    fontSize: 12,
    color: COLORS.gray,
    marginTop: 4,
  },
  divider: {
    width: 1,
    height: 60,
    backgroundColor: COLORS.border,
    marginHorizontal: 16,
  },
  menuContainer: {
    backgroundColor: COLORS.card,
    borderRadius: 12,
    overflow: "hidden",
  },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  menuIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.background,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  menuContent: {
    flex: 1,
  },
  menuTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: COLORS.text,
  },
  menuSubtitle: {
    fontSize: 12,
    color: COLORS.gray,
    marginTop: 2,
  },
  footer: {
    alignItems: "center",
    padding: 24,
  },
  footerText: {
    fontSize: 14,
    color: COLORS.gray,
  },
  versionText: {
    fontSize: 12,
    color: COLORS.gray,
    marginTop: 4,
  },
  errorText: {
    fontSize: 16,
    color: COLORS.gray,
    textAlign: "center",
    marginTop: 40,
  },
});

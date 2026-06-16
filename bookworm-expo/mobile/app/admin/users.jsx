import { useEffect, useState, useCallback } from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  StyleSheet,
  TextInput,
  Alert,
  Platform,
} from "react-native";
import { useFocusEffect } from "expo-router";
import { useAuthStore } from "../../store/authStore";
import { API_URL } from "../../constants/api";
import COLORS from "../../constants/colors";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import Loader from "../../components/Loader";

export default function AdminUsers() {
  const { token } = useAuthStore();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");

  const fetchUsers = useCallback(async (pageNum = 1, searchQuery = search, filterType = filter) => {
    try {
      const response = await fetch(
        `${API_URL}/admin/users?page=${pageNum}&search=${searchQuery}&filter=${filterType}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );
      const data = await response.json();
      if (response.ok) {
        if (pageNum === 1) {
          setUsers(data.users);
        } else {
          setUsers((prev) => [...prev, ...data.users]);
        }
        setTotalPages(data.totalPages);
        setPage(pageNum);
      } else {
        Alert.alert("Lỗi", data.message || "Không thể tải danh sách người dùng");
      }
    } catch (error) {
      console.error("Error fetching users:", error);
      Alert.alert("Lỗi", "Không thể kết nối server");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [token, search, filter]);

  useFocusEffect(
    useCallback(() => {
      fetchUsers(1);
    }, [fetchUsers])
  );

  const handleRefresh = () => {
    setRefreshing(true);
    fetchUsers(1);
  };

  const handleLoadMore = () => {
    if (page < totalPages && !loading) {
      fetchUsers(page + 1);
    }
  };

  const handleSearch = () => {
    setLoading(true);
    fetchUsers(1, search, filter);
  };

  const handleFilterChange = (newFilter) => {
    setFilter(newFilter);
    setLoading(true);
    fetchUsers(1, search, newFilter);
  };

const confirmAction = (title, message, onConfirm) => {
  if (Platform.OS === "web") {
    if (window.confirm(`${title}\n\n${message}`)) {
      onConfirm();
    }
  } else {
    Alert.alert(title, message, [
      { text: "Hủy", style: "cancel" },
      { text: "Xác nhận", style: "destructive", onPress: onConfirm },
    ]);
  }
};

  const handleBanUser = async (userId, username, currentBanStatus) => {
    const action = currentBanStatus ? "unban" : "ban";
    confirmAction(
      `${currentBanStatus ? "Unban" : "Ban"} người dùng`,
      `Bạn có chắc muốn ${action} ${username}?`,
      async () => {
        try {
          const response = await fetch(`${API_URL}/admin/users/${userId}/ban`, {
            method: "PATCH",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ banned: !currentBanStatus }),
          });
          const data = await response.json();
          if (response.ok) {
            Alert.alert("Thành công", data.message);
            fetchUsers(1, search, filter);
          } else {
            Alert.alert("Lỗi", data.message);
          }
        } catch (error) {
          Alert.alert("Lỗi", "Không thể kết nối server");
        }
      }
    );
  };

  const handleDeleteUser = (userId, username) => {
    confirmAction(
      "Xóa người dùng",
      `Bạn có chắc muốn xóa ${username}? Hành động này không thể hoàn tác.`,
      async () => {
        try {
          const response = await fetch(`${API_URL}/admin/users/${userId}`, {
            method: "DELETE",
            headers: {
              Authorization: `Bearer ${token}`,
            },
          });
          const data = await response.json();
          if (response.ok) {
            Alert.alert("Thành công", "Người dùng đã được xóa");
            fetchUsers(1, search, filter);
          } else {
            Alert.alert("Lỗi", data.message);
          }
        } catch (error) {
          Alert.alert("Lỗi", "Không thể kết nối server");
        }
      }
    );
  };

  const renderUserItem = ({ item }) => (
    <View style={styles.userCard}>
      <View style={styles.userInfo}>
        <Image
          source={{ uri: item.profileImage || "https://via.placeholder.com/50" }}
          style={styles.avatar}
        />
        <View style={styles.userDetails}>
          <Text style={styles.username}>{item.username}</Text>
          <Text style={styles.email}>{item.email}</Text>
          <View style={styles.statsRow}>
            <Text style={styles.statText}>{item.stats.booksCount} bài viết</Text>
            <Text style={styles.statText}>{item.stats.followersCount} followers</Text>
          </View>
        </View>
      </View>
      <View style={styles.actions}>
        {item.isAdmin ? (
          <View style={styles.adminBadge}>
            <Ionicons name="shield-checkmark" size={16} color={COLORS.primary} />
            <Text style={styles.adminText}>Admin</Text>
          </View>
        ) : (
          <>
            <TouchableOpacity
              style={[styles.actionBtn, item.isBanned ? styles.unbanBtn : styles.banBtn]}
              onPress={() => handleBanUser(item._id, item.username, item.isBanned)}
            >
              <Ionicons
                name={item.isBanned ? "checkmark-circle" : "ban"}
                size={18}
                color="#fff"
              />
              <Text style={styles.actionBtnText}>
                {item.isBanned ? "Unban" : "Ban"}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.actionBtn, styles.deleteBtn]}
              onPress={() => handleDeleteUser(item._id, item.username)}
            >
              <Ionicons name="trash" size={18} color="#fff" />
            </TouchableOpacity>
          </>
        )}
      </View>
    </View>
  );

  if (loading && users.length === 0) {
    return <Loader />;
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Quản lý người dùng</Text>
        <View style={styles.searchContainer}>
          <Ionicons name="search" size={20} color={COLORS.gray} />
          <TextInput
            style={styles.searchInput}
            placeholder="Tìm kiếm người dùng..."
            placeholderTextColor={COLORS.gray}
            value={search}
            onChangeText={setSearch}
            onSubmitEditing={handleSearch}
          />
        </View>
        <View style={styles.filterContainer}>
          {["all", "active", "banned", "admins"].map((f) => (
            <TouchableOpacity
              key={f}
              style={[styles.filterBtn, filter === f && styles.filterBtnActive]}
              onPress={() => handleFilterChange(f)}
            >
              <Text style={[styles.filterText, filter === f && styles.filterTextActive]}>
                {f === "all" ? "Tất cả" : f === "active" ? "Hoạt động" : f === "banned" ? "Banned" : "Admins"}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <FlatList
        data={users}
        renderItem={renderUserItem}
        keyExtractor={(item) => item._id}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
        }
        onEndReached={handleLoadMore}
        onEndReachedThreshold={0.5}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Ionicons name="people-outline" size={64} color={COLORS.gray} />
            <Text style={styles.emptyText}>Không có người dùng nào</Text>
          </View>
        }
        contentContainerStyle={users.length === 0 && styles.emptyList}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    padding: 16,
    backgroundColor: COLORS.card,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  title: {
    fontSize: 24,
    fontWeight: "bold",
    color: COLORS.text,
    marginBottom: 16,
  },
  searchContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.background,
    borderRadius: 10,
    paddingHorizontal: 12,
    marginBottom: 12,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 8,
    color: COLORS.text,
  },
  filterContainer: {
    flexDirection: "row",
    gap: 8,
  },
  filterBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: COLORS.background,
  },
  filterBtnActive: {
    backgroundColor: COLORS.primary,
  },
  filterText: {
    fontSize: 12,
    color: COLORS.gray,
  },
  filterTextActive: {
    color: "#fff",
  },
  userCard: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: COLORS.card,
    marginHorizontal: 16,
    marginVertical: 6,
    padding: 12,
    borderRadius: 10,
  },
  userInfo: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  avatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    marginRight: 12,
  },
  userDetails: {
    flex: 1,
  },
  username: {
    fontSize: 16,
    fontWeight: "600",
    color: COLORS.text,
  },
  email: {
    fontSize: 12,
    color: COLORS.gray,
    marginBottom: 4,
  },
  statsRow: {
    flexDirection: "row",
    gap: 12,
  },
  statText: {
    fontSize: 12,
    color: COLORS.gray,
  },
  actions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  adminBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  adminText: {
    fontSize: 12,
    color: COLORS.primary,
    fontWeight: "600",
  },
  actionBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
  },
  banBtn: {
    backgroundColor: "#e74c3c",
  },
  unbanBtn: {
    backgroundColor: "#27ae60",
  },
  deleteBtn: {
    backgroundColor: "#c0392b",
  },
  actionBtnText: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "600",
  },
  emptyContainer: {
    alignItems: "center",
    justifyContent: "center",
  },
  emptyText: {
    fontSize: 16,
    color: COLORS.gray,
    marginTop: 8,
  },
  emptyList: {
    flex: 1,
    justifyContent: "center",
  },
});

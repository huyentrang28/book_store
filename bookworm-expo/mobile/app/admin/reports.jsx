import { useEffect, useState, useCallback } from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  StyleSheet,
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

const REASON_LABELS = {
  spam: "Spam",
  harassment: "Quấy rối",
  inappropriate: "Nội dung không phù hợp",
  fake: "Tài khoản giả",
  other: "Khác",
};

const STATUS_COLORS = {
  pending: "#f39c12",
  approved: "#27ae60",
  rejected: "#95a5a6",
};

export default function AdminReports() {
  const { token } = useAuthStore();
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [statusFilter, setStatusFilter] = useState("all");

  const fetchReports = useCallback(async (pageNum = 1, status = statusFilter) => {
    try {
      const response = await fetch(
        `${API_URL}/admin/reports?page=${pageNum}&status=${status}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );
      const data = await response.json();
      if (response.ok) {
        if (pageNum === 1) {
          setReports(data.reports);
        } else {
          setReports((prev) => [...prev, ...data.reports]);
        }
        setTotalPages(data.totalPages);
        setPage(pageNum);
      } else {
        Alert.alert("Lỗi", data.message || "Không thể tải danh sách báo cáo");
      }
    } catch (error) {
      console.error("Error fetching reports:", error);
      Alert.alert("Lỗi", "Không thể kết nối server");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [token, statusFilter]);

  useFocusEffect(
    useCallback(() => {
      fetchReports(1);
    }, [fetchReports])
  );

  const handleRefresh = () => {
    setRefreshing(true);
    fetchReports(1);
  };

  const handleLoadMore = () => {
    if (page < totalPages && !loading) {
      fetchReports(page + 1);
    }
  };

  const handleFilterChange = (newFilter) => {
    setStatusFilter(newFilter);
    setLoading(true);
    fetchReports(1, newFilter);
  };

const confirmAction = (title, message, onConfirm) => {
  if (Platform.OS === "web") {
    if (window.confirm(`${title}\n\n${message}`)) {
      onConfirm();
    }
  } else {
    Alert.alert(title, message, [
      { text: "Hủy", style: "cancel" },
      { text: "Xác nhận", onPress: onConfirm },
    ]);
  }
};

  const handleResolveReport = async (reportId, status, targetType, targetId) => {
    const action = status === "approved" ? "duyệt" : "từ chối";
    
    confirmAction(
      `${status === "approved" ? "Duyệt" : "Từ chối"} báo cáo`,
      status === "approved" 
        ? `Báo cáo được duyệt sẽ xóa nội dung vi phạm. Tiếp tục?`
        : `Bạn có chắc muốn từ chối báo cáo này?`,
      async () => {
        try {
          const response = await fetch(`${API_URL}/admin/reports/${reportId}/resolve`, {
            method: "PATCH",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ 
              status,
              action: status === "approved" ? targetType : null
            }),
          });
          const data = await response.json();
          if (response.ok) {
            Alert.alert("Thành công", data.message);
            fetchReports(1, statusFilter);
          } else {
            Alert.alert("Lỗi", data.message);
          }
        } catch (error) {
          console.error("Error resolving report:", error);
          Alert.alert("Lỗi", "Không thể kết nối server");
        }
      }
    );
  };

  const getTargetIcon = (targetType) => {
    switch (targetType) {
      case "user": return "person";
      case "book": return "book";
      case "comment": return "chatbubble";
      case "story": return "newspaper";
      default: return "help-circle";
    }
  };

  const renderReportItem = ({ item }) => (
    <View style={styles.reportCard}>
      <View style={styles.reportHeader}>
        <View style={styles.reportType}>
          <Ionicons name={getTargetIcon(item.targetType)} size={16} color={COLORS.primary} />
          <Text style={styles.targetType}>
            {item.targetType === "user" ? "Người dùng" : 
             item.targetType === "book" ? "Sách" : 
             item.targetType === "comment" ? "Bình luận" : "Story"}
          </Text>
        </View>
        <View style={[styles.statusBadge, { backgroundColor: STATUS_COLORS[item.status] }]}>
          <Text style={styles.statusText}>
            {item.status === "pending" ? "Chờ duyệt" : 
             item.status === "approved" ? "Đã duyệt" : "Đã từ chối"}
          </Text>
        </View>
      </View>

      {item.reporter && (
        <View style={styles.reporterInfo}>
          <Image
            source={{ uri: item.reporter.profileImage || "https://via.placeholder.com/30" }}
            style={styles.reporterAvatar}
          />
          <Text style={styles.reporterName}>Báo cáo bởi: {item.reporter.username}</Text>
        </View>
      )}

      <View style={styles.reasonContainer}>
        <View style={styles.reasonBadge}>
          <Text style={styles.reasonText}>{REASON_LABELS[item.reason] || item.reason}</Text>
        </View>
        {item.description ? (
          <Text style={styles.description}>{item.description}</Text>
        ) : null}
      </View>

      {item.targetDetails && (
        <View style={styles.targetInfo}>
          <Text style={styles.targetLabel}>Nội dung bị báo cáo:</Text>
          {item.targetType === "user" && (
            <View style={styles.targetUser}>
              <Image
                source={{ uri: item.targetDetails.profileImage || "https://via.placeholder.com/40" }}
                style={styles.targetAvatar}
              />
              <Text style={styles.targetName}>{item.targetDetails.username}</Text>
            </View>
          )}
          {item.targetType === "book" && (
            <View style={styles.targetBook}>
              <Text style={styles.targetTitle}>{item.targetDetails.title}</Text>
              {item.targetDetails.author && (
                <Text style={styles.targetAuthor}>
                  Tác giả: {item.targetDetails.author.username}
                </Text>
              )}
            </View>
          )}
          {item.targetType === "comment" && (
            <View style={styles.targetComment}>
              <Text style={styles.commentText} numberOfLines={3}>
                "{item.targetDetails.text}"
              </Text>
              {item.targetDetails.author && (
                <Text style={styles.commentAuthor}>
                  - {item.targetDetails.author.username}
                </Text>
              )}
            </View>
          )}
        </View>
      )}

      <View style={styles.timestamp}>
        <Ionicons name="time-outline" size={14} color={COLORS.gray} />
        <Text style={styles.timestampText}>
          {new Date(item.createdAt).toLocaleDateString("vi-VN", {
            day: "2-digit",
            month: "2-digit",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
          })}
        </Text>
      </View>

      {item.status === "pending" && (
        <View style={styles.actions}>
          <TouchableOpacity
            style={[styles.actionBtn, styles.approveBtn]}
            onPress={() => handleResolveReport(item._id, "approved", item.targetType, item.targetId)}
          >
            <Ionicons name="checkmark-circle" size={18} color="#fff" />
            <Text style={styles.actionBtnText}>Duyệt</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.actionBtn, styles.rejectBtn]}
            onPress={() => handleResolveReport(item._id, "rejected", item.targetType, item.targetId)}
          >
            <Ionicons name="close-circle" size={18} color="#fff" />
            <Text style={styles.actionBtnText}>Từ chối</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );

  if (loading && reports.length === 0) {
    return <Loader />;
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Quản lý báo cáo</Text>
        <View style={styles.filterContainer}>
          {["all", "pending", "approved", "rejected"].map((status) => (
            <TouchableOpacity
              key={status}
              style={[styles.filterBtn, statusFilter === status && styles.filterBtnActive]}
              onPress={() => handleFilterChange(status)}
            >
              <Text style={[styles.filterText, statusFilter === status && styles.filterTextActive]}>
                {status === "all" ? "Tất cả" : 
                 status === "pending" ? "Chờ duyệt" : 
                 status === "approved" ? "Đã duyệt" : "Đã từ chối"}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <FlatList
        data={reports}
        renderItem={renderReportItem}
        keyExtractor={(item) => item._id}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
        }
        onEndReached={handleLoadMore}
        onEndReachedThreshold={0.5}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Ionicons name="document-text-outline" size={64} color={COLORS.gray} />
            <Text style={styles.emptyText}>Không có báo cáo nào</Text>
          </View>
        }
        contentContainerStyle={reports.length === 0 && styles.emptyList}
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
  reportCard: {
    backgroundColor: COLORS.card,
    marginHorizontal: 16,
    marginVertical: 8,
    padding: 16,
    borderRadius: 12,
  },
  reportHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  reportType: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  targetType: {
    fontSize: 14,
    fontWeight: "600",
    color: COLORS.text,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusText: {
    fontSize: 11,
    fontWeight: "600",
    color: "#fff",
  },
  reporterInfo: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
  },
  reporterAvatar: {
    width: 24,
    height: 24,
    borderRadius: 12,
    marginRight: 8,
  },
  reporterName: {
    fontSize: 12,
    color: COLORS.gray,
  },
  reasonContainer: {
    marginBottom: 12,
  },
  reasonBadge: {
    backgroundColor: COLORS.background,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    alignSelf: "flex-start",
    marginBottom: 6,
  },
  reasonText: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.text,
  },
  description: {
    fontSize: 13,
    color: COLORS.gray,
    fontStyle: "italic",
  },
  targetInfo: {
    backgroundColor: COLORS.background,
    padding: 12,
    borderRadius: 8,
    marginBottom: 12,
  },
  targetLabel: {
    fontSize: 11,
    color: COLORS.gray,
    marginBottom: 8,
  },
  targetUser: {
    flexDirection: "row",
    alignItems: "center",
  },
  targetAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    marginRight: 12,
  },
  targetName: {
    fontSize: 14,
    fontWeight: "600",
    color: COLORS.text,
  },
  targetBook: {},
  targetTitle: {
    fontSize: 14,
    fontWeight: "600",
    color: COLORS.text,
    marginBottom: 4,
  },
  targetAuthor: {
    fontSize: 12,
    color: COLORS.gray,
  },
  targetComment: {},
  commentText: {
    fontSize: 13,
    color: COLORS.text,
    fontStyle: "italic",
    marginBottom: 4,
  },
  commentAuthor: {
    fontSize: 12,
    color: COLORS.gray,
  },
  timestamp: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  timestampText: {
    fontSize: 11,
    color: COLORS.gray,
  },
  actions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 12,
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  actionBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  approveBtn: {
    backgroundColor: "#27ae60",
  },
  rejectBtn: {
    backgroundColor: "#95a5a6",
  },
  actionBtnText: {
    color: "#fff",
    fontSize: 14,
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

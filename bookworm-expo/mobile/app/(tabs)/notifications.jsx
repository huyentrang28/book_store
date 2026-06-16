import { useEffect, useState, useCallback } from "react";
import { useFocusEffect, useRouter } from "expo-router";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  StyleSheet,
  Pressable,
} from "react-native";
import { API_URL } from "../../constants/api";
import { useAuthStore } from "../../store/authStore";
import { useNotificationStore } from "../../store/notificationStore";
import COLORS from "../../constants/colors";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import Loader from "../../components/Loader";

const TYPE_CONFIG = {
  like: {
    icon: "heart",
    color: "#e74c3c",
    message: (sender) => `${sender} liked your book`,
  },
  comment: {
    icon: "chatbubble-ellipses",
    color: COLORS.primary,
    message: (sender) => `${sender} commented on your book`,
  },
  follow: {
    icon: "person-add",
    color: "#3498db",
    message: (sender) => `${sender} started following you`,
  },
  report: {
    icon: "flag",
    color: "#e67e22",
    message: (sender) => `${sender} reported a post`,
  },
};

function timeAgo(dateString) {
  const now = new Date();
  const date = new Date(dateString);
  const diff = Math.floor((now - date) / 1000);

  if (diff < 60) return "just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  if (diff < 604800) return `${Math.floor(diff / 86400)}d ago`;
  return `${Math.floor(diff / 604800)}w ago`;
}

function NotificationItem({ item, onPress }) {
  const config = TYPE_CONFIG[item.type] || TYPE_CONFIG.like;
  const username = item.sender?.username || "Someone";
  const message = config.message(username);

  const targetBook = item.book;
  const isBookNotification = item.type === "like" || item.type === "comment";
  const isReportNotification = item.type === "report";

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.item,
        !item.read && styles.itemUnread,
        pressed && styles.itemPressed,
      ]}
    >
      <View style={styles.avatarWrapper}>
        <Image
          source={{ uri: item.sender?.profileImage || "" }}
          style={styles.avatar}
          transition={200}
        />
        <View
          style={[
            styles.iconBadge,
            { backgroundColor: config.color },
          ]}
        >
          <Ionicons name={config.icon} size={10} color="#fff" />
        </View>
      </View>

      <View style={styles.content}>
        <Text style={styles.message}>
          <Text style={styles.username}>{username} </Text>
          <Text style={styles.messageText}>
            {item.type === "report" ? "reported a post" : message.split(" ")[1] + " " + message.split(" ").slice(2).join(" ")}
          </Text>
        </Text>
        {isBookNotification && targetBook && (
          <View style={styles.bookPreview}>
            <Image
              source={{ uri: targetBook.image }}
              style={styles.bookPreviewImage}
            />
            <Text style={styles.bookPreviewTitle} numberOfLines={1}>
              {targetBook.title}
            </Text>
          </View>
        )}
        <Text style={styles.time}>{timeAgo(item.createdAt)}</Text>
      </View>

      {!item.read && <View style={styles.unreadDot} />}
    </Pressable>
  );
}

export default function Notifications() {
  const { token } = useAuthStore();
  const router = useRouter();
  const { setUnreadCount, markAllRead } = useNotificationStore();  const [notifications, setNotifications] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);

  const fetchNotifications = useCallback(
    async (pageNum = 1, isRefresh = false) => {
      if (!token) return;
      if (isRefresh) setRefreshing(true);
      else if (pageNum === 1) setIsLoading(true);

      try {
        const res = await fetch(
          `${API_URL}/notifications?page=${pageNum}&limit=20`,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.notifications) {
          if (pageNum === 1) {
            setNotifications(data.notifications);
          } else {
            setNotifications((prev) => [...prev, ...data.notifications]);
          }
          setHasMore(pageNum < data.totalPages);
          setPage(pageNum);
          setUnreadCount(data.unreadCount);

          if (pageNum === 1 && data.unreadCount > 0) {
            markAllRead(token);
          }
        }
      } catch {
        // silent fail
      } finally {
        setIsLoading(false);
        setRefreshing(false);
      }
    },
    [token]
  );

  useFocusEffect(
    useCallback(() => {
      fetchNotifications(1);
    }, [fetchNotifications])
  );

  const handleRefresh = () => {
    fetchNotifications(1, true);
  };

  const handleLoadMore = () => {
    if (!hasMore || isLoading) return;
    fetchNotifications(page + 1);
  };

  const handleNotificationPress = async (item) => {
    if (!item.read) {
      setNotifications((prev) =>
        prev.map((n) => (n._id === item._id ? { ...n, read: true } : n))
      );
      try {
        await fetch(`${API_URL}/notifications/read`, {
          method: "PUT",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ notificationIds: [item._id] }),
        });
        setUnreadCount(Math.max(0, useNotificationStore.getState().unreadCount - 1));
      } catch {
        // silent fail
      }
    }

    // Navigate based on notification type
    if (item.type === "report") {
      // Navigate to the reported book for admin review
      if (item.targetId) {
        router.push(`/book/${item.targetId}`);
      }
    } else if (item.type === "follow" || item.targetType === "user") {
      const targetUserId = item.targetType === "user" ? item.targetId : item.sender?._id;
      if (targetUserId) {
        router.push(`/user/${targetUserId}`);
      }
    } else {
      // like or comment on book
      if (item.targetId) {
        router.push(`/book/${item.targetId}`);
      }
    }
  };

  const renderItem = ({ item }) => (
    <NotificationItem
      item={item}
      onPress={() => handleNotificationPress(item)}
    />
  );

  if (isLoading && notifications.length === 0) {
    return <Loader />;
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Notifications</Text>
      </View>

      {notifications.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Ionicons name="notifications-off-outline" size={60} color={COLORS.textSecondary} />
          <Text style={styles.emptyTitle}>No notifications yet</Text>
          <Text style={styles.emptySubtitle}>
            When someone likes, comments, or follows you, you'll see it here
          </Text>
        </View>
      ) : (
        <FlatList
          data={notifications}
          keyExtractor={(item) => item._id}
          renderItem={renderItem}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor={COLORS.primary}
            />
          }
          onEndReached={handleLoadMore}
          onEndReachedThreshold={0.5}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    backgroundColor: COLORS.cardBackground,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: "800",
    color: COLORS.textPrimary,
  },
  listContent: {
    paddingBottom: 20,
  },
  item: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: COLORS.cardBackground,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    gap: 12,
  },
  itemUnread: {
    backgroundColor: "#f0fff0",
  },
  itemPressed: {
    opacity: 0.7,
  },
  avatarWrapper: {
    position: "relative",
    width: 48,
    height: 48,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: COLORS.border,
  },
  bookPreview: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 8,
    padding: 6,
    backgroundColor: COLORS.background,
    borderRadius: 8,
    gap: 8,
  },
  bookPreviewImage: {
    width: 36,
    height: 36,
    borderRadius: 4,
    backgroundColor: COLORS.border,
  },
  bookPreviewTitle: {
    flex: 1,
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  iconBadge: {
    position: "absolute",
    bottom: 0,
    right: 0,
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: COLORS.cardBackground,
  },
  content: {
    flex: 1,
  },
  message: {
    fontSize: 14,
    lineHeight: 20,
  },
  username: {
    fontWeight: "700",
    color: COLORS.textPrimary,
  },
  messageText: {
    color: COLORS.textSecondary,
  },
  time: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  unreadDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: COLORS.primary,
  },
  emptyContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: COLORS.textPrimary,
    marginTop: 16,
  },
  emptySubtitle: {
    fontSize: 14,
    color: COLORS.textSecondary,
    textAlign: "center",
    marginTop: 8,
    lineHeight: 20,
  },
});

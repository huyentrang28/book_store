import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  Dimensions,
  StyleSheet,
  ActivityIndicator,
  Alert,
  FlatList,
} from "react-native";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import { useEffect, useRef, useState, useCallback } from "react";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import COLORS from "../constants/colors";
import { useAuthStore } from "../store/authStore";
import { API_URL } from "../constants/api";

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get("window");
const STORY_DURATION = 5000;

export default function StoryViewer({
  stories,
  initialIndex = 0,
  visible,
  onClose,
  onStoryDeleted,
}) {
  const { token, user: currentUser } = useAuthStore();
  const insets = useSafeAreaInsets();
  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const [loading, setLoading] = useState(true);
  const [progress, setProgress] = useState(0);
  const timerRef = useRef(null);
  const startTimeRef = useRef(null);
  const [isPaused, setIsPaused] = useState(false);
  const [viewersVisible, setViewersVisible] = useState(false);
  const [viewers, setViewers] = useState([]);
  const [viewersLoading, setViewersLoading] = useState(false);
  const [viewCount, setViewCount] = useState(0);

  const currentStory = stories[currentIndex];
  const isOwnStory = currentUser && currentStory?.user?._id === currentUser._id;

  const fetchViewers = useCallback(async () => {
    if (!currentStory || !isOwnStory) return;
    setViewersLoading(true);
    try {
      const res = await fetch(`${API_URL}/stories/${currentStory._id}/viewers`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      setViewers(data.viewers || []);
      setViewCount(data.totalViews || 0);
      setViewersVisible(true);
    } catch {
      Alert.alert("Error", "Failed to load viewers");
    } finally {
      setViewersLoading(false);
    }
  }, [currentStory, isOwnStory, token]);

  const markAsViewed = useCallback(async () => {
    if (!currentStory || isOwnStory) return;
    try {
      await fetch(`${API_URL}/stories/${currentStory._id}/view`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
    } catch {
      // silent fail
    }
  }, [currentStory, isOwnStory, token]);

  const advance = useCallback(() => {
    setCurrentIndex((prev) => {
      if (prev >= stories.length - 1) {
        onClose();
        return prev;
      }
      return prev + 1;
    });
  }, [stories.length, onClose]);

  const goBack = useCallback(() => {
    if (currentIndex <= 0) {
      onClose();
      return;
    }
    setCurrentIndex((prev) => prev - 1);
  }, [currentIndex, onClose]);

  const handleDelete = () => {
    if (!currentStory) return;
    Alert.alert(
      "Delete Story",
      "Are you sure you want to delete this story?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              const res = await fetch(`${API_URL}/stories/${currentStory._id}`, {
                method: "DELETE",
                headers: { Authorization: `Bearer ${token}` },
              });
              if (!res.ok) throw new Error("Failed to delete");
              if (onStoryDeleted) onStoryDeleted(currentStory._id);
              setViewersVisible(false);
              onClose();
            } catch {
              Alert.alert("Error", "Failed to delete story");
            }
          },
        },
      ]
    );
  };

  useEffect(() => {
    if (!visible || !currentStory) return;
    setLoading(true);
    setProgress(0);
    startTimeRef.current = Date.now();

    clearInterval(timerRef.current);

    const tick = () => {
      if (startTimeRef.current && !isPaused) {
        const elapsed = Date.now() - startTimeRef.current;
        const pct = Math.min(elapsed / STORY_DURATION, 1);
        setProgress(pct);
        if (pct >= 1) advance();
      }
    };

    timerRef.current = setInterval(tick, 50);
    markAsViewed();

    return () => {
      clearInterval(timerRef.current);
    };
  }, [visible, currentIndex, currentStory, isPaused]);

  useEffect(() => {
    setCurrentIndex(initialIndex);
  }, [initialIndex]);

  const handleTapLeft = () => {
    goBack();
  };

  const handleTapRight = () => {
    advance();
  };

  const handleImageLoad = () => {
    setLoading(false);
  };

  const renderProgressBars = () => (
    <View style={[styles.progressBarsContainer, { paddingTop: insets.top + 10 }]}>
      {stories.map((_, idx) => (
        <View key={idx} style={styles.progressBarBg}>
          <View
            style={[
              styles.progressBarFill,
              idx < currentIndex && styles.progressBarComplete,
              idx === currentIndex && {
                width: `${progress * 100}%`,
              },
            ]}
          />
        </View>
      ))}
    </View>
  );

  const renderViewerItem = ({ item }) => (
    <View style={styles.viewerItem}>
      <Image source={{ uri: item.profileImage }} style={styles.viewerAvatar} />
      <Text style={styles.viewerName}>{item.username}</Text>
    </View>
  );

  const topInset = insets.top;
  const bottomInset = insets.bottom;

  return (
    <>
      <Modal
        visible={visible}
        transparent
        animationType="fade"
        onRequestClose={onClose}
        statusBarTranslucent
      >
        <View style={styles.container}>
          {/* Background Image Container */}
          <View style={[styles.imageContainer, { paddingTop: topInset, paddingBottom: bottomInset }]}>
            {loading && (
              <View style={styles.loaderOverlay}>
                <ActivityIndicator size="large" color={COLORS.white} />
              </View>
            )}
            <Image
              source={{ uri: currentStory?.image }}
              style={styles.storyImage}
              contentFit="contain"
              onLoad={handleImageLoad}
              transition={200}
              resizeMode="contain"
            />
          </View>

          {/* Touch Zones - positioned to not overlap with header/footer */}
          <View style={[styles.touchZonesContainer, { paddingTop: topInset, paddingBottom: bottomInset }]} pointerEvents="box-none">
            <TouchableOpacity
              activeOpacity={1}
              onPress={handleTapLeft}
              style={styles.leftZone}
            />
            <TouchableOpacity
              activeOpacity={1}
              onPress={handleTapRight}
              style={styles.rightZone}
            />
            <TouchableOpacity
              activeOpacity={1}
              onPressIn={() => setIsPaused(true)}
              onPressOut={() => setIsPaused(false)}
              style={styles.centerZone}
            />
          </View>

          {/* Header Overlay */}
          <View style={[styles.headerOverlay, { paddingTop: topInset }]} pointerEvents="box-none">
            {renderProgressBars()}

            <View style={styles.header}>
              <View style={styles.userInfo}>
                <Image
                  source={{ uri: currentStory?.user?.profileImage }}
                  style={styles.avatar}
                />
                <Text style={styles.username}>
                  {currentStory?.user?.username || "User"}
                </Text>
              </View>

              <View style={styles.headerActions}>
                {isOwnStory && (
                  <TouchableOpacity
                    onPress={fetchViewers}
                    style={styles.headerBtn}
                    disabled={viewersLoading}
                  >
                    {viewersLoading ? (
                      <ActivityIndicator size="small" color={COLORS.white} />
                    ) : (
                      <Ionicons name="eye-outline" size={22} color={COLORS.white} />
                    )}
                  </TouchableOpacity>
                )}
                {isOwnStory && (
                  <TouchableOpacity onPress={handleDelete} style={styles.headerBtn}>
                    <Ionicons name="trash-outline" size={22} color={COLORS.white} />
                  </TouchableOpacity>
                )}
                <TouchableOpacity onPress={onClose} style={styles.headerBtn}>
                  <Ionicons name="close" size={26} color={COLORS.white} />
                </TouchableOpacity>
              </View>
            </View>
          </View>

          {/* Caption Overlay */}
          {currentStory?.caption ? (
            <View style={[styles.captionOverlay, { paddingBottom: bottomInset + 20 }]} pointerEvents="box-none">
              <View style={styles.captionContainer}>
                <Text style={styles.captionText}>{currentStory.caption}</Text>
              </View>
            </View>
          ) : null}
        </View>
      </Modal>

      {/* Viewers Modal */}
      <Modal
        visible={viewersVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setViewersVisible(false)}
      >
        <View style={styles.viewersBackdrop}>
          <View style={styles.viewersCard}>
            <View style={styles.viewersHeader}>
              <Text style={styles.viewersTitle}>
                Viewers ({viewCount})
              </Text>
              <TouchableOpacity
                onPress={() => setViewersVisible(false)}
                style={styles.viewersCloseBtn}
              >
                <Ionicons name="close" size={24} color={COLORS.textPrimary} />
              </TouchableOpacity>
            </View>
            {viewers.length === 0 ? (
              <View style={styles.viewersEmpty}>
                <Ionicons name="eye-off-outline" size={40} color={COLORS.textSecondary} />
                <Text style={styles.viewersEmptyText}>No one has viewed this story yet</Text>
              </View>
            ) : (
              <FlatList
                data={viewers}
                keyExtractor={(item) => item._id || item.id}
                renderItem={renderViewerItem}
                contentContainerStyle={styles.viewersList}
              />
            )}
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#000",
  },
  imageContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#000",
  },
  storyImage: {
    width: "100%",
    height: "100%",
  },
  loaderOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.5)",
    zIndex: 5,
  },
  touchZonesContainer: {
    ...StyleSheet.absoluteFillObject,
    flexDirection: "row",
    zIndex: 10,
  },
  leftZone: {
    flex: 1,
  },
  rightZone: {
    flex: 1,
  },
  centerZone: {
    position: "absolute",
    left: "30%",
    right: "30%",
    top: 0,
    bottom: 0,
  },
  headerOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    zIndex: 20,
  },
  progressBarsContainer: {
    flexDirection: "row",
    gap: 4,
    paddingHorizontal: 8,
    paddingBottom: 12,
  },
  progressBarBg: {
    flex: 1,
    height: 3,
    backgroundColor: "rgba(255,255,255,0.3)",
    borderRadius: 2,
    overflow: "hidden",
  },
  progressBarFill: {
    height: "100%",
    backgroundColor: COLORS.white,
    borderRadius: 2,
  },
  progressBarComplete: {
    width: "100%",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  userInfo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  avatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 2,
    borderColor: COLORS.white,
  },
  username: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: "700",
    textShadowColor: "rgba(0,0,0,0.5)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
  },
  headerBtn: {
    padding: 6,
  },
  captionOverlay: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    zIndex: 20,
  },
  captionContainer: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: "rgba(0,0,0,0.4)",
  },
  captionText: {
    color: COLORS.white,
    fontSize: 14,
    textAlign: "center",
    textShadowColor: "rgba(0,0,0,0.6)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  viewersBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.4)",
    justifyContent: "flex-end",
  },
  viewersCard: {
    backgroundColor: COLORS.cardBackground,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: "70%",
    minHeight: 300,
  },
  viewersHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  viewersTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: COLORS.textPrimary,
  },
  viewersCloseBtn: {
    padding: 4,
  },
  viewersList: {
    padding: 8,
  },
  viewerItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
    paddingHorizontal: 8,
    gap: 12,
  },
  viewerAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#f3f4f6",
  },
  viewerName: {
    fontSize: 15,
    fontWeight: "600",
    color: COLORS.textPrimary,
  },
  viewersEmpty: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 40,
    gap: 12,
  },
  viewersEmptyText: {
    fontSize: 14,
    color: COLORS.textSecondary,
    textAlign: "center",
  },
});

import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  Dimensions,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Platform,
  TextInput,
} from "react-native";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import { useEffect, useRef, useState, useCallback } from "react";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import COLORS from "../constants/colors";
import { useAuthStore } from "../store/authStore";
import { API_URL } from "../constants/api";

const STORY_DURATION = 5000;
const STORY_ASPECT = 9 / 16; // phone aspect ratio

// ------------------------------------------------------------------
// StoryViewer — IG/FB style: one user has N image segments.
// Props:
//   storyGroups: Array<{ user, stories: [{ _id, image, caption, isSeen, ... }] }>
//   initialGroupIndex: which user to start on
//   visible, onClose, onStoriesUpdated (optional callback when viewed/deleted)
// ------------------------------------------------------------------
export default function StoryViewer({
  storyGroups,
  initialGroupIndex = 0,
  visible,
  onClose,
  onStoriesUpdated,
}) {
  const { token, user: currentUser } = useAuthStore();
  const insets = useSafeAreaInsets();

  const [groupIndex, setGroupIndex] = useState(initialGroupIndex);
  const [segmentIndex, setSegmentIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [progress, setProgress] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [screenDim, setScreenDim] = useState(Dimensions.get("window"));
  const [replyText, setReplyText] = useState("");

  const timerRef = useRef(null);
  const startTimeRef = useRef(null);
  const onCloseRef = useRef(onClose);
  const groupsRef = useRef(storyGroups);

  // Keep screen dims in sync (especially important on web resize)
  useEffect(() => {
    const handler = () => setScreenDim(Dimensions.get("window"));
    Dimensions.addEventListener("change", handler);
    return () => {
      // Web uses "change", older RN uses "change" too; removeEventListener may not exist on web
      if (Dimensions.removeEventListener) {
        Dimensions.removeEventListener("change", handler);
      } else if (Dimensions.removeChangeListener) {
        Dimensions.removeChangeListener("change", handler);
      }
    };
  }, []);

  useEffect(() => { onCloseRef.current = onClose; }, [onClose]);
  useEffect(() => { groupsRef.current = storyGroups; }, [storyGroups]);

  useEffect(() => {
    if (visible) {
      setGroupIndex(initialGroupIndex);
      setSegmentIndex(0);
      setReplyText("");
    }
  }, [visible, initialGroupIndex]);

  const currentGroup = groupsRef.current[groupIndex];
  const currentSegment = currentGroup?.stories?.[segmentIndex];
  const isOwnStory =
    currentUser && currentGroup?.user?._id?.toString() === currentUser._id?.toString();
  const totalSegments = currentGroup?.stories.length || 0;
  const isLastSegment = segmentIndex === totalSegments - 1;
  const isLastGroup = groupIndex === groupsRef.current.length - 1;

  // ── Calculate phone-frame dimensions ──────────────────────────────
  // On mobile: full screen. On web: centered 9:16 phone-like frame.
  const isMobile = Platform.OS !== "web";
  const { width: W } = screenDim;

  // Frame width: mobile = full width; web = 38% of screen width, capped at 430px
  const frameWidth = isMobile ? W : Math.min(W * 0.38, 430);
  const frameHeight = Math.round(frameWidth / STORY_ASPECT);

  // ── Mark segment as viewed ──────────────────────────────────────
  const markAsViewed = useCallback(async () => {
    if (!currentSegment || isOwnStory) return;
    try {
      await fetch(`${API_URL}/stories/${currentSegment._id}/view`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
    } catch {
      // silent fail
    }
  }, [currentSegment, isOwnStory, token]);

  // ── Advance to next segment / group ──────────────────────────────
  const advance = useCallback(() => {
    const groups = groupsRef.current;

    if (segmentIndex < totalSegments - 1) {
      setSegmentIndex((prev) => prev + 1);
      return;
    }
    if (groupIndex < groups.length - 1) {
      setGroupIndex((prev) => prev + 1);
      setSegmentIndex(0);
      return;
    }

    clearInterval(timerRef.current);
    timerRef.current = null;
    setTimeout(() => onCloseRef.current(), 0);
  }, [segmentIndex, totalSegments, groupIndex]);

  // ── Go back to prev segment / group ─────────────────────────────
  const goBack = useCallback(() => {
    if (segmentIndex > 0) {
      setSegmentIndex((prev) => prev - 1);
      return;
    }
    if (groupIndex > 0) {
      const prevGroup = groupsRef.current[groupIndex - 1];
      setGroupIndex((prev) => prev - 1);
      setSegmentIndex((prevGroup?.stories.length || 1) - 1);
      return;
    }
    onClose();
  }, [segmentIndex, groupIndex]);

  // ── Delete current segment ──────────────────────────────────────
  const handleDeleteSegment = () => {
    if (!currentSegment) return;
    Alert.alert(
      "Delete Segment",
      "Remove this photo from your story?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              const res = await fetch(`${API_URL}/stories/${currentSegment._id}`, {
                method: "DELETE",
                headers: { Authorization: `Bearer ${token}` },
              });
              if (!res.ok) throw new Error();
              if (onStoriesUpdated) onStoriesUpdated();
              onClose();
            } catch {
              Alert.alert("Error", "Failed to delete segment");
            }
          },
        },
      ]
    );
  };

  // ── Timer logic ────────────────────────────────────────────────
  useEffect(() => {
    if (!visible || !currentSegment) return;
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
    return () => clearInterval(timerRef.current);
  }, [visible, currentSegment, isPaused]);

  useEffect(() => {
    markAsViewed();
  }, [currentSegment, isOwnStory]);

  // ── Progress bars — one per segment, grouped by user ───────────
  const renderProgressBars = () => (
    <View style={styles.progressBarsContainer}>
      {currentGroup?.stories?.map((_, idx) => (
        <View key={idx} style={styles.progressBarBg}>
          <View
            style={[
              styles.progressBarFill,
              idx < segmentIndex && styles.progressBarComplete,
              idx === segmentIndex && { width: `${progress * 100}%` },
            ]}
          />
        </View>
      ))}
    </View>
  );

  // ── Reply bar ───────────────────────────────────────────────────
  const renderReplyBar = () => (
    <>
      <TextInput
        style={styles.replyInput}
        placeholder="Trả lời..."
        placeholderTextColor="rgba(255,255,255,0.6)"
        value={replyText}
        onChangeText={setReplyText}
        maxLength={150}
      />
      {replyText.trim().length > 0 && (
        <TouchableOpacity style={styles.sendBtn}>
          <Ionicons name="paper-plane" size={22} color={COLORS.white} />
        </TouchableOpacity>
      )}
    </>
  );

  // ── Frame — used on web; on mobile it's just a pass-through ─────
  const renderFrame = (children, overlayStyle = {}) => (
    <View style={[styles.frame, { width: frameWidth, height: frameHeight }, overlayStyle]}>
      {children}
    </View>
  );

  // ──────────────────────────────────────────────────────────────────
  // MOBILE: full-screen, no frame needed
  // WEB: centered 9:16 phone-like frame with dark background
  // ──────────────────────────────────────────────────────────────────
  if (isMobile) {
    return (
      <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
        <View style={[styles.mobileContainer, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
          <View style={styles.mobileImageContainer}>
            {loading && (
              <View style={styles.loaderOverlay}>
                <ActivityIndicator size="large" color={COLORS.white} />
              </View>
            )}
            {currentSegment && (
              <Image
                source={{ uri: currentSegment.image }}
                style={styles.mobileImage}
                contentFit="cover"
                onLoad={() => setLoading(false)}
                transition={200}
              />
            )}
          </View>

          <View style={[styles.touchZonesContainer, { paddingTop: insets.top, paddingBottom: insets.bottom }]} pointerEvents="box-none">
            <TouchableOpacity activeOpacity={1} onPress={goBack} style={styles.leftZone} />
            <TouchableOpacity activeOpacity={1} onPress={advance} style={styles.rightZone} />
            <TouchableOpacity activeOpacity={1} onPressIn={() => setIsPaused(true)} onPressOut={() => setIsPaused(false)} style={styles.centerZone} />
          </View>

          <View style={[styles.headerOverlay, { paddingTop: insets.top }]} pointerEvents="box-none">
            {renderProgressBars()}
            <View style={styles.header}>
              <View style={styles.userInfo}>
                <Image source={{ uri: currentGroup?.user?.profileImage }} style={styles.avatar} />
                <Text style={styles.username}>{currentGroup?.user?.username || "User"}</Text>
              </View>
              <View style={styles.headerActions}>
                {isOwnStory && (
                  <TouchableOpacity onPress={handleDeleteSegment} style={styles.headerBtn}>
                    <Ionicons name="trash-outline" size={22} color={COLORS.white} />
                  </TouchableOpacity>
                )}
                <TouchableOpacity onPress={onClose} style={styles.headerBtn}>
                  <Ionicons name="close" size={26} color={COLORS.white} />
                </TouchableOpacity>
              </View>
            </View>
          </View>

          {currentSegment?.caption ? (
            <View style={[styles.captionOverlay, { paddingBottom: insets.bottom + 20 }]} pointerEvents="box-none">
              <View style={styles.captionContainer}>
                <Text style={styles.captionText}>{currentSegment.caption}</Text>
              </View>
            </View>
          ) : null}
        </View>
      </Modal>
    );
  }

  // ── WEB: centered phone-like frame ──────────────────────────────
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.webBackdrop}>
        {/* Close button outside frame */}
        <TouchableOpacity style={styles.webCloseBtn} onPress={onClose}>
          <Ionicons name="close" size={26} color={COLORS.white} />
        </TouchableOpacity>

        {/* Prev / Next arrows */}
        {!isLastGroup && (
          <TouchableOpacity style={styles.webNextBtn} onPress={advance} activeOpacity={0.7}>
            <Ionicons name="chevron-forward" size={30} color={COLORS.white} />
          </TouchableOpacity>
        )}
        {groupIndex > 0 && (
          <TouchableOpacity style={styles.webPrevBtn} onPress={goBack} activeOpacity={0.7}>
            <Ionicons name="chevron-back" size={30} color={COLORS.white} />
          </TouchableOpacity>
        )}

        {/* Story frame */}
        <View style={[styles.webFrame, { width: frameWidth, height: frameHeight }]}>
          {/* Image fills entire frame (background layer) */}
          <View style={[styles.webImageLayer, { width: frameWidth, height: frameHeight }]}>
            {loading && (
              <View style={styles.webLoader}>
                <ActivityIndicator size="large" color={COLORS.white} />
              </View>
            )}
            {currentSegment && (
              <Image
                source={{ uri: currentSegment.image }}
                style={{ width: frameWidth, height: frameHeight }}
                contentFit="cover"
                onLoad={() => setLoading(false)}
                transition={200}
              />
            )}
          </View>

          {/* Overlay layer: gradient top + bottom so text is readable */}
          <View style={[styles.webOverlayTop, { width: frameWidth }]} pointerEvents="box-none" />
          <View style={[styles.webOverlayBottom, { width: frameWidth }]} pointerEvents="box-none" />

          {/* Progress bars */}
          <View style={styles.webProgressWrapper}>{renderProgressBars()}</View>

          {/* Header */}
          <View style={[styles.webHeader, { width: frameWidth }]}>
            <View style={styles.userInfo}>
              <Image source={{ uri: currentGroup?.user?.profileImage }} style={styles.avatar} />
              <Text style={styles.username}>{currentGroup?.user?.username || "User"}</Text>
            </View>
            {isOwnStory && (
              <TouchableOpacity onPress={handleDeleteSegment} style={styles.headerBtn}>
                <Ionicons name="trash-outline" size={22} color={COLORS.white} />
              </TouchableOpacity>
            )}
          </View>

          {/* Caption */}
          {currentSegment?.caption ? (
            <View style={[styles.webCaption, { width: frameWidth }]}>
              <Text style={styles.captionText}>{currentSegment.caption}</Text>
            </View>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

// (see handleDeleteSegment defined inside the component above)

const styles = StyleSheet.create({
  // ── Mobile (full-screen) ──────────────────────────────────────────
  mobileContainer: { flex: 1, backgroundColor: "#000" },
  mobileImageContainer: { ...StyleSheet.absoluteFillObject },
  mobileImage: { width: "100%", height: "100%" },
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
  leftZone: { flex: 1 },
  rightZone: { flex: 1 },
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
    paddingTop: 10,
    paddingBottom: 12,
  },
  progressBarBg: {
    flex: 1,
    height: 3,
    backgroundColor: "rgba(255,255,255,0.3)",
    borderRadius: 2,
    overflow: "hidden",
  },
  progressBarFill: { height: "100%", backgroundColor: COLORS.white, borderRadius: 2 },
  progressBarComplete: { width: "100%" },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  userInfo: { flexDirection: "row", alignItems: "center", gap: 10 },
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
  headerActions: { flexDirection: "row", alignItems: "center", gap: 2 },
  headerBtn: { padding: 6 },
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

  // ── Web (centered phone-like frame) ──────────────────────────────
  webBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.92)",
    justifyContent: "center",
    alignItems: "center",
  },
  webCloseBtn: {
    position: "absolute",
    top: 20,
    right: 20,
    zIndex: 30,
    padding: 8,
    backgroundColor: "rgba(255,255,255,0.1)",
    borderRadius: 20,
  },
  webPrevBtn: {
    position: "absolute",
    left: "22%",
    top: "50%",
    transform: [{ translateY: -20 }],
    zIndex: 30,
    padding: 10,
    backgroundColor: "rgba(255,255,255,0.15)",
    borderRadius: 24,
  },
  webNextBtn: {
    position: "absolute",
    right: "22%",
    top: "50%",
    transform: [{ translateY: -20 }],
    zIndex: 30,
    padding: 10,
    backgroundColor: "rgba(255,255,255,0.15)",
    borderRadius: 24,
  },
  webFrame: {
    position: "relative",
    borderRadius: 16,
    overflow: "hidden",
    backgroundColor: "#000",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.6,
    shadowRadius: 20,
    elevation: 30,
    zIndex: 20,
  },
  webImageLayer: {
    position: "absolute",
    top: 0,
    left: 0,
    backgroundColor: "#000",
  },
  webLoader: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.6)",
    zIndex: 5,
  },
  // Gradient overlays to make text readable over image
  webOverlayTop: {
    position: "absolute",
    top: 0,
    left: 0,
    height: 160,
    backgroundColor: "rgba(0,0,0,0.35)",
    zIndex: 1,
  },
  webOverlayBottom: {
    position: "absolute",
    bottom: 0,
    left: 0,
    height: 140,
    backgroundColor: "rgba(0,0,0,0.4)",
    zIndex: 1,
  },
  webProgressWrapper: {
    position: "absolute",
    top: 10,
    left: 8,
    right: 8,
    zIndex: 5,
  },
  webHeader: {
    position: "absolute",
    top: 22,
    left: 0,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 12,
    zIndex: 5,
  },
  webCaption: {
    position: "absolute",
    bottom: 60,
    left: 0,
    paddingHorizontal: 14,
    paddingVertical: 8,
    zIndex: 5,
  },
  replyBar: {
    position: "absolute",
    bottom: 0,
    left: 0,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "rgba(255,255,255,0.15)",
    backgroundColor: "rgba(0,0,0,0.55)",
    zIndex: 5,
  },
  replyInput: {
    flex: 1,
    color: COLORS.white,
    fontSize: 14,
    paddingVertical: 6,
    paddingHorizontal: 10,
    backgroundColor: "rgba(255,255,255,0.08)",
    borderRadius: 20,
  },
  sendBtn: { padding: 4 },
});

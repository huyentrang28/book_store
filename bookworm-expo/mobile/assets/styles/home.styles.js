// styles/home.styles.js
import { StyleSheet, Dimensions, Platform } from "react-native";
import COLORS from "../../constants/colors";

const screenWidth = Dimensions.get("window").width;
const horizontalMargin = Platform.OS === "web" ? screenWidth * 0.2 : 12;
const isWeb = Platform.OS === "web";

const STORY_ITEM_W = isWeb ? 64 : 76;
const STORY_ITEM_H = isWeb ? 88 : 112;
const STORY_RING_W = isWeb ? 60 : 76;
const STORY_RING_H = isWeb ? 84 : 108;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: COLORS.background,
  },
  listContainer: {
    paddingHorizontal: horizontalMargin,
    paddingTop: 16,
    paddingBottom: 80,
  },
  header: {
    marginBottom: 20,
    alignItems: "center",
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: COLORS.textPrimary,
  },
  storiesSection: {
    marginBottom: 16,
  },
  storiesHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  storiesList: {
    paddingBottom: 14,
    gap: 10,
  },
  storyItem: {
    width: STORY_ITEM_W,
    alignItems: "center",
    marginRight: 10,
  },
  storyRing: {
    width: STORY_RING_W,
    height: STORY_RING_H,
    borderRadius: 14,
    padding: 2,
    marginTop: 2,
  },
  storyRingSeen: {
    borderWidth: 2,
    borderColor: COLORS.border,
  },
  storyRingUnseen: {
    borderWidth: 2,
    borderColor: COLORS.primary,
  },
  storyAvatar: {
    width: isWeb ? 22 : 28,
    height: isWeb ? 22 : 28,
    borderRadius: isWeb ? 11 : 14,
    position: "absolute",
    zIndex: 2,
    top: isWeb ? 2 : 4,
    right: isWeb ? 0 : 2,
    borderWidth: 2,
    borderColor: COLORS.cardBackground,
  },
  storyImage: {
    width: STORY_RING_W - 4,
    height: STORY_RING_H - 4,
    borderRadius: 12,
    backgroundColor: "#f3f4f6",
    overflow: "hidden",
  },
  storyUsername: {
    marginTop: 6,
    fontSize: 12,
    color: COLORS.textPrimary,
    width: "100%",
    textAlign: "center",
  },
  addStoryButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.primary,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 14,
    gap: 4,
  },
  addStoryText: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: "600",
  },
  storyModalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "center",
    paddingHorizontal: 20,
  },
  storyModalCard: {
    backgroundColor: COLORS.cardBackground,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  storyModalTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: COLORS.textPrimary,
    marginBottom: 12,
    textAlign: "center",
  },
  storyPickButton: {
    width: "100%",
    height: 220,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: "#f3f4f6",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    marginBottom: 12,
  },
  storyPickButtonText: {
    color: COLORS.textSecondary,
  },
  storyPreviewImage: {
    width: "100%",
    height: "100%",
  },
  storyCaptionInput: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: COLORS.textPrimary,
    marginBottom: 12,
  },
  storyModalActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 10,
  },
  storyActionButton: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    minWidth: 84,
    alignItems: "center",
  },
  storyCancelButton: {
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  storyCancelText: {
    color: COLORS.textPrimary,
    fontWeight: "600",
  },
  storyPostText: {
    color: COLORS.white,
    fontWeight: "600",
  },
  headerTitle: {
    fontSize: 24,
    fontFamily: "JetBrainsMono-Medium",
    letterSpacing: 0.5,
    color: COLORS.primary,
    marginBottom: 8,
  },
  headerSubtitle: {
    fontSize: 14,
    color: COLORS.textSecondary,
    textAlign: "center",
  },

  // ── IG-style post feed ──────────────────────────────────────────
  postCard: {
    backgroundColor: COLORS.cardBackground,
    marginBottom: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.border,
    paddingBottom: 8,
  },
  postHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 12,
  },
  postUserInfo: {
    flexDirection: "row",
    alignItems: "center",
  },
  postAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    marginRight: 10,
  },
  postUsername: {
    fontSize: 15,
    fontWeight: "700",
    color: COLORS.textPrimary,
  },
  postBookTitle: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 1,
  },
  postTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  ratingCount: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.textPrimary,
  },
  postImageContainer: {
    width: "100%",
    aspectRatio: 4 / 5,
    backgroundColor: "#f3f4f6",
    overflow: "hidden",
  },
  postImage: {
    width: "100%",
    height: "100%",
  },
  postActions: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 4,
  },
  postActionBtn: {
    padding: 6,
  },
  postActionWithCount: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  postActionCount: {
    fontSize: 14,
    fontWeight: "600",
    color: COLORS.textPrimary,
    marginTop: 1,
  },
  postDate: {
    fontSize: 11,
    color: COLORS.textSecondary,
  },
  postCaption: {
    flexDirection: "row",
    flexWrap: "wrap",
    fontSize: 14,
    color: COLORS.textPrimary,
    paddingHorizontal: 12,
    lineHeight: 20,
    marginBottom: 6,
  },
  postCaptionUsername: {
    fontWeight: "700",
  },
  commentInputRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingBottom: 10,
    gap: 8,
  },
  commentInput: {
    flex: 1,
    backgroundColor: "#f0f0f0",
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
    fontSize: 14,
    color: COLORS.textPrimary,
  },
  commentSendBtn: {
    padding: 6,
  },

  // ── Legacy card (fallback) ─────────────────────────────────────
  bookCard: {
    backgroundColor: COLORS.cardBackground,
    borderRadius: 16,
    marginBottom: 20,
    padding: 16,
    shadowColor: COLORS.black,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: "hidden",
  },
  bookHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
    gap: 12,
  },
  userInfo: {
    flexDirection: "row",
    alignItems: "center",
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    marginRight: 10,
  },
  username: {
    fontSize: 15,
    fontWeight: "600",
    color: COLORS.textPrimary,
  },
  bookImageContainer: {
    width: "100%",
    aspectRatio: 16 / 9, // Modern widescreen aspect ratio for book covers
    borderRadius: 12,
    overflow: "hidden",
    marginBottom: 16,
    backgroundColor: "#f3f4f6",
    shadowColor: COLORS.black,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 5,
  },
  bookImage: {
    width: "100%",
    height: "100%",
  },
  bookDetails: {
    padding: 4,
  },
  bookTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: COLORS.textPrimary,
    marginBottom: 8,
    lineHeight: 26,
  },
  caption: {
    fontSize: 15,
    color: COLORS.textDark,
    marginBottom: 10,
    lineHeight: 22,
    letterSpacing: 0.2,
  },
  date: {
    fontSize: 12,
    color: COLORS.textSecondary,
    fontStyle: "italic",
    marginBottom: 12,
  },
  actionBar: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 8,
    marginBottom: 4,
  },
  likeButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 4,
  },
  likeCount: {
    fontSize: 14,
    color: COLORS.textSecondary,
    fontWeight: "500",
  },
  likeCountActive: {
    color: "#e91e63",
  },
  emptyContainer: {
    alignItems: "center",
    justifyContent: "center",
    padding: 40,
    marginTop: 40,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: "600",
    color: COLORS.textPrimary,
    marginTop: 16,
    marginBottom: 8,
  },
  emptySubtext: {
    fontSize: 14,
    color: COLORS.textSecondary,
    textAlign: "center",
  },
  footerLoader: {
    marginVertical: 20,
  },
  followButton: {
    backgroundColor: COLORS.primary,
    paddingVertical: 6,
    paddingHorizontal: 16,
    borderRadius: 16,
    minWidth: 80,
    alignItems: "center",
    justifyContent: "center",
  },
  followingButton: {
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  followButtonText: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: "600",
  },
  followingButtonText: {
    color: COLORS.textPrimary,
  },
  postHeaderRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  moreButton: {
    padding: 6,
  },
  moreMenu: {
    backgroundColor: COLORS.cardBackground,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.border,
    paddingVertical: 4,
    paddingHorizontal: 12,
  },
  moreMenuItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 10,
  },
  moreMenuText: {
    fontSize: 14,
    fontWeight: "500",
  },
  reportSubtitle: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginBottom: 16,
    textAlign: "center",
  },
  reportReasonsList: {
    maxHeight: 300,
    marginBottom: 16,
  },
  reportReasonItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.border,
  },
  reportReasonSelected: {
    backgroundColor: "#f0f8ff",
  },
  reportReasonText: {
    fontSize: 15,
    color: COLORS.textPrimary,
  },
  reportReasonTextSelected: {
    color: COLORS.primary,
    fontWeight: "600",
  },
});

export default styles;

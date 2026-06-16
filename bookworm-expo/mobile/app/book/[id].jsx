import { useEffect, useState, useCallback } from "react";
import { useLocalSearchParams, useRouter, Stack } from "expo-router";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import { useAuthStore } from "../../store/authStore";
import COLORS from "../../constants/colors";
import Loader from "../../components/Loader";
import { API_URL } from "../../constants/api";
import { formatPublishDate } from "../../lib/utils";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  StyleSheet,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  Alert,
  Modal,
} from "react-native";

export default function BookDetail() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const { token, user: currentUser } = useAuthStore();

  const [book, setBook] = useState(null);
  const [loading, setLoading] = useState(true);
  const [liking, setLiking] = useState(false);
  const [comments, setComments] = useState([]);
  const [commentPage, setCommentPage] = useState(1);
  const [hasMoreComments, setHasMoreComments] = useState(true);
  const [loadingComments, setLoadingComments] = useState(false);
  const [newComment, setNewComment] = useState("");
  const [postingComment, setPostingComment] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportReason, setReportReason] = useState("");
  const [reportDescription, setReportDescription] = useState("");
  const [submittingReport, setSubmittingReport] = useState(false);

  const fetchBook = useCallback(async () => {
    if (!id || !token) return;
    try {
      const res = await fetch(`${API_URL}/books/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok) {
        setBook(data);
      }
    } catch (error) {
      console.error("Error fetching book:", error);
    } finally {
      setLoading(false);
    }
  }, [id, token]);

  const fetchComments = useCallback(async (pageNum = 1) => {
    if (!id || !token) return;
    if (pageNum === 1) setLoadingComments(true);

    try {
      const res = await fetch(`${API_URL}/books/${id}/comments?page=${pageNum}&limit=20`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok) {
        if (pageNum === 1) {
          setComments(data.comments || []);
        } else {
          setComments((prev) => [...prev, ...(data.comments || [])]);
        }
        setHasMoreComments(pageNum < data.totalPages);
        setCommentPage(pageNum);
      }
    } catch (error) {
      console.error("Error fetching comments:", error);
    } finally {
      setLoadingComments(false);
    }
  }, [id, token]);

  useEffect(() => {
    fetchBook();
    fetchComments(1);
  }, [fetchBook, fetchComments]);

  const handleLike = async () => {
    if (!token || liking) return;
    const wasLiked = book.isLiked;

    setLiking(true);
    setBook((prev) => ({
      ...prev,
      isLiked: !wasLiked,
      likesCount: wasLiked ? Math.max(0, prev.likesCount - 1) : prev.likesCount + 1,
    }));

    try {
      const res = await fetch(`${API_URL}/books/${id}/like`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok) {
        setBook((prev) => ({
          ...prev,
          isLiked: data.isLiked,
          likesCount: data.likesCount,
        }));
      }
    } catch (error) {
      setBook((prev) => ({
        ...prev,
        isLiked: wasLiked,
        likesCount: wasLiked ? prev.likesCount + 1 : Math.max(0, prev.likesCount - 1),
      }));
    } finally {
      setLiking(false);
    }
  };

  const handlePostComment = async () => {
    if (!newComment.trim() || postingComment) return;

    setPostingComment(true);
    try {
      const res = await fetch(`${API_URL}/books/${id}/comments`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ text: newComment.trim() }),
      });
      const data = await res.json();
      if (res.ok) {
        setComments((prev) => [data, ...prev]);
        setBook((prev) => ({
          ...prev,
          commentsCount: (prev.commentsCount || 0) + 1,
        }));
        setNewComment("");
      } else {
        Alert.alert("Error", data.message || "Failed to post comment");
      }
    } catch (error) {
      Alert.alert("Error", "Failed to post comment");
    } finally {
      setPostingComment(false);
    }
  };

  const loadMoreComments = () => {
    if (hasMoreComments && !loadingComments) {
      fetchComments(commentPage + 1);
    }
  };

  const handleReport = async () => {
    if (!reportReason) {
      Alert.alert("Lỗi", "Vui lòng chọn lý do báo cáo");
      return;
    }

    setSubmittingReport(true);
    try {
      const res = await fetch(`${API_URL}/admin/reports`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          targetType: "book",
          targetId: id,
          reason: reportReason,
          description: reportDescription,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        Alert.alert("Thành công", "Cảm ơn bạn đã báo cáo. Chúng tôi sẽ xem xét sớm.");
        setShowReportModal(false);
        setReportReason("");
        setReportDescription("");
      } else {
        Alert.alert("Lỗi", data.message || "Không thể gửi báo cáo");
      }
    } catch (error) {
      Alert.alert("Lỗi", "Không thể kết nối server");
    } finally {
      setSubmittingReport(false);
    }
  };

  if (loading) return <Loader />;

  if (!book) {
    return (
      <View style={styles.errorContainer}>
        <Ionicons name="alert-circle" size={60} color={COLORS.textSecondary} />
        <Text style={styles.errorText}>Book not found</Text>
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
          <Text style={styles.backButtonText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const userId = book.user?._id || book.user;
  const isOwnPost = currentUser && String(userId) === String(currentUser._id);

  return (
    <>
      <Stack.Screen
        options={{
          headerShown: false,
        }}
      />
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={0}
      >
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.headerBack}>
            <Ionicons name="arrow-back" size={24} color={COLORS.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Post</Text>
          {!isOwnPost && (
            <TouchableOpacity onPress={() => setShowReportModal(true)} style={styles.headerRight}>
              <Ionicons name="flag-outline" size={24} color={COLORS.textSecondary} />
            </TouchableOpacity>
          )}
        </View>

        <ScrollView
          style={styles.scrollView}
          showsVerticalScrollIndicator={false}
          onScroll={({ nativeEvent }) => {
            const { layoutMeasurement, contentOffset, contentSize } = nativeEvent;
            if (layoutMeasurement.height + contentOffset.y >= contentSize.height - 100) {
              loadMoreComments();
            }
          }}
          scrollEventThrottle={400}
        >
          {/* User info */}
          <View style={styles.postHeader}>
            <TouchableOpacity
              style={styles.userInfo}
              onPress={() => userId && router.push(`/user/${userId}`)}
            >
              <Image
                source={{ uri: book.user?.profileImage }}
                style={styles.avatar}
              />
              <View>
                <Text style={styles.username}>{book.user?.username || "User"}</Text>
                <Text style={styles.date}>{formatPublishDate(book.createdAt)}</Text>
              </View>
            </TouchableOpacity>
          </View>

          {/* Book image */}
          <View style={styles.imageContainer}>
            <Image
              source={typeof book.image === "string" ? { uri: book.image } : book.image}
              style={styles.bookImage}
              contentFit="cover"
              transition={200}
            />
          </View>

          {/* Title & Rating */}
          <View style={styles.titleRow}>
            <Text style={styles.bookTitle}>{book.title}</Text>
            <View style={styles.ratingContainer}>
              <Ionicons name="star" size={18} color="#f4b400" />
              <Text style={styles.rating}>{book.rating}/5</Text>
            </View>
          </View>

          {/* Caption */}
          {book.caption ? (
            <View style={styles.captionContainer}>
              <Text style={styles.caption}>{book.caption}</Text>
            </View>
          ) : null}

          {/* Actions */}
          <View style={styles.actions}>
            <TouchableOpacity style={styles.actionBtn} onPress={handleLike} disabled={liking}>
              {liking ? (
                <ActivityIndicator size="small" color={COLORS.primary} />
              ) : (
                <View style={styles.actionWithCount}>
                  <Ionicons
                    name={book.isLiked ? "heart" : "heart-outline"}
                    size={28}
                    color={book.isLiked ? "#e91e63" : COLORS.textPrimary}
                  />
                  {book.likesCount > 0 && (
                    <Text style={[styles.actionCount, book.isLiked && { color: "#e91e63" }]}>
                      {book.likesCount}
                    </Text>
                  )}
                </View>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.actionBtn}
              onPress={() => {}}
            >
              <View style={styles.actionWithCount}>
                <Ionicons
                  name="chatbubble-outline"
                  size={26}
                  color={COLORS.textPrimary}
                />
                {book.commentsCount > 0 && (
                  <Text style={styles.actionCount}>{book.commentsCount}</Text>
                )}
              </View>
            </TouchableOpacity>
          </View>

          {/* Comments section */}
          <View style={styles.commentsSection}>
            <Text style={styles.commentsTitle}>Comments</Text>

            {loadingComments && comments.length === 0 ? (
              <ActivityIndicator style={styles.commentLoader} color={COLORS.primary} />
            ) : comments.length === 0 ? (
              <Text style={styles.noComments}>No comments yet. Be the first!</Text>
            ) : (
              comments.map((comment) => (
                <View key={comment._id} style={styles.commentItem}>
                  <TouchableOpacity
                    onPress={() =>
                      router.push(`/user/${comment.user?._id || comment.user}`)
                    }
                  >
                    <Image
                      source={{ uri: comment.user?.profileImage }}
                      style={styles.commentAvatar}
                    />
                  </TouchableOpacity>
                  <View style={styles.commentContent}>
                    <View style={styles.commentBubble}>
                      <Text style={styles.commentUsername}>
                        {comment.user?.username || "User"}
                      </Text>
                      <Text style={styles.commentText}>{comment.text}</Text>
                    </View>
                    <Text style={styles.commentTime}>
                      {formatPublishDate(comment.createdAt)}
                    </Text>
                  </View>
                </View>
              ))
            )}

            {hasMoreComments && comments.length > 0 && (
              <TouchableOpacity style={styles.loadMoreBtn} onPress={loadMoreComments}>
                {loadingComments ? (
                  <ActivityIndicator size="small" color={COLORS.primary} />
                ) : (
                  <Text style={styles.loadMoreText}>Load more comments</Text>
                )}
              </TouchableOpacity>
            )}
          </View>
        </ScrollView>

        {/* Comment input */}
        <View style={styles.inputContainer}>
          <TextInput
            style={styles.input}
            placeholder="Add a comment..."
            placeholderTextColor={COLORS.textSecondary}
            value={newComment}
            onChangeText={setNewComment}
            multiline
            maxLength={500}
          />
          <TouchableOpacity
            style={[styles.postBtn, !newComment.trim() && styles.postBtnDisabled]}
            onPress={handlePostComment}
            disabled={!newComment.trim() || postingComment}
          >
            {postingComment ? (
              <ActivityIndicator size="small" color={COLORS.white} />
            ) : (
              <Ionicons name="send" size={20} color={COLORS.white} />
            )}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>

      {/* Report Modal */}
      <Modal
        visible={showReportModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowReportModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Báo cáo vi phạm</Text>
              <TouchableOpacity onPress={() => setShowReportModal(false)}>
                <Ionicons name="close" size={24} color={COLORS.textPrimary} />
              </TouchableOpacity>
            </View>

            <Text style={styles.modalLabel}>Lý do báo cáo</Text>
            <View style={styles.reasonContainer}>
              {["spam", "harassment", "inappropriate", "fake", "other"].map((reason) => (
                <TouchableOpacity
                  key={reason}
                  style={[styles.reasonBtn, reportReason === reason && styles.reasonBtnActive]}
                  onPress={() => setReportReason(reason)}
                >
                  <Text style={[styles.reasonText, reportReason === reason && styles.reasonTextActive]}>
                    {reason === "spam" ? "Spam" :
                     reason === "harassment" ? "Quấy rối" :
                     reason === "inappropriate" ? "Nội dung không phù hợp" :
                     reason === "fake" ? "Tài khoản giả" : "Khác"}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.modalLabel}>Mô tả (tùy chọn)</Text>
            <TextInput
              style={styles.descriptionInput}
              placeholder="Mô tả chi tiết..."
              placeholderTextColor={COLORS.textSecondary}
              value={reportDescription}
              onChangeText={setReportDescription}
              multiline
              numberOfLines={4}
              maxLength={500}
            />

            <TouchableOpacity
              style={[styles.submitBtn, submittingReport && styles.submitBtnDisabled]}
              onPress={handleReport}
              disabled={submittingReport}
            >
              {submittingReport ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Text style={styles.submitBtnText}>Gửi báo cáo</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    backgroundColor: COLORS.cardBackground,
    paddingTop: 48,
  },
  headerBack: {
    padding: 4,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: COLORS.textPrimary,
  },
  headerRight: {
    width: 32,
    alignItems: "flex-end",
  },
  scrollView: {
    flex: 1,
  },
  postHeader: {
    padding: 16,
  },
  userInfo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.border,
  },
  username: {
    fontSize: 16,
    fontWeight: "600",
    color: COLORS.textPrimary,
  },
  date: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  imageContainer: {
    width: "100%",
    aspectRatio: 1,
    backgroundColor: COLORS.border,
  },
  bookImage: {
    width: "100%",
    height: "100%",
  },
  titleRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  bookTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: COLORS.textPrimary,
    flex: 1,
  },
  ratingContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  rating: {
    fontSize: 16,
    fontWeight: "600",
    color: COLORS.textPrimary,
  },
  captionContainer: {
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  caption: {
    fontSize: 15,
    lineHeight: 22,
    color: COLORS.textPrimary,
  },
  actions: {
    flexDirection: "row",
    paddingHorizontal: 12,
    paddingVertical: 12,
    gap: 8,
  },
  actionBtn: {
    padding: 8,
  },
  actionWithCount: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  actionCount: {
    fontSize: 15,
    fontWeight: "600",
    color: COLORS.textPrimary,
  },
  commentsSection: {
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  commentsTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: COLORS.textPrimary,
    marginBottom: 16,
  },
  commentLoader: {
    paddingVertical: 20,
  },
  noComments: {
    fontSize: 14,
    color: COLORS.textSecondary,
    textAlign: "center",
    paddingVertical: 20,
  },
  commentItem: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 16,
  },
  commentAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.border,
  },
  commentContent: {
    flex: 1,
  },
  commentBubble: {
    backgroundColor: COLORS.cardBackground,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  commentUsername: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.textPrimary,
    marginBottom: 2,
  },
  commentText: {
    fontSize: 14,
    color: COLORS.textPrimary,
    lineHeight: 20,
  },
  commentTime: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 4,
    marginLeft: 4,
  },
  loadMoreBtn: {
    alignItems: "center",
    paddingVertical: 12,
  },
  loadMoreText: {
    fontSize: 14,
    color: COLORS.primary,
    fontWeight: "600",
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "flex-end",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    backgroundColor: COLORS.cardBackground,
    gap: 12,
  },
  input: {
    flex: 1,
    minHeight: 40,
    maxHeight: 100,
    backgroundColor: COLORS.background,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 15,
    color: COLORS.textPrimary,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  postBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  postBtnDisabled: {
    backgroundColor: COLORS.textSecondary,
  },
  errorContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.background,
    gap: 16,
  },
  errorText: {
    fontSize: 18,
    fontWeight: "600",
    color: COLORS.textSecondary,
  },
  backButton: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  backButtonText: {
    color: COLORS.white,
    fontWeight: "600",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "flex-end",
  },
  modalContent: {
    backgroundColor: COLORS.cardBackground,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    maxHeight: "80%",
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: COLORS.textPrimary,
  },
  modalLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: COLORS.textPrimary,
    marginBottom: 10,
  },
  reasonContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 20,
  },
  reasonBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  reasonBtnActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  reasonText: {
    fontSize: 13,
    color: COLORS.textPrimary,
  },
  reasonTextActive: {
    color: "#fff",
  },
  descriptionInput: {
    backgroundColor: COLORS.background,
    borderRadius: 12,
    padding: 12,
    fontSize: 14,
    color: COLORS.textPrimary,
    minHeight: 100,
    textAlignVertical: "top",
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 20,
  },
  submitBtn: {
    backgroundColor: "#e74c3c",
    borderRadius: 12,
    padding: 14,
    alignItems: "center",
  },
  submitBtnDisabled: {
    opacity: 0.6,
  },
  submitBtnText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "600",
  },
});

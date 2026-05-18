import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
  Alert,
  Platform,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useAuthStore } from "../store/authStore";
import { API_URL } from "../constants/api";
import COLORS from "../constants/colors";
import { formatPublishDate } from "../lib/utils";
import styles from "../assets/styles/comment.styles";

export default function CommentSection({ bookId, initialCommentsCount = 0 }) {
  const { token, user } = useAuthStore();
  const [comments, setComments] = useState([]);
  const [commentText, setCommentText] = useState("");
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [showComments, setShowComments] = useState(false);
  const [commentsCount, setCommentsCount] = useState(initialCommentsCount);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [editingCommentId, setEditingCommentId] = useState(null);
  const [editText, setEditText] = useState("");
  const [updatingCommentId, setUpdatingCommentId] = useState(null);

  useEffect(() => {
    // Update commentsCount when initialCommentsCount changes (from parent)
    setCommentsCount(initialCommentsCount);
  }, [initialCommentsCount]);

  useEffect(() => {
    if (showComments && comments.length === 0) {
      fetchComments();
    }
  }, [showComments]);

  const fetchComments = async (pageNum = 1) => {
    try {
      setLoading(true);
      const response = await fetch(
        `${API_URL}/books/${bookId}/comments?page=${pageNum}&limit=10`,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Failed to fetch comments");

      if (pageNum === 1) {
        setComments(data.comments || []);
      } else {
        setComments((prev) => [...prev, ...(data.comments || [])]);
      }

      setCommentsCount(data.totalComments || 0);
      setHasMore(pageNum < data.totalPages);
      setPage(pageNum);
    } catch (error) {
      console.error("Error fetching comments:", error);
      if (Platform.OS === "web") {
        alert("Failed to load comments");
      } else {
        Alert.alert("Error", "Failed to load comments");
      }
    } finally {
      setLoading(false);
    }
  };

  // Gui comment moi len server va cap nhat danh sach comment
  const handleSubmitComment = async () => {
    if (!commentText.trim()) {
      if (Platform.OS === "web") {
        alert("Please enter a comment");
      } else {
        Alert.alert("Error", "Please enter a comment");
      }
      return;
    }

    try {
      setSubmitting(true);
      const response = await fetch(`${API_URL}/books/${bookId}/comments`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ text: commentText.trim() }),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Failed to post comment");

      // Add new comment to the top of the list
      setComments((prev) => [data, ...prev]);
      setCommentsCount((prev) => prev + 1);
      setCommentText("");
    } catch (error) {
      console.error("Error posting comment:", error);
      if (Platform.OS === "web") {
        alert("Failed to post comment");
      } else {
        Alert.alert("Error", "Failed to post comment");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteComment = async (commentId) => {
    if (Platform.OS === "web") {
      if (!window.confirm("Are you sure you want to delete this comment?")) {
        return;
      }
    } else {
      // For mobile, we'll show alert but proceed immediately if confirmed
      // Note: Alert.alert doesn't return a promise, so we handle it differently
      Alert.alert(
        "Delete Comment",
        "Are you sure you want to delete this comment?",
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Delete",
            style: "destructive",
            onPress: () => performDelete(commentId),
          },
        ]
      );
      return;
    }

    // Web: proceed with delete
    performDelete(commentId);
  };

  // Xoa comment - chi nguoi tao comment moi co quyen
  const performDelete = async (commentId) => {
    try {
      const response = await fetch(`${API_URL}/books/comments/${commentId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.message || "Failed to delete comment");
      }

      setComments((prev) => prev.filter((c) => c._id !== commentId));
      setCommentsCount((prev) => Math.max(0, prev - 1));
    } catch (error) {
      console.error("Error deleting comment:", error);
      if (Platform.OS === "web") {
        alert("Failed to delete comment");
      } else {
        Alert.alert("Error", "Failed to delete comment");
      }
    }
  };

  // Bat dau chinh sua comment - hien thi input edit
  const handleEditComment = (comment) => {
    setEditingCommentId(comment._id);
    setEditText(comment.text);
  };

  // Huy chinh sua comment
  const handleCancelEdit = () => {
    setEditingCommentId(null);
    setEditText("");
  };

  // Cap nhat comment da chinh sua len server
  const handleUpdateComment = async (commentId) => {
    if (!editText.trim()) {
      if (Platform.OS === "web") {
        alert("Please enter a comment");
      } else {
        Alert.alert("Error", "Please enter a comment");
      }
      return;
    }

    try {
      setUpdatingCommentId(commentId);

      const response = await fetch(`${API_URL}/books/comments/${commentId}`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ text: editText.trim() }),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Failed to update comment");

      // Update comment in the list
      setComments((prev) =>
        prev.map((c) => (c._id === commentId ? data : c))
      );

      setEditingCommentId(null);
      setEditText("");
    } catch (error) {
      console.error("Error updating comment:", error);
      if (Platform.OS === "web") {
        alert("Failed to update comment");
      } else {
        Alert.alert("Error", "Failed to update comment");
      }
    } finally {
      setUpdatingCommentId(null);
    }
  };

  const renderComment = ({ item }) => {
    const itemUserId = item.user?._id || item.user?.id || item.user;
    const currentUserId = user?._id || user?.id || user;
    
    const isOwner = itemUserId && currentUserId && (
      itemUserId.toString() === currentUserId.toString() ||
      String(itemUserId) === String(currentUserId)
    );

    const isEditing = editingCommentId === item._id;
    const isUpdating = updatingCommentId === item._id;

    const avatarUri = item.user?.profileImage || "https://ui-avatars.com/api/?name=" + encodeURIComponent(item.user?.username || "User") + "&size=40&background=random";

    return (
      <View style={styles.commentItem}>
        <Image
          source={{ uri: avatarUri }}
          style={styles.commentAvatar}
          contentFit="cover"
        />
        <View style={styles.commentContent}>
          <View style={styles.commentHeader}>
            <Text style={styles.commentUsername}>{item.user?.username || "Unknown"}</Text>
            {isOwner && !isEditing && (
              <View style={styles.commentActions}>
                <TouchableOpacity
                  onPress={() => handleEditComment(item)}
                  style={styles.editCommentButton}
                  activeOpacity={0.7}
                >
                  <Ionicons name="create-outline" size={18} color={COLORS.primary} />
                  <Text style={styles.editCommentButtonText}>Edit</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => handleDeleteComment(item._id)}
                  style={styles.deleteCommentButton}
                  activeOpacity={0.7}
                >
                  <Ionicons name="trash-outline" size={18} color="#f44336" />
                  <Text style={styles.deleteCommentButtonText}>Delete</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
          
          {isEditing ? (
            <View style={styles.editCommentContainer}>
              <TextInput
                style={styles.editCommentInput}
                value={editText}
                onChangeText={setEditText}
                placeholder="Edit your comment..."
                placeholderTextColor={COLORS.placeholderText}
                multiline
                maxLength={500}
                autoFocus
              />
              <View style={styles.editCommentActions}>
                <TouchableOpacity
                  onPress={handleCancelEdit}
                  style={styles.cancelEditButton}
                  disabled={isUpdating}
                >
                  <Text style={styles.cancelEditText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => handleUpdateComment(item._id)}
                  style={[
                    styles.saveEditButton,
                    (isUpdating || !editText.trim()) && styles.saveEditButtonDisabled,
                  ]}
                  disabled={isUpdating || !editText.trim()}
                >
                  {isUpdating ? (
                    <ActivityIndicator size="small" color={COLORS.white} />
                  ) : (
                    <Text style={styles.saveEditText}>Save</Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <>
              <Text style={styles.commentText}>{item.text}</Text>
              <Text style={styles.commentDate}>{formatPublishDate(item.createdAt)}</Text>
            </>
          )}
        </View>
      </View>
    );
  };

  return (
    <View style={styles.commentSection}>
      <View style={styles.commentInputContainer}>
        <TextInput
          style={styles.commentInput}
          placeholder="Write a comment..."
          placeholderTextColor={COLORS.placeholderText}
          value={commentText}
          onChangeText={setCommentText}
          multiline
          maxLength={500}
        />
        <TouchableOpacity
          onPress={handleSubmitComment}
          disabled={submitting || !commentText.trim()}
          style={[
            styles.commentSubmitButton,
            (!commentText.trim() || submitting) && styles.commentSubmitButtonDisabled,
          ]}
        >
          {submitting ? (
            <ActivityIndicator size="small" color={COLORS.white} />
          ) : (
            <Ionicons name="send" size={18} color={COLORS.white} />
          )}
        </TouchableOpacity>
      </View>

      <TouchableOpacity
        onPress={() => setShowComments(!showComments)}
        style={styles.toggleCommentsButton}
      >
        <Ionicons
          name={showComments ? "chevron-up" : "chevron-down"}
          size={18}
          color={COLORS.primary}
        />
        <Text style={styles.toggleCommentsText}>
          {showComments ? "Hide" : "Show"} Comments ({commentsCount})
        </Text>
      </TouchableOpacity>

      {showComments && (
        <View style={styles.commentsListContainer}>
          {loading && comments.length === 0 ? (
            <ActivityIndicator size="small" color={COLORS.primary} style={styles.loader} />
          ) : comments.length === 0 ? (
            <Text style={styles.noCommentsText}>No comments yet. Be the first to comment!</Text>
          ) : (
            <FlatList
              data={comments}
              renderItem={renderComment}
              keyExtractor={(item) => item._id}
              scrollEnabled={false}
              onEndReached={() => {
                if (hasMore && !loading) {
                  fetchComments(page + 1);
                }
              }}
              ListFooterComponent={
                hasMore ? (
                  <ActivityIndicator size="small" color={COLORS.primary} style={styles.loader} />
                ) : null
              }
            />
          )}
        </View>
      )}
    </View>
  );
}


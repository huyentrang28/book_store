import {
  View,
  Text,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
  RefreshControl,
  Alert,
  Platform,
  TextInput,
  Modal,
  ScrollView,
} from "react-native";
import { useAuthStore } from "../../store/authStore";

import { Image } from "expo-image";
import { useEffect, useState, useCallback } from "react";
import { useRouter } from "expo-router";

import styles from "../../assets/styles/home.styles";
import { API_URL } from "../../constants/api";
import { Ionicons } from "@expo/vector-icons";
import { formatPublishDate } from "../../lib/utils";
import COLORS from "../../constants/colors";
import Loader from "../../components/Loader";
import CommentSection from "../../components/CommentSection";
import StoryViewer from "../../components/StoryViewer";
import * as ImagePicker from "expo-image-picker";
import * as ImageManipulator from "expo-image-manipulator";

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export default function Home() {
  const { token, user: currentUser } = useAuthStore();
  const router = useRouter();
  const [books, setBooks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [likingBookId, setLikingBookId] = useState(null);
  const [followingUsers, setFollowingUsers] = useState({}); // Track which users are being followed
  const [followingBookId, setFollowingBookId] = useState(null);
  const [storyLoading, setStoryLoading] = useState(false);
  const [storyModalVisible, setStoryModalVisible] = useState(false);
  const [storyCaption, setStoryCaption] = useState("");
  const [storyImageBase64, setStoryImageBase64] = useState(null);
  const [storyImagePreview, setStoryImagePreview] = useState(null);
  const [storyViewerVisible, setStoryViewerVisible] = useState(false);
  const [storyViewerGroupIndex, setStoryViewerGroupIndex] = useState(0);
  const [storyGroups, setStoryGroups] = useState([]);
  const [showCommentsFor, setShowCommentsFor] = useState(null);
  const [postMenuVisible, setPostMenuVisible] = useState(null);
  const [reportModalVisible, setReportModalVisible] = useState(false);
  const [selectedReportPost, setSelectedReportPost] = useState(null);
  const [reportReason, setReportReason] = useState({ value: "", label: "" });
  const [reportingPostId, setReportingPostId] = useState(null);

  // Lay danh sach bai dang sach voi phan trang - load them khi scroll xuong
  const fetchBooks = async (pageNum = 1, refresh = false) => {
    try {
      if (refresh) setRefreshing(true);
      else if (pageNum === 1) setLoading(true);

      const response = await fetch(`${API_URL}/books?page=${pageNum}&limit=2`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Failed to fetch books");
      const booksWithLikes = data.books.map((book) => {
        const userId = book.user._id || book.user.id;
        const isFollowing = book.isFollowingAuthor !== undefined 
          ? book.isFollowingAuthor 
          : (followingUsers[userId] || false);
        
        return {
          ...book,
          likesCount: book.likesCount || 0,
          isLiked: book.isLiked || false,
          commentsCount: book.commentsCount || 0,
          isFollowingAuthor: isFollowing,
        };
      });
      
      const newFollowingUsers = { ...followingUsers };
      booksWithLikes.forEach((book) => {
        const userId = book.user._id || book.user.id;
        if (userId && book.isFollowingAuthor !== undefined) {
          newFollowingUsers[userId] = book.isFollowingAuthor;
        }
      });
      setFollowingUsers(newFollowingUsers);

      const uniqueBooks =
        refresh || pageNum === 1
          ? booksWithLikes
          : Array.from(new Set([...books, ...booksWithLikes].map((book) => book._id))).map((id) =>
              [...books, ...booksWithLikes].find((book) => book._id === id)
            );

      setBooks(uniqueBooks);

      setHasMore(pageNum < data.totalPages);
      setPage(pageNum);
    } catch (error) {
      console.log("Error fetching books", error);
    } finally {
      if (refresh) {
        await sleep(800);
        setRefreshing(false);
      } else setLoading(false);
    }
  };

  const fetchStories = async () => {
    try {
      const response = await fetch(`${API_URL}/stories`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Failed to fetch stories");
      setStoryGroups(Array.isArray(data) ? data : []);
    } catch (error) {
      // silent fail for stories
    }
  };

  useEffect(() => {
    fetchBooks();
    fetchStories();
  }, []);

  const handleLoadMore = async () => {
    if (hasMore && !loading && !refreshing) {
      await fetchBooks(page + 1);
    }
  };

  // Report a post
  const handleReportPost = async () => {
    if (!reportReason.value) {
      if (Platform.OS === "web") {
        alert("Vui lòng chọn lý do báo cáo");
      } else {
        Alert.alert("Thông báo", "Vui lòng chọn lý do báo cáo");
      }
      return;
    }
    
    try {
      setReportingPostId(selectedReportPost._id);
      const response = await fetch(`${API_URL}/admin/reports`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          targetType: "book",
          targetId: selectedReportPost._id,
          reason: REASON_MAP[reportReason.value] || reportReason.value,
          description: `Báo cáo bài viết của ${selectedReportPost.user?.username || "người dùng"}: ${reportReason.label}`,
        }),
      });
      
      if (response.ok) {
        if (Platform.OS === "web") {
          alert("Đã gửi báo cáo. Cảm ơn bạn!");
        } else {
          Alert.alert("Thành công", "Đã gửi báo cáo. Cảm ơn bạn!");
        }
      } else {
        const data = await response.json();
        if (response.status === 400 && data.message?.includes("already")) {
          if (Platform.OS === "web") {
            alert("Bạn đã báo cáo bài viết này rồi.");
          } else {
            Alert.alert("Thông báo", "Bạn đã báo cáo bài viết này rồi.");
          }
        } else if (Platform.OS === "web") {
          alert("Lỗi: " + (data.message || "Không thể gửi báo cáo"));
        } else {
          Alert.alert("Lỗi", data.message || "Không thể gửi báo cáo");
        }
      }
    } catch (error) {
      if (Platform.OS === "web") {
        alert("Lỗi: Không thể kết nối server");
      } else {
        Alert.alert("Lỗi", "Không thể kết nối server");
      }
    } finally {
      setReportingPostId(null);
      setReportModalVisible(false);
      setSelectedReportPost(null);
      setReportReason("");
    }
  };

  const REASON_MAP = {
    inappropriate: "inappropriate",
    spam: "spam",
    fake: "fake",
    misinformation: "fake",
    violence: "inappropriate",
    harassment: "harassment",
    copyright: "other",
    other: "other",
  };

  const REPORT_REASONS = [
    { label: "Nội dung không phù hợp", value: "inappropriate" },
    { label: "Spam hoặc quảng cáo", value: "spam" },
    { label: "Bắt chước người khác", value: "fake" },
    { label: "Thông tin sai lệch", value: "misinformation" },
    { label: "Bạo lực hoặc nguy hiểm", value: "violence" },
    { label: "Lạm dụng hoặc quấy rối", value: "harassment" },
    { label: "Vi phạm bản quyền", value: "copyright" },
    { label: "Khác", value: "other" },
  ];

  const handlePickStoryImage = async () => {
    try {
      if (Platform.OS !== "web") {
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (status !== "granted") {
          Alert.alert("Permission Denied", "Please allow photo access");
          return;
        }
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: "images",
        allowsEditing: false,
        quality: 0.9,
      });

      if (result.canceled) return;

      const asset = result.assets[0];
      const width = asset.width && asset.width > 1080 ? 1080 : asset.width || 1080;
      const height = asset.height && asset.height > 1920 ? 1920 : asset.height || 1920;
      const manipulated = await ImageManipulator.manipulateAsync(
        asset.uri,
        [{ resize: { width, height } }],
        { compress: 0.9, format: ImageManipulator.SaveFormat.JPEG, base64: true }
      );

      if (!manipulated.base64) throw new Error("Failed to process image");
      setStoryImageBase64(manipulated.base64);
      setStoryImagePreview(manipulated.uri);
    } catch (error) {
      Alert.alert("Error", error.message || "Failed to select image");
    }
  };

  const resetStoryForm = () => {
    setStoryCaption("");
    setStoryImageBase64(null);
    setStoryImagePreview(null);
  };

  const handleCreateStory = async () => {
    if (!storyImageBase64) {
      Alert.alert("Error", "Please select an image for story");
      return;
    }
    try {
      setStoryLoading(true);
      const response = await fetch(`${API_URL}/stories`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          image: `data:image/jpeg;base64,${storyImageBase64}`,
          caption: storyCaption.trim(),
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Failed to create story");

      // Update storyGroups — prepend new story to own group, or create own group
      setStoryGroups((prev) => {
        const uid = currentUser?._id?.toString();
        if (!uid) return prev;
        const existingIdx = prev.findIndex(
          (g) => g.user?._id?.toString() === uid
        );
        const newSegment = { ...data, isSeen: true };
        if (existingIdx >= 0) {
          const updated = [...prev];
          updated[existingIdx] = {
            ...updated[existingIdx],
            stories: [newSegment, ...updated[existingIdx].stories],
          };
          return updated;
        }
        return [
          { user: { _id: currentUser._id, username: currentUser.username, profileImage: currentUser.profileImage }, stories: [newSegment] },
          ...prev,
        ];
      });
      setStoryModalVisible(false);
      resetStoryForm();
    } catch (error) {
      Alert.alert("Error", error.message || "Failed to create story");
    } finally {
      setStoryLoading(false);
    }
  };

  // Follow hoac unfollow nguoi dung - cap nhat optimistic UI truoc khi goi API
  const handleFollow = async (userId, username, currentIsFollowing) => {
    if (followingBookId === userId) return;

    try {
      setFollowingBookId(userId);
      setFollowingUsers((prev) => ({
        ...prev,
        [userId]: !currentIsFollowing,
      }));

      // Update books in state
      setBooks((prevBooks) =>
        prevBooks.map((book) => {
          const bookUserId = book.user._id || book.user.id;
          if (bookUserId === userId) {
            return {
              ...book,
              isFollowingAuthor: !currentIsFollowing,
            };
          }
          return book;
        })
      );

      const response = await fetch(`${API_URL}/users/${userId}/follow`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Failed to follow/unfollow");

      // Update with server response
      setFollowingUsers((prev) => ({
        ...prev,
        [userId]: data.isFollowing,
      }));

      setBooks((prevBooks) =>
        prevBooks.map((book) => {
          const bookUserId = book.user._id || book.user.id;
          if (bookUserId === userId) {
            return {
              ...book,
              isFollowingAuthor: data.isFollowing,
            };
          }
          return book;
        })
      );
    } catch (error) {
      setFollowingUsers((prev) => ({
        ...prev,
        [userId]: currentIsFollowing,
      }));

      setBooks((prevBooks) =>
        prevBooks.map((book) => {
          const bookUserId = book.user._id || book.user.id;
          if (bookUserId === userId) {
            return {
              ...book,
              isFollowingAuthor: currentIsFollowing,
            };
          }
          return book;
        })
      );

      if (Platform.OS === "web") {
        alert("Failed to follow/unfollow user");
      } else {
        Alert.alert("Error", "Failed to follow/unfollow user");
      }
    } finally {
      setFollowingBookId(null);
    }
  };

  // Like hoac unlike bai dang - cap nhat optimistic UI truoc khi goi API
  const handleLike = async (bookId, currentIsLiked) => {
    if (likingBookId === bookId) return;

    try {
      setLikingBookId(bookId);
      setBooks((prevBooks) =>
        prevBooks.map((book) => {
          if (book._id === bookId) {
            return {
              ...book,
              isLiked: !book.isLiked,
              likesCount: book.isLiked ? Math.max(0, book.likesCount - 1) : book.likesCount + 1,
            };
          }
          return book;
        })
      );

      const response = await fetch(`${API_URL}/books/${bookId}/like`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Failed to like book");

      setBooks((prevBooks) =>
        prevBooks.map((book) => {
          if (book._id === bookId) {
            return {
              ...book,
              isLiked: data.isLiked,
              likesCount: data.likesCount,
            };
          }
          return book;
        })
      );
    } catch (error) {
      setBooks((prevBooks) =>
        prevBooks.map((book) => {
          if (book._id === bookId) {
            return {
              ...book,
              isLiked: currentIsLiked,
              likesCount: currentIsLiked
                ? book.likesCount + 1
                : Math.max(0, book.likesCount - 1),
            };
          }
          return book;
        })
      );

      if (Platform.OS === "web") {
        alert("Failed to like/unlike book");
      } else {
        Alert.alert("Error", "Failed to like/unlike book");
      }
    } finally {
      setLikingBookId(null);
    }
  };

  // ── IG-style post renderer (mobile + web) ──────────────────────
  const renderPostItem = ({ item }) => {
    const userId = item.user._id || item.user.id || item.user;
    const isCurrentUser = currentUser && String(userId) === String(currentUser._id);

    return (
      <View style={styles.postCard}>
        {/* Header */}
        <View style={styles.postHeader}>
          <TouchableOpacity
            style={styles.postUserInfo}
            activeOpacity={0.7}
            onPress={() => userId && router.push(`/user/${userId}`)}
          >
            <Image source={{ uri: item.user.profileImage }} style={styles.postAvatar} />
            <View>
              <Text style={styles.postUsername}>{item.user.username}</Text>
              <View style={styles.postTitleRow}>
                <Text style={styles.postBookTitle} numberOfLines={1}>{item.title}</Text>
                <Ionicons name="star" size={14} color="#f4b400" />
                <Text style={styles.ratingCount}>{item.rating}</Text>
              </View>
            </View>
          </TouchableOpacity>

          <View style={styles.postHeaderRight}>
            {isCurrentUser ? null : (
              <TouchableOpacity
                style={[
                  styles.followButton,
                  item.isFollowingAuthor && styles.followingButton,
                ]}
                onPress={() =>
                  handleFollow(
                    userId,
                    item.user.username,
                    item.isFollowingAuthor || false
                  )
                }
                disabled={followingBookId === userId}
                activeOpacity={0.7}
              >
                {followingBookId === userId ? (
                  <ActivityIndicator size="small" color={COLORS.white} />
                ) : (
                  <Text
                    style={[
                      styles.followButtonText,
                      item.isFollowingAuthor && styles.followingButtonText,
                    ]}
                  >
                    {item.isFollowingAuthor ? "Following" : "Follow"}
                  </Text>
                )}
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={styles.moreButton}
              onPress={() => setPostMenuVisible(postMenuVisible === item._id ? null : item._id)}
            >
              <Ionicons name="ellipsis-horizontal" size={20} color={COLORS.textPrimary} />
            </TouchableOpacity>
          </View>
        </View>

        {/* More menu */}
        {postMenuVisible === item._id && (
          <View style={styles.moreMenu}>
            {!isCurrentUser && (
              <TouchableOpacity
                style={styles.moreMenuItem}
                onPress={() => {
                  setSelectedReportPost(item);
                  setReportModalVisible(true);
                  setPostMenuVisible(null);
                }}
              >
                <Ionicons name="flag-outline" size={18} color="#e74c3c" />
                <Text style={[styles.moreMenuText, { color: "#e74c3c" }]}>Báo cáo vi phạm</Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        {/* Book image */}
        <View style={styles.postImageContainer}>
          <Image
            source={typeof item.image === "string" ? { uri: item.image } : item.image}
            style={styles.postImage}
            contentFit="cover"
            transition={200}
            placeholderContentFit="contain"
            cachePolicy="memory-disk"
            priority="high"
          />
        </View>

        {/* Actions */}
        <View style={styles.postActions}>
          <TouchableOpacity
            style={styles.postActionBtn}
            onPress={() => handleLike(item._id, item.isLiked)}
            disabled={likingBookId === item._id}
          >
            {likingBookId === item._id ? (
              <ActivityIndicator size="small" color={COLORS.primary} />
            ) : (
              <View style={styles.postActionWithCount}>
                <Ionicons
                  name={item.isLiked ? "heart" : "heart-outline"}
                  size={26}
                  color={item.isLiked ? "#e91e63" : COLORS.textPrimary}
                />
                {item.likesCount > 0 && (
                  <Text
                    style={[
                      styles.postActionCount,
                      item.isLiked && { color: "#e91e63" },
                    ]}
                  >
                    {item.likesCount}
                  </Text>
                )}
              </View>
            )}
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.postActionBtn}
            onPress={() =>
              setShowCommentsFor(showCommentsFor === item._id ? null : item._id)
            }
          >
            <View style={styles.postActionWithCount}>
              <Ionicons
                name={showCommentsFor === item._id ? "chatbubble" : "chatbubble-outline"}
                size={24}
                color={showCommentsFor === item._id ? COLORS.primary : COLORS.textPrimary}
              />
              {item.commentsCount > 0 && (
                <Text style={styles.postActionCount}>{item.commentsCount}</Text>
              )}
            </View>
          </TouchableOpacity>
        </View>

        {/* Comment section */}
        {showCommentsFor === item._id && (
          <CommentSection
            bookId={item._id}
            initialCommentsCount={item.commentsCount || 0}
          />
        )}

        {/* Caption */}
        {item.caption ? (
          <View style={styles.postCaption}>
            <Text style={styles.postCaptionUsername}>{item.user.username} </Text>
            <Text style={styles.postCaption}>{item.caption}</Text>
          </View>
        ) : null}

        {/* Date */}
        <Text style={styles.postDate}>{formatPublishDate(item.createdAt)}</Text>
      </View>
    );
  };

  const renderStoryItem = ({ item, index }) => {
    const firstStory = item.stories[0];
    const isOwn = currentUser && item.user?._id?.toString() === currentUser._id?.toString();
    return (
      <TouchableOpacity
        key={item.user?._id || `group-${index}`}
        activeOpacity={0.8}
        onPress={() => {
          setStoryViewerGroupIndex(index);
          setStoryViewerVisible(true);
        }}
      >
        <View
          style={[
            styles.storyRing,
            firstStory?.isSeen ? styles.storyRingSeen : styles.storyRingUnseen,
          ]}
        >
          <View style={styles.storyItem}>
            <Image
              source={{ uri: item.user?.profileImage }}
              style={styles.storyAvatar}
            />
            <Image
              source={{ uri: firstStory?.image }}
              style={styles.storyImage}
              contentFit="cover"
            />
          </View>
        </View>
        <Text numberOfLines={1} style={styles.storyUsername}>
          {isOwn ? "Your story" : item.user?.username || "User"}
        </Text>
      </TouchableOpacity>
    );
  };

  const renderStoriesSection = () => (
    <View style={styles.storiesSection}>
      <View style={styles.storiesHeaderRow}>
        <Text style={styles.sectionTitle}>Stories</Text>
        <TouchableOpacity style={styles.addStoryButton} onPress={() => setStoryModalVisible(true)}>
          <Ionicons name="add" size={16} color={COLORS.white} />
          <Text style={styles.addStoryText}>Add story</Text>
        </TouchableOpacity>
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.storiesList}
      >
        {storyGroups.map((item, index) => renderStoryItem({ item, index }))}
      </ScrollView>
    </View>
  );

  if (loading) return <Loader />;

  return (
    <View style={styles.container}>
      <Modal visible={storyModalVisible} transparent animationType="slide" onRequestClose={() => setStoryModalVisible(false)}>
        <View style={styles.storyModalBackdrop}>
          <View style={styles.storyModalCard}>
            <Text style={styles.storyModalTitle}>Create 24h Story</Text>
            <TouchableOpacity style={styles.storyPickButton} onPress={handlePickStoryImage}>
              {storyImagePreview ? (
                <Image source={{ uri: storyImagePreview }} style={styles.storyPreviewImage} contentFit="cover" />
              ) : (
                <Text style={styles.storyPickButtonText}>Tap to select image</Text>
              )}
            </TouchableOpacity>
            <TextInput
              value={storyCaption}
              onChangeText={setStoryCaption}
              placeholder="Write a caption (optional)"
              style={styles.storyCaptionInput}
              maxLength={200}
            />
            <View style={styles.storyModalActions}>
              <TouchableOpacity
                style={[styles.storyActionButton, styles.storyCancelButton]}
                onPress={() => {
                  setStoryModalVisible(false);
                  resetStoryForm();
                }}
              >
                <Text style={styles.storyCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.storyActionButton} onPress={handleCreateStory} disabled={storyLoading}>
                {storyLoading ? <ActivityIndicator size="small" color={COLORS.white} /> : <Text style={styles.storyPostText}>Post</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Report Modal */}
      <Modal visible={reportModalVisible} transparent animationType="fade" onRequestClose={() => setReportModalVisible(false)}>
        <View style={styles.storyModalBackdrop}>
          <View style={[styles.storyModalCard, { maxHeight: "70%" }]}>
            <Text style={styles.storyModalTitle}>Báo cáo vi phạm</Text>
            <Text style={styles.reportSubtitle}>Chọn lý do báo cáo bài viết này:</Text>
            <ScrollView style={styles.reportReasonsList}>
              {REPORT_REASONS.map((reason) => (
                <TouchableOpacity
                  key={reason.value}
                  style={[styles.reportReasonItem, reportReason.value === reason.value && styles.reportReasonSelected]}
                  onPress={() => setReportReason(reason)}
                >
                  <Text style={[styles.reportReasonText, reportReason.value === reason.value && styles.reportReasonTextSelected]}>
                    {reason.label}
                  </Text>
                  {reportReason.value === reason.value && (
                    <Ionicons name="checkmark-circle" size={22} color={COLORS.primary} />
                  )}
                </TouchableOpacity>
              ))}
            </ScrollView>
            <View style={styles.storyModalActions}>
              <TouchableOpacity
                style={[styles.storyActionButton, styles.storyCancelButton]}
                onPress={() => {
                  setReportModalVisible(false);
                  setReportReason("");
                  setSelectedReportPost(null);
                }}
              >
                <Text style={styles.storyCancelText}>Hủy</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.storyActionButton, !reportReason.value && styles.storyCancelButton]}
                onPress={handleReportPost}
                disabled={!reportReason.value || reportingPostId === selectedReportPost?._id}
              >
                {reportingPostId === selectedReportPost?._id ? (
                  <ActivityIndicator size="small" color={COLORS.white} />
                ) : (
                  <Text style={styles.storyPostText}>Gửi báo cáo</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <FlatList
        data={books}
        renderItem={renderPostItem}
        keyExtractor={(item) => item._id}
        contentContainerStyle={styles.listContainer}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => fetchBooks(1, true)}
            colors={[COLORS.primary]}
            tintColor={COLORS.primary}
          />
        }
        onEndReached={handleLoadMore}
        onEndReachedThreshold={0.1}
        ListHeaderComponent={
          <View>
            {renderStoriesSection()}
            <View style={styles.header}>
              <Text style={styles.headerTitle}>BookWorm</Text>
              <Text style={styles.headerSubtitle}>Discover great reads from the community</Text>
            </View>
          </View>
        }
        ListFooterComponent={
          hasMore && books.length > 0 ? (
            <ActivityIndicator style={styles.footerLoader} size="small" color={COLORS.primary} />
          ) : null
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Ionicons name="book-outline" size={60} color={COLORS.textSecondary} />
            <Text style={styles.emptyText}>No recommendations yet</Text>
            <Text style={styles.emptySubtext}>Be the first to share a book!</Text>
          </View>
        }
      />
      <StoryViewer
        key={`${storyViewerVisible}-${storyGroups.map((g) => g.user?._id).join("-")}`}
        storyGroups={storyGroups}
        initialGroupIndex={storyViewerGroupIndex}
        visible={storyViewerVisible}
        onClose={() => setStoryViewerVisible(false)}
        onStoriesUpdated={fetchStories}
      />
    </View>
  );
}

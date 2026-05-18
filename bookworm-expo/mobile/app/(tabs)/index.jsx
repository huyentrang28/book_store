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
import * as ImagePicker from "expo-image-picker";
import * as ImageManipulator from "expo-image-manipulator";
import StoryViewer from "../../components/StoryViewer";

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
  const [stories, setStories] = useState([]);
  const [storyLoading, setStoryLoading] = useState(false);
  const [storyModalVisible, setStoryModalVisible] = useState(false);
  const [storyCaption, setStoryCaption] = useState("");
  const [storyImageBase64, setStoryImageBase64] = useState(null);
  const [storyImagePreview, setStoryImagePreview] = useState(null);
  const [storyViewerVisible, setStoryViewerVisible] = useState(false);
  const [storyViewerIndex, setStoryViewerIndex] = useState(0);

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
      setStories(data);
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

      setStories((prev) => [data, ...prev]);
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

  const renderItem = ({ item }) => (
    <View style={styles.bookCard}>
      <View style={styles.bookHeader}>
        <TouchableOpacity
          style={styles.userInfo}
          onPress={() => {
            const userId = item.user._id || item.user.id || item.user;
            if (userId) {
              router.push(`/user/${userId}`);
            }
          }}
          activeOpacity={0.7}
        >
          <Image source={{ uri: item.user.profileImage }} style={styles.avatar} />
          <Text style={styles.username}>{item.user.username}</Text>
        </TouchableOpacity>
        
        {currentUser && (item.user._id || item.user.id) !== currentUser._id && (
          <TouchableOpacity
            style={[
              styles.followButton,
              item.isFollowingAuthor && styles.followingButton,
            ]}
            onPress={() =>
              handleFollow(
                item.user._id || item.user.id,
                item.user.username,
                item.isFollowingAuthor || false
              )
            }
            disabled={followingBookId === (item.user._id || item.user.id)}
            activeOpacity={0.7}
          >
            {followingBookId === (item.user._id || item.user.id) ? (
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
      </View>

      <View style={styles.bookImageContainer}>
        <Image
          source={typeof item.image === "string" ? { uri: item.image } : item.image}
          style={styles.bookImage}
          contentFit="contain"
          transition={200}
          placeholderContentFit="contain"
          cachePolicy="memory-disk"
          priority="high"
        />
      </View>

      <View style={styles.bookDetails}>
        <Text style={styles.bookTitle}>{item.title}</Text>
        <View style={styles.ratingContainer}>{renderRatingStars(item.rating)}</View>
        <Text style={styles.caption}>{item.caption}</Text>
        <Text style={styles.date}>Shared on {formatPublishDate(item.createdAt)}</Text>

        <View style={styles.actionBar}>
          <TouchableOpacity
            style={styles.likeButton}
            onPress={() => handleLike(item._id, item.isLiked)}
            disabled={likingBookId === item._id}
          >
            {likingBookId === item._id ? (
              <ActivityIndicator size="small" color={COLORS.primary} />
            ) : (
              <Ionicons
                name={item.isLiked ? "heart" : "heart-outline"}
                size={22}
                color={item.isLiked ? "#e91e63" : COLORS.textSecondary}
              />
            )}
            <Text
              style={[
                styles.likeCount,
                item.isLiked && styles.likeCountActive,
              ]}
            >
              {item.likesCount || 0}
            </Text>
          </TouchableOpacity>
        </View>

        <CommentSection bookId={item._id} initialCommentsCount={item.commentsCount || 0} />
      </View>
    </View>
  );

  const renderStoryItem = ({ item, index }) => (
    <TouchableOpacity
      key={item._id || `story-${index}`}
      activeOpacity={0.8}
      onPress={() => {
        setStoryViewerIndex(index);
        setStoryViewerVisible(true);
      }}
    >
      <View
        style={[
          styles.storyRing,
          item.isSeen ? styles.storyRingSeen : styles.storyRingUnseen,
        ]}
      >
        <View style={styles.storyItem}>
          <Image
            source={{ uri: item.user?.profileImage }}
            style={styles.storyAvatar}
          />
          <Image
            source={{ uri: item.image }}
            style={styles.storyImage}
            contentFit="cover"
          />
        </View>
      </View>
      <Text numberOfLines={1} style={styles.storyUsername}>
        {item.user?.username || "User"}
      </Text>
    </TouchableOpacity>
  );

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
        {stories.map((item, index) => renderStoryItem({ item, index }))}
      </ScrollView>
    </View>
  );

  const renderRatingStars = (rating) => {
    const stars = [];
    for (let i = 1; i <= 5; i++) {
      stars.push(
        <Ionicons
          key={i}
          name={i <= rating ? "star" : "star-outline"}
          size={16}
          color={i <= rating ? "#f4b400" : COLORS.textSecondary}
          style={{ marginRight: 2 }}
        />
      );
    }
    return stars;
  };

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

      <FlatList
        data={books}
        renderItem={renderItem}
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
        stories={stories}
        initialIndex={storyViewerIndex}
        visible={storyViewerVisible}
        onClose={() => setStoryViewerVisible(false)}
        onStoryDeleted={(deletedId) =>
          setStories((prev) => prev.filter((s) => s._id !== deletedId))
        }
      />
    </View>
  );
}

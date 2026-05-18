import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
  RefreshControl,
  Alert,
  Platform,
  Image as RNImage,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import { useAuthStore } from "../../store/authStore";
import { API_URL } from "../../constants/api";
import COLORS from "../../constants/colors";
import { formatPublishDate } from "../../lib/utils";
import CommentSection from "../../components/CommentSection";
import styles from "../../assets/styles/userProfile.styles";
import Loader from "../../components/Loader";

export default function UserProfile() {
  const { userId } = useLocalSearchParams();
  const router = useRouter();
  const { token, user: currentUser } = useAuthStore();
  const [profileData, setProfileData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [following, setFollowing] = useState(false);
  const [likingBookId, setLikingBookId] = useState(null);
  const [followingLoading, setFollowingLoading] = useState(false);

  // Lay thong tin profile cua nguoi dung bao gom danh sach sach da chia se
  const fetchProfile = async (showRefreshing = false) => {
    try {
      if (showRefreshing) setRefreshing(true);
      else setLoading(true);

      const response = await fetch(`${API_URL}/users/${userId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Failed to fetch profile");

      setProfileData(data);
      setFollowing(data.user.isFollowing || false);
    } catch (error) {
      console.error("Error fetching profile:", error);
      if (Platform.OS === "web") {
        alert("Failed to load profile");
      } else {
        Alert.alert("Error", "Failed to load profile");
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    if (userId) {
      fetchProfile();
    }
  }, [userId]);

  // Follow hoac unfollow nguoi dung - cap nhat optimistic UI truoc khi goi API
  const handleFollow = async () => {
    if (!profileData || followingLoading) return;

    const originalFollowingState = following;
    const originalFollowersCount = profileData.user.stats.followersCount;

    try {
      setFollowingLoading(true);
      
      const newFollowingState = !following;
      setFollowing(newFollowingState);
      setProfileData({
        ...profileData,
        user: {
          ...profileData.user,
          stats: {
            ...profileData.user.stats,
            followersCount: newFollowingState
              ? originalFollowersCount + 1
              : Math.max(0, originalFollowersCount - 1),
          },
        },
      });

      const response = await fetch(`${API_URL}/users/${userId}/follow`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Failed to follow/unfollow");

      setFollowing(data.isFollowing);
      setProfileData({
        ...profileData,
        user: {
          ...profileData.user,
          stats: {
            ...profileData.user.stats,
            followersCount: data.followersCount,
          },
        },
      });
    } catch (error) {
      setFollowing(originalFollowingState);
      setProfileData({
        ...profileData,
        user: {
          ...profileData.user,
          stats: {
            ...profileData.user.stats,
            followersCount: originalFollowersCount,
          },
        },
      });

      if (Platform.OS === "web") {
        alert("Failed to follow/unfollow user");
      } else {
        Alert.alert("Error", "Failed to follow/unfollow user");
      }
    } finally {
      setFollowingLoading(false);
    }
  };

  // Like hoac unlike bai dang - cap nhat optimistic UI truoc khi goi API
  const handleLike = async (bookId, currentIsLiked) => {
    if (likingBookId === bookId) return;

    try {
      setLikingBookId(bookId);

      setProfileData((prev) => ({
        ...prev,
        books: prev.books.map((book) => {
          if (book._id === bookId) {
            return {
              ...book,
              isLiked: !book.isLiked,
              likesCount: book.isLiked
                ? Math.max(0, book.likesCount - 1)
                : book.likesCount + 1,
            };
          }
          return book;
        }),
      }));

      const response = await fetch(`${API_URL}/books/${bookId}/like`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Failed to like book");

      setProfileData((prev) => ({
        ...prev,
        books: prev.books.map((book) => {
          if (book._id === bookId) {
            return {
              ...book,
              isLiked: data.isLiked,
              likesCount: data.likesCount,
            };
          }
          return book;
        }),
      }));
    } catch (error) {
      setProfileData((prev) => ({
        ...prev,
        books: prev.books.map((book) => {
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
        }),
      }));

      if (Platform.OS === "web") {
        alert("Failed to like/unlike book");
      } else {
        Alert.alert("Error", "Failed to like/unlike book");
      }
    } finally {
      setLikingBookId(null);
    }
  };

  const renderRatingStars = (rating) => {
    const stars = [];
    for (let i = 1; i <= 5; i++) {
      stars.push(
        <Ionicons
          key={i}
          name={i <= rating ? "star" : "star-outline"}
          size={14}
          color={i <= rating ? "#f4b400" : COLORS.textSecondary}
          style={{ marginRight: 2 }}
        />
      );
    }
    return stars;
  };

  const renderBookItem = ({ item }) => (
    <View style={styles.bookCard}>
      <View style={styles.bookImageContainer}>
        <Image
          source={{ uri: item.image }}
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
        <Text style={styles.bookCaption} numberOfLines={2}>
          {item.caption}
        </Text>
        <Text style={styles.bookDate}>{formatPublishDate(item.createdAt)}</Text>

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
                size={20}
                color={item.isLiked ? "#e91e63" : COLORS.textSecondary}
              />
            )}
            <Text
              style={[styles.likeCount, item.isLiked && styles.likeCountActive]}
            >
              {item.likesCount || 0}
            </Text>
          </TouchableOpacity>
        </View>

        <CommentSection bookId={item._id} initialCommentsCount={item.commentsCount || 0} />
      </View>
    </View>
  );

  if (loading) return <Loader />;

  if (!profileData) {
    return (
      <View style={styles.errorContainer}>
        <Ionicons name="person-outline" size={60} color={COLORS.textSecondary} />
        <Text style={styles.errorText}>User not found</Text>
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
          <Text style={styles.backButtonText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const { user, books } = profileData;
  const isOwnProfile = user.isOwnProfile;

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scrollView}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => fetchProfile(true)}
            colors={[COLORS.primary]}
            tintColor={COLORS.primary}
          />
        }
      >
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => router.back()}
            activeOpacity={0.7}
          >
            <Ionicons name="arrow-back" size={24} color={COLORS.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>{user.username}</Text>
          <View style={{ width: 24 }} />
        </View>

        <View style={styles.profileSection}>
          <Image
            source={{ uri: user.profileImage }}
            style={styles.profileImage}
            contentFit="cover"
          />
          <Text style={styles.username}>{user.username}</Text>
          {user.bio ? <Text style={styles.bio}>{user.bio}</Text> : null}

          <View style={styles.statsContainer}>
            <View style={styles.statItem}>
              <Text style={styles.statNumber}>{user.stats.booksCount}</Text>
              <Text style={styles.statLabel}>Books</Text>
            </View>
            <View style={styles.statItem}>
              <Text style={styles.statNumber}>{user.stats.followersCount}</Text>
              <Text style={styles.statLabel}>Followers</Text>
            </View>
            <View style={styles.statItem}>
              <Text style={styles.statNumber}>{user.stats.followingCount}</Text>
              <Text style={styles.statLabel}>Following</Text>
            </View>
          </View>

          {!isOwnProfile && (
            <TouchableOpacity
              style={[
                styles.followButton,
                following && styles.followingButton,
                followingLoading && styles.followButtonDisabled,
              ]}
              onPress={handleFollow}
              disabled={followingLoading}
              activeOpacity={0.7}
            >
              {followingLoading ? (
                <ActivityIndicator size="small" color={following ? COLORS.textPrimary : COLORS.white} />
              ) : (
                <>
                  {following ? (
                    <>
                      <Ionicons name="checkmark-circle" size={18} color={COLORS.textPrimary} style={{ marginRight: 6 }} />
                      <Text style={[styles.followButtonText, styles.followingButtonText]}>
                        Following
                      </Text>
                    </>
                  ) : (
                    <>
                      <Ionicons name="add-circle-outline" size={18} color={COLORS.white} style={{ marginRight: 6 }} />
                      <Text style={styles.followButtonText}>
                        Follow
                      </Text>
                    </>
                  )}
                </>
              )}
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.booksSection}>
          <Text style={styles.sectionTitle}>
            {isOwnProfile ? "My Books" : `${user.username}'s Books`}
          </Text>
          {books.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Ionicons name="book-outline" size={60} color={COLORS.textSecondary} />
              <Text style={styles.emptyText}>No books shared yet</Text>
            </View>
          ) : (
            <FlatList
              data={books}
              renderItem={renderBookItem}
              keyExtractor={(item) => item._id}
              scrollEnabled={false}
              showsVerticalScrollIndicator={false}
            />
          )}
        </View>
      </ScrollView>
    </View>
  );
}


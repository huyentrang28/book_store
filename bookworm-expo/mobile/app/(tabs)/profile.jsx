import { useEffect, useState, useCallback } from "react";
import { useFocusEffect } from "expo-router";
import {
  View,
  Alert,
  Text,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Platform,
  StyleSheet,
} from "react-native";
import { useRouter } from "expo-router";
import { API_URL } from "../../constants/api";
import { useAuthStore } from "../../store/authStore";
import styles from "../../assets/styles/profile.styles";
import ProfileHeader from "../../components/ProfileHeader";
import LogoutButton from "../../components/LogoutButton";
import { Ionicons } from "@expo/vector-icons";
import COLORS from "../../constants/colors";
import { Image } from "expo-image";
import { sleep } from ".";
import Loader from "../../components/Loader";
import * as ImagePicker from "expo-image-picker";
import * as ImageManipulator from "expo-image-manipulator";

export default function Profile() {
  const [books, setBooks] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [deleteBookId, setDeleteBookId] = useState(null);
  const [avatarLoading, setAvatarLoading] = useState(false);
  const [stats, setStats] = useState({
    booksCount: 0,
    followersCount: 0,
    followingCount: 0,
  });

  const { token, user, updateUser } = useAuthStore();

  const router = useRouter();

  // Lay danh sach sach va thong ke cua nguoi dung hien tai
  const fetchData = async () => {
    try {
      setIsLoading(true);

      // Fetch books and stats in parallel
      const [booksResponse, statsResponse] = await Promise.all([
        fetch(`${API_URL}/books/user`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch(`${API_URL}/users/me/stats`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
      ]);

      const booksData = await booksResponse.json();
      if (!booksResponse.ok) throw new Error(booksData.message || "Failed to fetch user books");

      const statsData = await statsResponse.json();
      if (!statsResponse.ok) throw new Error(statsData.message || "Failed to fetch stats");

      setBooks(booksData);
      setStats(statsData.stats || {
        booksCount: booksData.length,
        followersCount: 0,
        followingCount: 0,
      });
    } catch (error) {
      console.error("Error fetching data:", error);
      // Fallback: use books length for booksCount
      setStats((prev) => ({
        ...prev,
        booksCount: books.length,
      }));
      Alert.alert("Error", "Failed to load profile data. Pull down to refresh.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchData();
    }, [])
  );

  // Xoa bai dang sach - cap nhat lai danh sach va thong ke sau khi xoa
  const handleDeleteBook = async (bookId) => {
    try {
      setDeleteBookId(bookId);

      console.log("Deleting book:", bookId);
      const response = await fetch(`${API_URL}/books/${bookId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Failed to delete book");

      const updatedBooks = books.filter((book) => book._id !== bookId);
      setBooks(updatedBooks);
      
      setStats((prev) => ({
        ...prev,
        booksCount: Math.max(0, prev.booksCount - 1),
      }));
      
      await fetchData();
      
      if (Platform.OS === "web") {
        alert("Recommendation deleted successfully");
      } else {
        Alert.alert("Success", "Recommendation deleted successfully");
      }
    } catch (error) {
      console.error("Delete error:", error);
      const errorMessage = error.message || "Failed to delete recommendation";
      if (Platform.OS === "web") {
        alert(`Error: ${errorMessage}`);
      } else {
        Alert.alert("Error", errorMessage);
      }
    } finally {
      setDeleteBookId(null);
    }
  };

  const confirmDelete = (bookId) => {
    if (Platform.OS === "web") {
      if (window.confirm("Are you sure you want to delete this recommendation?")) {
        handleDeleteBook(bookId);
      }
    } else {
      Alert.alert("Delete Recommendation", "Are you sure you want to delete this recommendation?", [
        { text: "Cancel", style: "cancel" },
        { text: "Delete", style: "destructive", onPress: () => handleDeleteBook(bookId) },
      ]);
    }
  };

  const handleChangeAvatar = async () => {
    try {
      if (Platform.OS !== "web") {
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (status !== "granted") {
          Alert.alert("Permission Denied", "Please allow photo access to update avatar");
          return;
        }
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: "images",
        allowsEditing: true,
        quality: 0.9,
      });

      if (result.canceled) return;

      const asset = result.assets[0];
      const targetWidth = asset.width && asset.width > 512 ? 512 : asset.width || 512;
      const targetHeight = asset.height && asset.height > 512 ? 512 : asset.height || 512;

      const manipulated = await ImageManipulator.manipulateAsync(
        asset.uri,
        [{ resize: { width: targetWidth, height: targetHeight } }],
        { compress: 0.9, format: ImageManipulator.SaveFormat.JPEG, base64: true }
      );

      if (!manipulated.base64) {
        throw new Error("Failed to process selected image");
      }

      setAvatarLoading(true);
      const response = await fetch(`${API_URL}/users/me/avatar`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ image: `data:image/jpeg;base64,${manipulated.base64}` }),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Failed to update avatar");

      await updateUser(data.user);
      if (Platform.OS === "web") {
        alert("Avatar updated successfully");
      } else {
        Alert.alert("Success", "Avatar updated successfully");
      }
    } catch (error) {
      if (Platform.OS === "web") {
        alert(error.message || "Failed to update avatar");
      } else {
        Alert.alert("Error", error.message || "Failed to update avatar");
      }
    } finally {
      setAvatarLoading(false);
    }
  };

  // Chuyen den man hinh edit voi thong tin sach can chinh sua
  const handleEditBook = (book) => {
    router.push({
      pathname: "/create",
      params: {
        editMode: "true",
        bookId: book._id,
        title: encodeURIComponent(book.title || ""),
        caption: encodeURIComponent(book.caption || ""),
        rating: (book.rating || 3).toString(),
        imageUrl: encodeURIComponent(book.image || ""),
      },
    });
  };

  const renderBookItem = ({ item }) => (
    <View style={styles.bookItem}>
      <View style={styles.bookImageContainer}>
        <Image
          source={typeof item.image === "string" ? { uri: item.image } : item.image}
          style={styles.bookImage}
          contentFit="contain"
          placeholderContentFit="contain"
        />
      </View>
      <View style={styles.bookInfo}>
        <Text style={styles.bookTitle}>{item.title}</Text>
        <View style={styles.ratingContainer}>{renderRatingStars(item.rating)}</View>
        <Text style={styles.bookCaption} numberOfLines={2}>
          {item.caption}
        </Text>
        <Text style={styles.bookDate}>{new Date(item.createdAt).toLocaleDateString()}</Text>
      </View>

      <View style={styles.actionButtons}>
        <TouchableOpacity
          style={styles.editButton}
          onPress={() => handleEditBook(item)}
        >
          <Ionicons name="create-outline" size={18} color={COLORS.white} />
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.deleteButton}
          onPress={() => confirmDelete(item._id)}
        >
          {deleteBookId === item._id ? (
            <ActivityIndicator size="small" color={COLORS.white} />
          ) : (
            <Ionicons name="trash-outline" size={18} color={COLORS.white} />
          )}
        </TouchableOpacity>
      </View>
    </View>
  );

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

  const handleRefresh = async () => {
    setRefreshing(true);
    await sleep(500);
    await fetchData();
    setRefreshing(false);
  };

  if (isLoading && !refreshing) return <Loader />;

  return (
    <View style={styles.container}>
      <ProfileHeader stats={stats} onChangeAvatar={handleChangeAvatar} avatarLoading={avatarLoading} />
      <LogoutButton />

      {user?.isAdmin && (
        <TouchableOpacity
          style={adminStyles.adminButton}
          onPress={() => router.push("/admin")}
        >
          <Ionicons name="shield-checkmark" size={20} color="#fff" />
          <Text style={adminStyles.adminButtonText}>Admin Panel</Text>
        </TouchableOpacity>
      )}

      <View style={styles.booksHeader}>
        <Text style={styles.booksTitle}>Your Recommendations 📚</Text>
        <Text style={styles.booksCount}>{books.length} books</Text>
      </View>

      <FlatList
        data={books}
        renderItem={renderBookItem}
        keyExtractor={(item) => item._id}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.booksList}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            colors={[COLORS.primary]}
            tintColor={COLORS.primary}
          />
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Ionicons name="book-outline" size={50} color={COLORS.textSecondary} />
            <Text style={styles.emptyText}>No recommendations yet</Text>
            <TouchableOpacity style={styles.addButton} onPress={() => router.push("/create")}>
              <Text style={styles.addButtonText}>Add Your First Book</Text>
            </TouchableOpacity>
          </View>
        }
      />
    </View>
  );
}

const adminStyles = StyleSheet.create({
  adminButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.primary,
    marginHorizontal: 16,
    marginTop: 12,
    paddingVertical: 12,
    borderRadius: 10,
    gap: 8,
  },
  adminButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "600",
  },
});

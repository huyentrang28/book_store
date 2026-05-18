import { View, Text, TouchableOpacity } from "react-native";
import { useAuthStore } from "../store/authStore";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import styles from "../assets/styles/profile.styles";
import { formatMemberSince } from "../lib/utils";
import COLORS from "../constants/colors";

export default function ProfileHeader({
  stats = { booksCount: 0, followersCount: 0, followingCount: 0 },
  onChangeAvatar,
  avatarLoading = false,
}) {
  const { user } = useAuthStore();
  const router = useRouter();

  if (!user) return null;

  const handleStatPress = (type) => {
    // Placeholder for future navigation
  };

  return (
    <View style={styles.profileHeader}>
      <TouchableOpacity onPress={onChangeAvatar} disabled={avatarLoading} activeOpacity={0.7}>
        <Image source={{ uri: user.profileImage }} style={styles.profileImage} />
        <View style={styles.avatarEditBadge}>
          <Ionicons name="camera" size={14} color={COLORS.white} />
        </View>
      </TouchableOpacity>

      <View style={styles.profileInfo}>
        <Text style={styles.username}>{user.username}</Text>
        <Text style={styles.email}>{user.email}</Text>
        <Text style={styles.memberSince}>🗓️ Joined {formatMemberSince(user.createdAt)}</Text>
      </View>

      {/* Stats Section */}
      <View style={styles.statsContainer}>
        <TouchableOpacity
          style={styles.statItem}
          onPress={() => handleStatPress("books")}
          activeOpacity={0.7}
        >
          <Text style={styles.statNumber}>{stats.booksCount || 0}</Text>
          <Text style={styles.statLabel}>Books</Text>
        </TouchableOpacity>
        
        <TouchableOpacity
          style={styles.statItem}
          onPress={() => handleStatPress("followers")}
          activeOpacity={0.7}
        >
          <Text style={styles.statNumber}>{stats.followersCount || 0}</Text>
          <Text style={styles.statLabel}>Followers</Text>
        </TouchableOpacity>
        
        <TouchableOpacity
          style={styles.statItem}
          onPress={() => handleStatPress("following")}
          activeOpacity={0.7}
        >
          <Text style={styles.statNumber}>{stats.followingCount || 0}</Text>
          <Text style={styles.statLabel}>Following</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

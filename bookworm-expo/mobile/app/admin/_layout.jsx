import { useRouter, Stack } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { TouchableOpacity } from "react-native";
import COLORS from "../../constants/colors";

export default function AdminLayout() {
  const router = useRouter();

  return (
    <Stack
      screenOptions={{
        headerStyle: {
          backgroundColor: COLORS.card,
        },
        headerTintColor: COLORS.text,
        headerShadowVisible: false,
        headerBackTitleVisible: false,
        headerLeft: () => (
          <TouchableOpacity
            onPress={() => router.back()}
            style={{ marginLeft: 8, padding: 4 }}
          >
            <Ionicons name="arrow-back" size={24} color={COLORS.text} />
          </TouchableOpacity>
        ),
      }}
    >
      <Stack.Screen
        name="index"
        options={{
          title: "Admin Dashboard",
          headerShown: true,
        }}
      />
      <Stack.Screen
        name="users"
        options={{
          title: "Quản lý người dùng",
          headerShown: true,
        }}
      />
      <Stack.Screen
        name="reports"
        options={{
          title: "Quản lý báo cáo",
          headerShown: true,
        }}
      />
    </Stack>
  );
}

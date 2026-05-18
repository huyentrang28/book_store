import { useState, useEffect } from "react";
import {
  View,
  Text,
  Platform,
  KeyboardAvoidingView,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Alert,
  Image,
  ActivityIndicator,
} from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import styles from "../../assets/styles/create.styles";
import { Ionicons } from "@expo/vector-icons";
import COLORS from "../../constants/colors";
import { useAuthStore } from "../../store/authStore";

import * as ImagePicker from "expo-image-picker";
import * as FileSystem from "expo-file-system";
import * as ImageManipulator from "expo-image-manipulator";
import { API_URL } from "../../constants/api";

const MAX_IMAGE_WIDTH = 1600;
const MAX_IMAGE_HEIGHT = 1600;

const getResizeDimensions = (width, height) => {
  if (!width || !height) return null;

  if (width <= MAX_IMAGE_WIDTH && height <= MAX_IMAGE_HEIGHT) {
    return { width, height };
  }

  const ratio = Math.min(MAX_IMAGE_WIDTH / width, MAX_IMAGE_HEIGHT / height);
  return {
    width: Math.round(width * ratio),
    height: Math.round(height * ratio),
  };
};

export default function Create() {
  const params = useLocalSearchParams();
  const isEditMode = params.editMode === "true" && !!params.bookId;
  const bookId = params.bookId;

  const [title, setTitle] = useState("");
  const [caption, setCaption] = useState("");
  const [rating, setRating] = useState(3);
  const [image, setImage] = useState(null); // to display the selected image
  const [imageBase64, setImageBase64] = useState(null);
  const [originalImageUrl, setOriginalImageUrl] = useState(null);
  const [loading, setLoading] = useState(false);
  const [loadingData, setLoadingData] = useState(false);

  const router = useRouter();
  const { token } = useAuthStore();

  const clearEditParams = () => {
    router.setParams({
      editMode: undefined,
      bookId: undefined,
      title: undefined,
      caption: undefined,
      rating: undefined,
      imageUrl: undefined,
    });
  };

  useEffect(() => {
    const loadBookData = async () => {
      if (isEditMode && bookId && token) {
        try {
          setLoadingData(true);
          
          const response = await fetch(`${API_URL}/books/user`, {
            headers: { Authorization: `Bearer ${token}` },
          });
          
          const books = await response.json();
          if (!response.ok) throw new Error(books.message || "Failed to fetch book");
          
          const book = Array.isArray(books) ? books.find((b) => b._id === bookId) : null;
          
          if (book) {
            setTitle(book.title || "");
            setCaption(book.caption || "");
            setRating(book.rating || 3);
            
            if (book.image) {
              setImage(book.image);
              setOriginalImageUrl(book.image);
            }
          } else {
            const decodedTitle = params.title ? decodeURIComponent(params.title) : "";
            const decodedCaption = params.caption ? decodeURIComponent(params.caption) : "";
            const decodedImageUrl = params.imageUrl ? decodeURIComponent(params.imageUrl) : "";
            
            setTitle(decodedTitle);
            setCaption(decodedCaption);
            setRating(parseInt(params.rating) || 3);
            
            if (decodedImageUrl) {
              setImage(decodedImageUrl);
              setOriginalImageUrl(decodedImageUrl);
            }
          }
        } catch (error) {
          const decodedTitle = params.title ? decodeURIComponent(params.title) : "";
          const decodedCaption = params.caption ? decodeURIComponent(params.caption) : "";
          const decodedImageUrl = params.imageUrl ? decodeURIComponent(params.imageUrl) : "";
          
          setTitle(decodedTitle);
          setCaption(decodedCaption);
          setRating(parseInt(params.rating) || 3);
          
          if (decodedImageUrl) {
            setImage(decodedImageUrl);
            setOriginalImageUrl(decodedImageUrl);
          }
        } finally {
          setLoadingData(false);
        }
      } else {
        // Ensure create screen does not keep stale data from previous edit session
        setTitle("");
        setCaption("");
        setRating(3);
        setImage(null);
        setImageBase64(null);
        setOriginalImageUrl(null);
      }
    };

    loadBookData();
  }, [isEditMode, bookId, token]);

  // Chon va resize anh - web dung Canvas, mobile dung ImageManipulator
  const pickImage = async () => {
    try {
      if (Platform.OS !== "web") {
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();

        if (status !== "granted") {
          Alert.alert("Permission Denied", "We need camera roll permissions to upload an image");
          return;
        }
      }

      // launch image library
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: "images",
        allowsEditing: false, // We'll handle resizing ourselves
        quality: 1, // Get full quality first, then resize
        base64: Platform.OS === "web", // On web, get base64 directly if possible
      });

      if (!result.canceled) {
        const originalUri = result.assets[0].uri;
        
        if (Platform.OS === "web") {
            const img = new window.Image();
          img.crossOrigin = "anonymous";
          img.src = originalUri;
          
          await new Promise((resolve, reject) => {
            img.onload = () => {
              const canvas = document.createElement("canvas");
              const ctx = canvas.getContext("2d");
              
              const targetSize = getResizeDimensions(img.width, img.height);
              const width = targetSize?.width || img.width;
              const height = targetSize?.height || img.height;

              canvas.width = width;
              canvas.height = height;
              ctx.drawImage(img, 0, 0, width, height);
              const base64 = canvas.toDataURL("image/jpeg", 0.9).split(",")[1];
              
              setImage(canvas.toDataURL("image/jpeg", 0.9));
              setImageBase64(base64);
              resolve();
            };
            img.onerror = reject;
          });
        } else {
          const selectedAsset = result.assets[0];
          const targetSize = getResizeDimensions(selectedAsset.width, selectedAsset.height);

          const manipulatedImage = await ImageManipulator.manipulateAsync(
            originalUri,
            targetSize
              ? [
                  {
                    resize: {
                      width: targetSize.width,
                      height: targetSize.height,
                    },
                  },
                ]
              : [],
            {
              compress: 0.9,
              format: ImageManipulator.SaveFormat.JPEG,
              base64: true,
            }
          );

          setImage(manipulatedImage.uri);

          if (manipulatedImage.base64) {
            setImageBase64(manipulatedImage.base64);
          } else {
            const base64 = await FileSystem.readAsStringAsync(manipulatedImage.uri, {
              encoding: FileSystem.EncodingType.Base64,
            });
            setImageBase64(base64);
          }
        }
      }
    } catch (error) {
      Alert.alert("Error", "There was a problem selecting your image");
    }
  };

  // Tao hoac cap nhat bai dang sach - gui len server voi anh da resize
  const handleSubmit = async () => {
    const trimmedTitle = title.trim();
    const trimmedCaption = caption.trim();
    
    if (!trimmedTitle || !trimmedCaption || !rating) {
      if (Platform.OS === "web") {
        alert("Please fill in all required fields (title, caption, and rating)");
      } else {
        Alert.alert("Error", "Please fill in all required fields (title, caption, and rating)");
      }
      return;
    }
    
    if (rating < 1 || rating > 5) {
      if (Platform.OS === "web") {
        alert("Rating must be between 1 and 5");
      } else {
        Alert.alert("Error", "Rating must be between 1 and 5");
      }
      return;
    }

    if (!isEditMode && !imageBase64) {
      if (Platform.OS === "web") {
        alert("Please select an image");
      } else {
        Alert.alert("Error", "Please select an image");
      }
      return;
    }

    if (!token) {
      if (Platform.OS === "web") {
        alert("You must be logged in");
      } else {
        Alert.alert("Error", "You must be logged in to share a book");
      }
      return;
    }

    try {
      setLoading(true);

      const requestBody = {
        title: trimmedTitle,
        caption: trimmedCaption,
        rating: rating.toString(),
      };

      if (imageBase64) {
        let pureBase64 = imageBase64;
        
        // Remove any data URI prefix if present
        if (imageBase64 && typeof imageBase64 === "string") {
          if (imageBase64.includes("base64,")) {
            const parts = imageBase64.split("base64,");
            pureBase64 = parts[parts.length - 1];
          }
          pureBase64 = pureBase64.replace(/^data:image\/[a-z]+;base64,/, '');
        }

        if (!pureBase64 || pureBase64.length === 0) {
          throw new Error("Invalid image data");
        }

        const imageDataUrl = `data:image/jpeg;base64,${pureBase64}`;
        requestBody.image = imageDataUrl;
      }
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 60000);

      const url = isEditMode ? `${API_URL}/books/${bookId}` : `${API_URL}/books`;
      const method = isEditMode ? "PUT" : "POST";

      console.log(`Sending ${method} request to:`, url);

      const response = await fetch(url, {
        method,
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(requestBody),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      let data;
      try {
        data = await response.json();
      } catch (jsonError) {
        throw new Error("Invalid response from server");
      }

      if (!response.ok) {
        throw new Error(data.message || "Something went wrong");
      }

      const successMessage = isEditMode
        ? "Your book recommendation has been updated!"
        : "Your book recommendation has been posted!";

      if (Platform.OS === "web") {
        alert(successMessage);
      } else {
        Alert.alert("Success", successMessage);
      }

      // Reset form
      setTitle("");
      setCaption("");
      setRating(3);
      setImage(null);
      setImageBase64(null);
      setOriginalImageUrl(null);

      if (isEditMode) {
        clearEditParams();
      }
      
      // Navigate back
      router.back();
    } catch (error) {
      let errorMessage = error.message || "Something went wrong";
      
      // Handle network errors
      if (error.message === "Failed to fetch" || error.message.includes("NetworkError") || error.name === "AbortError") {
        if (error.name === "AbortError") {
          errorMessage = "Request timeout. The image might be too large. Please try with a smaller image.";
        } else {
          errorMessage = "Cannot connect to server. Please check if the backend is running on port 3000.";
        }
      }
      
      if (Platform.OS === "web") {
        alert(`Error: ${errorMessage}`);
      } else {
        Alert.alert("Error", errorMessage);
      }
    } finally {
      setLoading(false);
    }
  };

  const renderRatingPicker = () => {
    const stars = [];
    for (let i = 1; i <= 5; i++) {
      stars.push(
        <TouchableOpacity key={i} onPress={() => setRating(i)} style={styles.starButton}>
          <Ionicons
            name={i <= rating ? "star" : "star-outline"}
            size={32}
            color={i <= rating ? "#f4b400" : COLORS.textSecondary}
          />
        </TouchableOpacity>
      );
    }
    return <View style={styles.ratingContainer}>{stars}</View>;
  };

  if (loadingData && isEditMode) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: COLORS.background }}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={{ marginTop: 16, color: COLORS.textSecondary }}>Loading book data...</Text>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <ScrollView contentContainerStyle={styles.container} style={styles.scrollViewStyle}>
        <View style={styles.card}>
          <View style={styles.header}>
            <Text style={styles.title}>
              {isEditMode ? "Edit Book Recommendation" : "Add Book Recommendation"}
            </Text>
            <Text style={styles.subtitle}>
              {isEditMode ? "Update your book recommendation" : "Share your favorite reads with others"}
            </Text>
          </View>

          <View style={styles.form}>
            <View style={styles.formGroup}>
              <Text style={styles.label}>Book Title</Text>
              <View style={styles.inputContainer}>
                <Ionicons
                  name="book-outline"
                  size={20}
                  color={COLORS.textSecondary}
                  style={styles.inputIcon}
                />
                <TextInput
                  style={styles.input}
                  placeholder="Enter book title"
                  placeholderTextColor={COLORS.placeholderText}
                  value={title}
                  onChangeText={setTitle}
                />
              </View>
            </View>

            <View style={styles.formGroup}>
              <Text style={styles.label}>Your Rating</Text>
              {renderRatingPicker()}
            </View>

            <View style={styles.formGroup}>
              <Text style={styles.label}>Book Image {isEditMode && "(optional)"}</Text>
              <TouchableOpacity style={styles.imagePicker} onPress={pickImage}>
                {image ? (
                  <Image source={{ uri: image }} style={styles.previewImage} resizeMode="contain" />
                ) : (
                  <View style={styles.placeholderContainer}>
                    <Ionicons name="image-outline" size={40} color={COLORS.textSecondary} />
                    <Text style={styles.placeholderText}>
                      {isEditMode ? "Tap to change image" : "Tap to select image"}
                    </Text>
                  </View>
                )}
              </TouchableOpacity>
            </View>

            <View style={styles.formGroup}>
              <Text style={styles.label}>Caption</Text>
              <TextInput
                style={styles.textArea}
                placeholder="Write your review or thoughts about this book..."
                placeholderTextColor={COLORS.placeholderText}
                value={caption}
                onChangeText={setCaption}
                multiline
              />
            </View>

            <TouchableOpacity style={styles.button} onPress={handleSubmit} disabled={loading}>
              {loading ? (
                <ActivityIndicator color={COLORS.white} />
              ) : (
                <>
                  <Ionicons
                    name={isEditMode ? "checkmark-circle-outline" : "cloud-upload-outline"}
                    size={20}
                    color={COLORS.white}
                    style={styles.buttonIcon}
                  />
                  <Text style={styles.buttonText}>{isEditMode ? "Update" : "Share"}</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

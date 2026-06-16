import express from "express";
import User from "../models/User.js";
import Book from "../models/Book.js";
import Comment from "../models/Comment.js";
import Notification from "../models/Notification.js";
import cloudinary from "../lib/cloudinary.js";
import protectRoute from "../middleware/auth.middleware.js";

const router = express.Router();

const uploadBase64Image = async (imageData, folder) => {
  if (!imageData || typeof imageData !== "string") {
    throw new Error("Invalid image data");
  }

  let pureBase64 = imageData;
  if (imageData.startsWith("data:image/")) {
    const base64Match = imageData.match(/^data:image\/[a-zA-Z]+;base64,(.+)$/);
    if (base64Match?.[1]) pureBase64 = base64Match[1];
  }
  pureBase64 = pureBase64.replace(/^data:image\/[a-z]+;base64,/, "");

  const imageBuffer = Buffer.from(pureBase64, "base64");

  const uploadResponse = await new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      { resource_type: "image", folder, format: "jpg" },
      (error, result) => {
        if (error) reject(error);
        else resolve(result);
      }
    );
    uploadStream.end(imageBuffer);
  });

  return uploadResponse.secure_url;
};

router.put("/me/avatar", protectRoute, async (req, res) => {
  try {
    const { image } = req.body;
    if (!image) {
      return res.status(400).json({ message: "Avatar image is required" });
    }

    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ message: "User not found" });

    const avatarUrl = await uploadBase64Image(image, "bookworm/avatars");
    user.profileImage = avatarUrl;
    await user.save();

    res.json({
      message: "Avatar updated successfully",
      user: {
        _id: user._id,
        id: user._id,
        username: user.username,
        email: user.email,
        profileImage: user.profileImage,
        createdAt: user.createdAt,
      },
    });
  } catch (error) {
    console.error("Error updating avatar:", error);
    res.status(500).json({ message: "Failed to update avatar" });
  }
});

// Lay thong ke cua nguoi dung hien tai - so luong sach, follower, following
router.get("/me/stats", protectRoute, async (req, res) => {
  try {
    const userId = req.user._id;
    
    const user = await User.findById(userId).select("followers following");
    if (!user) return res.status(404).json({ message: "User not found" });

    const booksCount = await Book.countDocuments({ user: userId });
    const followersCount = user.followers ? user.followers.length : 0;
    const followingCount = user.following ? user.following.length : 0;

    res.json({
      stats: {
        booksCount,
        followersCount,
        followingCount,
      },
    });
  } catch (error) {
    console.error("Error fetching user stats:", error);
    res.status(500).json({ message: "Internal server error" });
  }
});

// Lay thong tin profile cua nguoi dung bao gom danh sach sach da chia se
router.get("/:userId", protectRoute, async (req, res) => {
  try {
    const { userId } = req.params;
    const currentUserId = req.user._id;

    const user = await User.findById(userId).select("-password -email");
    if (!user) return res.status(404).json({ message: "User not found" });

    const books = await Book.find({ user: userId })
      .sort({ createdAt: -1 })
      .populate("user", "username profileImage")
      .populate("likes", "username profileImage");

    const booksWithStats = await Promise.all(
      books.map(async (book) => {
        const bookObj = book.toObject();
        bookObj.likesCount = book.likes ? book.likes.length : 0;
        bookObj.isLiked = book.likes
          ? book.likes.some(
              (like) =>
                like._id?.toString() === currentUserId.toString() ||
                like.toString() === currentUserId.toString()
            )
          : false;

        const commentsCount = await Comment.countDocuments({ book: book._id });
        bookObj.commentsCount = commentsCount;

        return bookObj;
      })
    );

    const isFollowing = user.followers.some(
      (followerId) => followerId.toString() === currentUserId.toString()
    );

    const booksCount = books.length;
    const followersCount = user.followers ? user.followers.length : 0;
    const followingCount = user.following ? user.following.length : 0;

    const isOwnProfile = userId === currentUserId.toString();

    res.json({
      user: {
        _id: user._id,
        username: user.username,
        profileImage: user.profileImage,
        bio: user.bio || "",
        createdAt: user.createdAt,
        isFollowing,
        isOwnProfile,
        stats: {
          booksCount,
          followersCount,
          followingCount,
        },
      },
      books: booksWithStats,
    });
  } catch (error) {
    console.error("Error fetching user profile:", error);
    res.status(500).json({ message: "Internal server error" });
  }
});

// Follow hoac unfollow nguoi dung khac - toggle trang thai follow
router.post("/:userId/follow", protectRoute, async (req, res) => {
  try {
    const { userId } = req.params;
    const currentUserId = req.user._id;

    if (userId === currentUserId.toString()) {
      return res.status(400).json({ message: "You cannot follow yourself" });
    }

    const userToFollow = await User.findById(userId);
    const currentUser = await User.findById(currentUserId);

    if (!userToFollow || !currentUser) {
      return res.status(404).json({ message: "User not found" });
    }

    const isFollowing = userToFollow.followers.some(
      (followerId) => followerId.toString() === currentUserId.toString()
    );

    if (isFollowing) {
      userToFollow.followers = userToFollow.followers.filter(
        (followerId) => followerId.toString() !== currentUserId.toString()
      );
      currentUser.following = currentUser.following.filter(
        (followingId) => followingId.toString() !== userId
      );
      await Notification.deleteOne({
        sender: currentUserId,
        recipient: userToFollow._id,
        type: "follow",
      });
    } else {
      if (!userToFollow.followers.includes(currentUserId)) {
        userToFollow.followers.push(currentUserId);
      }
      if (!currentUser.following.includes(userId)) {
        currentUser.following.push(userId);
      }
      await Notification.create({
        sender: currentUserId,
        recipient: userToFollow._id,
        type: "follow",
        targetId: currentUserId,
        targetType: "user",
      });
    }

    await userToFollow.save();
    await currentUser.save();

    res.json({
      isFollowing: !isFollowing,
      followersCount: userToFollow.followers.length,
    });
  } catch (error) {
    console.error("Error toggling follow:", error);
    res.status(500).json({ message: "Internal server error" });
  }
});

export default router;


import express from "express";
import cloudinary from "../lib/cloudinary.js";
import Book from "../models/Book.js";
import Comment from "../models/Comment.js";
import User from "../models/User.js";
import Notification from "../models/Notification.js";
import protectRoute from "../middleware/auth.middleware.js";

const router = express.Router();

// Tao bai dang sach moi - upload anh len Cloudinary va luu vao database
router.post("/", protectRoute, async (req, res) => {
  try {
    const { title, caption, rating, image } = req.body;

    if (!image || !title || !caption || !rating) {
      return res.status(400).json({ message: "Please provide all fields" });
    }
    
    let uploadResponse;
    try {
      // Check if image is base64 data URL
      if (!image || typeof image !== "string") {
        throw new Error("Invalid image data");
      }
      
      // Extract pure base64 string from data URI
      let pureBase64 = image;
      
      // Remove data URI prefix if present
      if (image.startsWith("data:image/")) {
        const base64Match = image.match(/^data:image\/[a-z]+;base64,(.+)$/);
        if (base64Match && base64Match[1]) {
          pureBase64 = base64Match[1];
        } else {
          // Try to extract after last base64, in case of nested prefixes
          const parts = image.split("base64,");
          pureBase64 = parts[parts.length - 1];
        }
      }
      
      pureBase64 = pureBase64.replace(/^data:image\/[a-z]+;base64,/, '');

      const imageBuffer = Buffer.from(pureBase64, "base64");
      uploadResponse = await new Promise((resolve, reject) => {
        const uploadStream = cloudinary.uploader.upload_stream(
          {
            resource_type: "image",
            folder: "bookworm",
            format: "jpg",
          },
          (error, result) => {
            if (error) {
              reject(error);
            } else {
              resolve(result);
            }
          }
        );
        
        // Write buffer to upload stream
        uploadStream.end(imageBuffer);
      });
      
    } catch (cloudinaryError) {
      const errorMessage = cloudinaryError.message || cloudinaryError.error?.message || "Unknown Cloudinary error";
      return res.status(500).json({ message: "Failed to upload image: " + errorMessage });
    }

    const imageUrl = uploadResponse.secure_url;

    const newBook = new Book({
      title,
      caption,
      rating,
      image: imageUrl,
      user: req.user._id,
    });

    await newBook.save();

    res.status(201).json(newBook);
  } catch (error) {
    console.error("Error creating book:", error);
    res.status(500).json({ message: error.message });
  }
});

// Lay danh sach tat ca bai dang sach voi phan trang, so luong like, comment va trang thai follow
router.get("/", protectRoute, async (req, res) => {
  try {
    const page = req.query.page || 1;
    const limit = req.query.limit || 2;
    const skip = (page - 1) * limit;

    const books = await Book.find()
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate("user", "username profileImage")
      .populate("likes", "username profileImage");

    const currentUser = await User.findById(req.user._id).select("following");
    const followingUserIds = currentUser.following
      ? currentUser.following.map((id) => id.toString())
      : [];

    const booksWithLikes = await Promise.all(
      books.map(async (book) => {
        const bookObj = book.toObject();
        bookObj.likesCount = book.likes ? book.likes.length : 0;
        bookObj.isLiked = book.likes
          ? book.likes.some((like) => like._id?.toString() === req.user._id.toString() || like.toString() === req.user._id.toString())
          : false;

        const commentsCount = await Comment.countDocuments({ book: book._id });
        bookObj.commentsCount = commentsCount;

        const authorId = book.user._id?.toString() || book.user.toString();
        bookObj.isFollowingAuthor = authorId && followingUserIds.includes(authorId);
        
        return bookObj;
      })
    );

    const totalBooks = await Book.countDocuments();

    res.send({
      books: booksWithLikes,
      currentPage: page,
      totalBooks,
      totalPages: Math.ceil(totalBooks / limit),
    });
  } catch (error) {
    console.log("Error in get all books route", error);
    res.status(500).json({ message: "Internal server error" });
  }
});

// Lay danh sach sach cua nguoi dung hien tai
router.get("/user", protectRoute, async (req, res) => {
  try {
    const books = await Book.find({ user: req.user._id }).sort({ createdAt: -1 });
    res.json(books);
  } catch (error) {
    console.error("Get user books error:", error.message);
    res.status(500).json({ message: "Server error" });
  }
});

// Lay chi tiet mot bai dang sach
router.get("/:id", protectRoute, async (req, res) => {
  try {
    const book = await Book.findById(req.params.id)
      .populate("user", "username profileImage")
      .populate("likes", "username profileImage");

    if (!book) {
      return res.status(404).json({ message: "Book not found" });
    }

    const bookObj = book.toObject();
    bookObj.likesCount = book.likes ? book.likes.length : 0;
    bookObj.isLiked = book.likes
      ? book.likes.some(
          (like) =>
            like._id?.toString() === req.user._id.toString() ||
            like.toString() === req.user._id.toString()
        )
      : false;

    const Comment = (await import("../models/Comment.js")).default;
    const commentsCount = await Comment.countDocuments({ book: book._id });
    bookObj.commentsCount = commentsCount;

    res.json(bookObj);
  } catch (error) {
    console.error("Error fetching book:", error);
    res.status(500).json({ message: "Internal server error" });
  }
});

// Xoa bai dang sach - xoa ca anh tren Cloudinary
router.delete("/:id", protectRoute, async (req, res) => {
  try {
    const book = await Book.findById(req.params.id);
    if (!book) return res.status(404).json({ message: "Book not found" });

    if (book.user.toString() !== req.user._id.toString())
      return res.status(401).json({ message: "Unauthorized" });

    if (book.image && book.image.includes("cloudinary")) {
      try {
        const urlParts = book.image.split("/");
        const uploadIndex = urlParts.findIndex((part) => part === "upload");
        if (uploadIndex !== -1 && urlParts[uploadIndex + 2]) {
          const publicIdWithFormat = urlParts.slice(uploadIndex + 2).join("/");
          const publicId = publicIdWithFormat.split(".")[0];
          await cloudinary.uploader.destroy(publicId);
        }
      } catch (deleteError) {
        // Continue with book deletion even if image deletion fails
      }
    }

    await book.deleteOne();

    res.json({ message: "Book deleted successfully" });
  } catch (error) {
    console.log("Error deleting book", error);
    res.status(500).json({ message: "Internal server error" });
  }
});

// Cap nhat thong tin bai dang sach - neu co anh moi thi xoa anh cu va upload anh moi
router.put("/:id", protectRoute, async (req, res) => {
  try {
    const { title, caption, rating, image } = req.body;
    const bookId = req.params.id;

    const book = await Book.findById(bookId);
    if (!book) return res.status(404).json({ message: "Book not found" });

    if (book.user.toString() !== req.user._id.toString())
      return res.status(401).json({ message: "Unauthorized" });
    if (title !== undefined && !title) {
      return res.status(400).json({ message: "Title is required" });
    }
    if (caption !== undefined && !caption) {
      return res.status(400).json({ message: "Caption is required" });
    }
    if (rating !== undefined && (!rating || rating < 1 || rating > 5)) {
      return res.status(400).json({ message: "Rating must be between 1 and 5" });
    }

    if (title !== undefined) book.title = title;
    if (caption !== undefined) book.caption = caption;
    if (rating !== undefined) book.rating = parseInt(rating);

    if (image && image !== book.image && image.startsWith("data:image/")) {
      if (book.image && book.image.includes("cloudinary")) {
        try {
          const urlParts = book.image.split("/");
          const uploadIndex = urlParts.findIndex((part) => part === "upload");
          if (uploadIndex !== -1 && urlParts[uploadIndex + 2]) {
            const publicIdWithFormat = urlParts.slice(uploadIndex + 2).join("/");
            const publicId = publicIdWithFormat.split(".")[0];
            await cloudinary.uploader.destroy(publicId);
          }
        } catch (deleteError) {
          // Continue with update even if old image deletion fails
        }
      }
      let uploadResponse;
      try {
        if (!image || typeof image !== "string") {
          throw new Error("Invalid image data");
        }

        let pureBase64 = image;
        if (image.startsWith("data:image/")) {
          const base64Match = image.match(/^data:image\/[a-z]+;base64,(.+)$/);
          if (base64Match && base64Match[1]) {
            pureBase64 = base64Match[1];
          } else {
            const parts = image.split("base64,");
            pureBase64 = parts[parts.length - 1];
          }
        }
        pureBase64 = pureBase64.replace(/^data:image\/[a-z]+;base64,/, "");

        const imageBuffer = Buffer.from(pureBase64, "base64");

        uploadResponse = await new Promise((resolve, reject) => {
          const uploadStream = cloudinary.uploader.upload_stream(
            {
              resource_type: "image",
              folder: "bookworm",
              format: "jpg",
            },
            (error, result) => {
              if (error) reject(error);
              else resolve(result);
            }
          );
          uploadStream.end(imageBuffer);
        });

        book.image = uploadResponse.secure_url;
      } catch (cloudinaryError) {
        console.error("Cloudinary upload error:", cloudinaryError);
        return res.status(500).json({ message: "Failed to upload image: " + (cloudinaryError.message || "Unknown error") });
      }
    }

    await book.save();
    res.json(book);
  } catch (error) {
    console.error("Error updating book:", error);
    res.status(500).json({ message: "Internal server error" });
  }
});

// Like hoac unlike bai dang sach - toggle trang thai like
router.post("/:id/like", protectRoute, async (req, res) => {
  try {
    const bookId = req.params.id;
    const userId = req.user._id;

    const book = await Book.findById(bookId);
    if (!book) return res.status(404).json({ message: "Book not found" });

    const isLiked = book.likes.some(
      (likeId) => likeId.toString() === userId.toString()
    );

    if (isLiked) {
      book.likes = book.likes.filter(
        (likeId) => likeId.toString() !== userId.toString()
      );
      await Notification.deleteOne({
        sender: userId,
        recipient: book.user,
        type: "like",
        targetId: book._id,
      });
    } else {
      book.likes.push(userId);
      if (book.user.toString() !== userId.toString()) {
        await Notification.create({
          sender: userId,
          recipient: book.user,
          type: "like",
          targetId: book._id,
          targetType: "book",
        });
      }
    }

    await book.save();

    res.json({
      isLiked: !isLiked,
      likesCount: book.likes.length,
    });
  } catch (error) {
    console.error("Error toggling like:", error);
    res.status(500).json({ message: "Internal server error" });
  }
});

// Lay danh sach comment cua bai dang sach voi phan trang
router.get("/:id/comments", protectRoute, async (req, res) => {
  try {
    const bookId = req.params.id;
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    const comments = await Comment.find({ book: bookId })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate("user", "username profileImage");

    const totalComments = await Comment.countDocuments({ book: bookId });

    res.json({
      comments,
      currentPage: page,
      totalComments,
      totalPages: Math.ceil(totalComments / limit),
    });
  } catch (error) {
    console.error("Error fetching comments:", error);
    res.status(500).json({ message: "Internal server error" });
  }
});

// Them comment moi vao bai dang sach
router.post("/:id/comments", protectRoute, async (req, res) => {
  try {
    const { text } = req.body;
    const bookId = req.params.id;
    const userId = req.user._id;

    if (!text || !text.trim()) {
      return res.status(400).json({ message: "Comment text is required" });
    }

    const book = await Book.findById(bookId);
    if (!book) return res.status(404).json({ message: "Book not found" });

    const comment = new Comment({
      text: text.trim(),
      user: userId,
      book: bookId,
    });

    await comment.save();
    await comment.populate("user", "username profileImage");

    if (book.user.toString() !== userId.toString()) {
      await Notification.create({
        sender: userId,
        recipient: book.user,
        type: "comment",
        targetId: book._id,
        targetType: "book",
      });
    }

    res.status(201).json(comment);
  } catch (error) {
    console.error("Error creating comment:", error);
    res.status(500).json({ message: "Internal server error" });
  }
});

// Chinh sua comment - chi nguoi tao comment moi co quyen
router.put("/comments/:commentId", protectRoute, async (req, res) => {
  try {
    const { text } = req.body;
    const commentId = req.params.commentId;
    const userId = req.user._id;

    if (!text || !text.trim()) {
      return res.status(400).json({ message: "Comment text is required" });
    }

    const comment = await Comment.findById(commentId);
    if (!comment) return res.status(404).json({ message: "Comment not found" });

    if (comment.user.toString() !== userId.toString()) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    comment.text = text.trim();
    await comment.save();
    await comment.populate("user", "username profileImage");

    res.json(comment);
  } catch (error) {
    console.error("Error updating comment:", error);
    res.status(500).json({ message: "Internal server error" });
  }
});

// Xoa comment - chi nguoi tao comment moi co quyen
router.delete("/comments/:commentId", protectRoute, async (req, res) => {
  try {
    const commentId = req.params.commentId;
    const userId = req.user._id;

    const comment = await Comment.findById(commentId);
    if (!comment) return res.status(404).json({ message: "Comment not found" });

    if (comment.user.toString() !== userId.toString()) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    await comment.deleteOne();

    res.json({ message: "Comment deleted successfully" });
  } catch (error) {
    console.error("Error deleting comment:", error);
    res.status(500).json({ message: "Internal server error" });
  }
});

export default router;

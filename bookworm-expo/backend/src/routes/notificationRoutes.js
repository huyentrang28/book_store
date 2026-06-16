import express from "express";
import Notification from "../models/Notification.js";
import protectRoute from "../middleware/auth.middleware.js";

const router = express.Router();

router.get("/", protectRoute, async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const skip = (page - 1) * limit;

    const notifications = await Notification.find({ recipient: req.user._id })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate("sender", "username profileImage");

    const notificationsWithTarget = await Promise.all(
      notifications.map(async (notification) => {
        const obj = notification.toObject();
        if (notification.targetType === "book" || !notification.targetType) {
          const Book = (await import("../models/Book.js")).default;
          const book = await Book.findById(notification.targetId)
            .select("image title")
            .lean();
          obj.book = book;
        } else if (notification.targetType === "user") {
          const User = (await import("../models/User.js")).default;
          const user = await User.findById(notification.targetId)
            .select("username profileImage")
            .lean();
          obj.user = user;
        }
        return obj;
      })
    );

    const total = await Notification.countDocuments({ recipient: req.user._id });
    const unreadCount = await Notification.countDocuments({
      recipient: req.user._id,
      read: false,
    });

    res.json({
      notifications: notificationsWithTarget,
      unreadCount,
      currentPage: page,
      totalPages: Math.ceil(total / limit),
    });
  } catch (error) {
    console.error("Error fetching notifications:", error);
    res.status(500).json({ message: "Internal server error" });
  }
});

router.put("/read", protectRoute, async (req, res) => {
  try {
    const { notificationIds } = req.body;

    if (notificationIds && Array.isArray(notificationIds)) {
      await Notification.updateMany(
        {
          _id: { $in: notificationIds },
          recipient: req.user._id,
        },
        { read: true }
      );
    } else {
      await Notification.updateMany(
        { recipient: req.user._id, read: false },
        { read: true }
      );
    }

    const unreadCount = await Notification.countDocuments({
      recipient: req.user._id,
      read: false,
    });

    res.json({ success: true, unreadCount });
  } catch (error) {
    console.error("Error marking notifications as read:", error);
    res.status(500).json({ message: "Internal server error" });
  }
});

router.get("/unread-count", protectRoute, async (req, res) => {
  try {
    const count = await Notification.countDocuments({
      recipient: req.user._id,
      read: false,
    });
    res.json({ unreadCount: count });
  } catch (error) {
    console.error("Error fetching unread count:", error);
    res.status(500).json({ message: "Internal server error" });
  }
});

export default router;

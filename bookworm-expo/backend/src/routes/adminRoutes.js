import express from "express";
import User from "../models/User.js";
import Report from "../models/Report.js";
import Book from "../models/Book.js";
import Comment from "../models/Comment.js";
import Notification from "../models/Notification.js";
import { protectRoute, adminRoute } from "../middleware/auth.middleware.js";

const router = express.Router();

// TEMP: Set admin by email (development only) - REMOVE IN PRODUCTION
router.post("/set-admin", async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ message: "Email is required" });
    }

    const user = await User.findOneAndUpdate(
      { email },
      { $set: { isAdmin: true } },
      { new: true }
    ).select("-password");

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    res.json({ message: "User is now an admin", user });
  } catch (error) {
    console.error("Error setting admin:", error);
    res.status(500).json({ message: "Failed to set admin" });
  }
});

// Get all users (admin only)
router.get("/users", protectRoute, adminRoute, async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const skip = (page - 1) * limit;
    const search = req.query.search || "";
    const filter = req.query.filter || "all";

    let query = {};
    
    if (search) {
      query.$or = [
        { username: { $regex: search, $options: "i" } },
        { email: { $regex: search, $options: "i" } },
      ];
    }

    if (filter === "banned") {
      query.isBanned = true;
    } else if (filter === "active") {
      query.isBanned = false;
    } else if (filter === "admins") {
      query.isAdmin = true;
    }

    const users = await User.find(query)
      .select("-password")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    const total = await User.countDocuments(query);

    const usersWithStats = await Promise.all(
      users.map(async (user) => {
        const booksCount = await Book.countDocuments({ user: user._id });
        const followersCount = user.followers ? user.followers.length : 0;
        return {
          _id: user._id,
          username: user.username,
          email: user.email,
          profileImage: user.profileImage,
          isAdmin: user.isAdmin,
          isBanned: user.isBanned,
          createdAt: user.createdAt,
          stats: {
            booksCount,
            followersCount,
          },
        };
      })
    );

    res.json({
      users: usersWithStats,
      total,
      page,
      totalPages: Math.ceil(total / limit),
    });
  } catch (error) {
    console.error("Error fetching users:", error);
    res.status(500).json({ message: "Failed to fetch users" });
  }
});

// Get user by ID (admin only)
router.get("/users/:userId", protectRoute, adminRoute, async (req, res) => {
  try {
    const user = await User.findById(req.params.userId).select("-password");
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    const books = await Book.find({ user: user._id }).sort({ createdAt: -1 });
    const booksCount = books.length;
    const followersCount = user.followers ? user.followers.length : 0;
    const followingCount = user.following ? user.following.length : 0;

    res.json({
      user: {
        _id: user._id,
        username: user.username,
        email: user.email,
        profileImage: user.profileImage,
        bio: user.bio,
        isAdmin: user.isAdmin,
        isBanned: user.isBanned,
        createdAt: user.createdAt,
        stats: {
          booksCount,
          followersCount,
          followingCount,
        },
      },
      books,
    });
  } catch (error) {
    console.error("Error fetching user:", error);
    res.status(500).json({ message: "Failed to fetch user" });
  }
});

// Ban/Unban user (admin only)
router.patch("/users/:userId/ban", protectRoute, adminRoute, async (req, res) => {
  try {
    const { userId } = req.params;
    const { banned } = req.body;

    const targetUser = await User.findById(userId);
    if (!targetUser) {
      return res.status(404).json({ message: "User not found" });
    }

    if (targetUser.isAdmin) {
      return res.status(400).json({ message: "Cannot ban an admin user" });
    }

    targetUser.isBanned = banned;
    await targetUser.save();

    res.json({
      message: banned ? "User has been banned" : "User has been unbanned",
      user: {
        _id: targetUser._id,
        username: targetUser.username,
        isBanned: targetUser.isBanned,
      },
    });
  } catch (error) {
    console.error("Error banning user:", error);
    res.status(500).json({ message: "Failed to update user ban status" });
  }
});

// Delete user (admin only)
router.delete("/users/:userId", protectRoute, adminRoute, async (req, res) => {
  try {
    const { userId } = req.params;

    const targetUser = await User.findById(userId);
    if (!targetUser) {
      return res.status(404).json({ message: "User not found" });
    }

    if (targetUser.isAdmin) {
      return res.status(400).json({ message: "Cannot delete an admin user" });
    }

    // Delete all related data
    await Book.deleteMany({ user: userId });
    await Comment.deleteMany({ user: userId });
    await Notification.deleteMany({
      $or: [{ sender: userId }, { recipient: userId }],
    });

    // Remove user from followers/following of other users
    await User.updateMany(
      { followers: userId },
      { $pull: { followers: userId } }
    );
    await User.updateMany(
      { following: userId },
      { $pull: { following: userId } }
    );

    // Delete the user
    await User.findByIdAndDelete(userId);

    res.json({ message: "User and all related data deleted successfully" });
  } catch (error) {
    console.error("Error deleting user:", error);
    res.status(500).json({ message: "Failed to delete user" });
  }
});

// Get all reports (admin only)
router.get("/reports", protectRoute, adminRoute, async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const skip = (page - 1) * limit;
    const status = req.query.status || "all";

    let query = {};
    if (status !== "all") {
      query.status = status;
    }

    const reports = await Report.find(query)
      .populate("reporter", "username profileImage")
      .populate("targetId")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    const total = await Report.countDocuments(query);

    const reportsWithDetails = await Promise.all(
      reports.map(async (report) => {
        let targetDetails = null;
        
        if (report.targetType === "user") {
          const targetUser = await User.findById(report.targetId).select("username profileImage isBanned");
          targetDetails = targetUser;
        } else if (report.targetType === "book") {
          const book = await Book.findById(report.targetId).select("title user");
          if (book) {
            const bookUser = await User.findById(book.user).select("username profileImage");
            targetDetails = { ...book.toObject(), author: bookUser };
          }
        } else if (report.targetType === "comment") {
          const comment = await Comment.findById(report.targetId).select("text user book");
          if (comment) {
            const commentUser = await User.findById(comment.user).select("username profileImage");
            targetDetails = { ...comment.toObject(), author: commentUser };
          }
        }

        return {
          _id: report._id,
          reporter: report.reporter,
          targetType: report.targetType,
          targetId: report.targetId,
          targetDetails,
          reason: report.reason,
          description: report.description,
          status: report.status,
          createdAt: report.createdAt,
        };
      })
    );

    res.json({
      reports: reportsWithDetails,
      total,
      page,
      totalPages: Math.ceil(total / limit),
    });
  } catch (error) {
    console.error("Error fetching reports:", error);
    res.status(500).json({ message: "Failed to fetch reports" });
  }
});

// Create report
router.post("/reports", protectRoute, async (req, res) => {
  try {
    const { targetType, targetId, reason, description } = req.body;
    const reporterId = req.user._id;

    if (!targetType || !targetId || !reason) {
      return res.status(400).json({ message: "Missing required fields" });
    }

    const validReasons = ["spam", "harassment", "inappropriate", "fake", "other"];
    if (!validReasons.includes(reason)) {
      return res.status(400).json({ message: "Invalid reason" });
    }

    const existingReport = await Report.findOne({
      reporter: reporterId,
      targetType,
      targetId,
    });

    if (existingReport) {
      return res.status(400).json({ message: "You have already reported this content" });
    }

    const report = await Report.create({
      reporter: reporterId,
      targetType,
      targetId,
      reason,
      description: description || "",
    });

    // Notify all admins about the new report
    const admins = await User.find({ isAdmin: true });
    const notifications = admins.map((admin) => ({
      recipient: admin._id,
      sender: reporterId,
      type: "report",
      targetId: report._id,
      targetType: "book",
    }));
    if (notifications.length > 0) {
      await Notification.insertMany(notifications);
    }

    res.status(201).json({ message: "Report submitted successfully", report });
  } catch (error) {
    console.error("Error creating report:", error);
    res.status(500).json({ message: "Failed to submit report" });
  }
});

// Resolve report (approve or reject) (admin only)
router.patch("/reports/:reportId/resolve", protectRoute, adminRoute, async (req, res) => {
  try {
    const { reportId } = req.params;
    const { status, action } = req.body;

    if (!["approved", "rejected"].includes(status)) {
      return res.status(400).json({ message: "Invalid status" });
    }

    const report = await Report.findById(reportId);
    if (!report) {
      return res.status(404).json({ message: "Report not found" });
    }

    if (report.status !== "pending") {
      return res.status(400).json({ message: "Report has already been resolved" });
    }

    // Perform action based on approval
    if (status === "approved" && action) {
      if (report.targetType === "user") {
        await User.findByIdAndUpdate(report.targetId, { isBanned: true });
      } else if (report.targetType === "book") {
        await Book.findByIdAndDelete(report.targetId);
      } else if (report.targetType === "comment") {
        await Comment.findByIdAndDelete(report.targetId);
      }
    }

    report.status = status;
    report.resolvedBy = req.user._id;
    report.resolvedAt = new Date();
    await report.save();

    res.json({
      message: `Report ${status}`,
      report: {
        _id: report._id,
        status: report.status,
        resolvedAt: report.resolvedAt,
      },
    });
  } catch (error) {
    console.error("Error resolving report:", error);
    res.status(500).json({ message: "Failed to resolve report" });
  }
});

// Get dashboard stats (admin only)
router.get("/stats", protectRoute, adminRoute, async (req, res) => {
  try {
    const totalUsers = await User.countDocuments();
    const totalBooks = await Book.countDocuments();
    const totalComments = await Comment.countDocuments();
    const pendingReports = await Report.countDocuments({ status: "pending" });
    const bannedUsers = await User.countDocuments({ isBanned: true });

    // Recent registrations (last 7 days)
    const weekAgo = new Date();
    weekAgo.setDate(weekAgo.getDate() - 7);
    const recentUsers = await User.countDocuments({ createdAt: { $gte: weekAgo } });

    // Recent books (last 7 days)
    const recentBooks = await Book.countDocuments({ createdAt: { $gte: weekAgo } });

    res.json({
      stats: {
        totalUsers,
        totalBooks,
        totalComments,
        pendingReports,
        bannedUsers,
        recentUsers,
        recentBooks,
      },
    });
  } catch (error) {
    console.error("Error fetching stats:", error);
    res.status(500).json({ message: "Failed to fetch stats" });
  }
});

export default router;

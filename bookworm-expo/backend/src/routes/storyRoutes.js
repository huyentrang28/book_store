import express from "express";
import cloudinary from "../lib/cloudinary.js";
import Story from "../models/Story.js";
import User from "../models/User.js";
import protectRoute from "../middleware/auth.middleware.js";

const router = express.Router();

const extractBase64 = (imageData) => {
  if (!imageData || typeof imageData !== "string") {
    throw new Error("Invalid image data");
  }

  if (imageData.startsWith("data:image/")) {
    const base64Match = imageData.match(/^data:image\/[a-zA-Z]+;base64,(.+)$/);
    if (base64Match?.[1]) return base64Match[1];
    const parts = imageData.split("base64,");
    return parts[parts.length - 1];
  }

  return imageData;
};

const uploadBase64Image = async (imageData, folder) => {
  const pureBase64 = extractBase64(imageData).replace(/^data:image\/[a-z]+;base64,/, "");
  const imageBuffer = Buffer.from(pureBase64, "base64");

  const uploadResponse = await new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        resource_type: "image",
        folder,
        format: "jpg",
      },
      (error, result) => {
        if (error) reject(error);
        else resolve(result);
      }
    );
    uploadStream.end(imageBuffer);
  });

  return uploadResponse.secure_url;
};

router.get("/", protectRoute, async (req, res) => {
  try {
    const currentUser = await User.findById(req.user._id).select("following");
    const relatedUsers = [req.user._id, ...(currentUser?.following || [])];

    const stories = await Story.find({
      user: { $in: relatedUsers },
      expiresAt: { $gt: new Date() },
    })
      .sort({ createdAt: -1 })
      .populate("user", "username profileImage");

    // Group by user — IG/FB style: all segments under one user header
    const grouped = {};
    stories.forEach((story) => {
      const uid = story.user._id.toString();
      if (!grouped[uid]) {
        grouped[uid] = {
          user: story.user,
          stories: [],
        };
      }
      const isSeen = story.viewedBy.some(
        (v) =>
          v._id?.toString() === req.user._id.toString() ||
          v.toString() === req.user._id.toString()
      );
      grouped[uid].stories.push({ ...story.toObject(), isSeen });
    });

    const storyGroups = Object.values(grouped);
    // Sort groups: own story first, then by most recent segment
    storyGroups.sort((a, b) => {
      const aIsOwn = a.user._id.toString() === req.user._id.toString();
      const bIsOwn = b.user._id.toString() === req.user._id.toString();
      if (aIsOwn && !bIsOwn) return -1;
      if (!aIsOwn && bIsOwn) return 1;
      const aLatest = a.stories[0]?.createdAt || 0;
      const bLatest = b.stories[0]?.createdAt || 0;
      return new Date(bLatest) - new Date(aLatest);
    });

    res.json(storyGroups);
  } catch (error) {
    console.error("Error fetching stories:", error);
    res.status(500).json({ message: "Internal server error" });
  }
});

router.post("/:storyId/view", protectRoute, async (req, res) => {
  try {
    const { storyId } = req.params;
    const story = await Story.findById(storyId);
    if (!story) return res.status(404).json({ message: "Story not found" });

    const hasViewed = story.viewedBy.some(
      (v) => v.toString() === req.user._id.toString()
    );
    if (!hasViewed) {
      story.viewedBy.push(req.user._id);
      await story.save();
    }

    res.json({ message: "View recorded" });
  } catch (error) {
    console.error("Error recording view:", error);
    res.status(500).json({ message: "Internal server error" });
  }
});

router.get("/me", protectRoute, async (req, res) => {
  try {
    const myStories = await Story.find({
      user: req.user._id,
      expiresAt: { $gt: new Date() },
    })
      .sort({ createdAt: -1 })
      .populate("user", "username profileImage");

    const storiesWithViewCount = myStories.map((story) => {
      const storyObj = story.toObject();
      storyObj.viewCount = story.viewedBy ? story.viewedBy.length : 0;
      return storyObj;
    });

    // Group by user (same shape as GET /)
    const myUser = await User.findById(req.user._id).select("username profileImage");
    res.json([{ user: myUser, stories: storiesWithViewCount }]);
  } catch (error) {
    console.error("Error fetching my stories:", error);
    res.status(500).json({ message: "Internal server error" });
  }
});

router.post("/", protectRoute, async (req, res) => {
  try {
    const { image, caption = "" } = req.body;
    if (!image) {
      return res.status(400).json({ message: "Story image is required" });
    }

    const imageUrl = await uploadBase64Image(image, "bookworm/stories");
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

    const story = await Story.create({
      user: req.user._id,
      image: imageUrl,
      caption: caption.trim(),
      expiresAt,
    });

    await story.populate("user", "username profileImage");
    res.status(201).json(story);
  } catch (error) {
    console.error("Error creating story:", error);
    res.status(500).json({ message: "Failed to create story" });
  }
});

router.get("/:storyId/viewers", protectRoute, async (req, res) => {
  try {
    const { storyId } = req.params;
    const story = await Story.findById(storyId)
      .populate("viewedBy", "username profileImage");

    if (!story) return res.status(404).json({ message: "Story not found" });

    if (story.user.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "You can only view viewers of your own stories" });
    }

    res.json({
      viewers: story.viewedBy || [],
      totalViews: story.viewedBy ? story.viewedBy.length : 0,
    });
  } catch (error) {
    console.error("Error fetching story viewers:", error);
    res.status(500).json({ message: "Internal server error" });
  }
});

router.delete("/:storyId", protectRoute, async (req, res) => {
  try {
    const story = await Story.findById(req.params.storyId);
    if (!story) return res.status(404).json({ message: "Story not found" });

    if (story.user.toString() !== req.user._id.toString()) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    if (story.image && story.image.includes("cloudinary")) {
      const urlParts = story.image.split("/");
      const uploadIndex = urlParts.findIndex((part) => part === "upload");
      if (uploadIndex !== -1 && urlParts[uploadIndex + 2]) {
        const publicIdWithFormat = urlParts.slice(uploadIndex + 2).join("/");
        const publicId = publicIdWithFormat.split(".")[0];
        await cloudinary.uploader.destroy(publicId);
      }
    }

    await story.deleteOne();
    res.json({ message: "Story deleted successfully" });
  } catch (error) {
    console.error("Error deleting story:", error);
    res.status(500).json({ message: "Internal server error" });
  }
});

export default router;

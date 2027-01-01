import express from "express";
import { protectRoute } from "../middlware/auth.middeleware.js";
import {
  getUsersForSidebar,
  sendMessage,
  getMessages,
  editMessage,
  deleteMessage,
  getUnreadCounts,
  markMessagesAsRead,
} from "../controllers/message.controller.js";

const router = express.Router();

router.get("/users", protectRoute, getUsersForSidebar);
router.get("/unread-counts", protectRoute, getUnreadCounts);
router.patch("/read/:senderId", protectRoute, markMessagesAsRead);
router.post("/send/:id", protectRoute, sendMessage);
router.patch("/:messageId", protectRoute, editMessage);
router.delete("/:messageId", protectRoute, deleteMessage);
router.get("/:id", protectRoute, getMessages);

export default router;

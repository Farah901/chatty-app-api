import mongoose from "mongoose";
import User from "../models/user.model.js";
import Message from "../models/message.model.js";
import cloudinary from "../lib/cloudinary.js";
import { getReceiverSocketId, io } from "../lib/socket.js";

const notifyParticipants = (message, event, payload) => {
  const participantIds = [
    String(message.senderId),
    String(message.receiverId),
  ];

  participantIds.forEach((userId) => {
    const socketId = getReceiverSocketId(userId);
    if (socketId) io.to(socketId).emit(event, payload);
  });
};

export const getUsersForSidebar = async (req, res) => {
  try {
    const filteredUsers = await User
      .find({ _id: { $ne: req.user._id } })
      .select("-password");

    res.status(200).json(filteredUsers);
  } catch (error) {
    console.log("Error in getUsersForSidebar:", error.message);
    res.status(500).json({ error: "Internal Server Error" });
  }
};

export const getMessages = async (req, res) => {
  try {
    const { id: userToChatId } = req.params;
    const myId = req.user._id;

    const messages = await Message.find({
      $or: [
        { senderId: myId, receiverId: userToChatId },
        { senderId: userToChatId, receiverId: myId },
      ],
    }).sort({ createdAt: 1 });

    res.status(200).json(messages);
  } catch (error) {
    console.log("Error in getMessages:", error.message);
    res.status(500).json({ error: "Internal Server Error" });
  }
};

export const sendMessage = async (req, res) => {
  try {
    const { text, image } = req.body;
    const { id: receiverId } = req.params;
    const senderId = req.user._id;

    let imageUrl;

    if (image) {
      const uploadResponse = await cloudinary.uploader.upload(image);
      imageUrl = uploadResponse.secure_url;
    }

    const newMessage = new Message({
      senderId,
      receiverId,
      text,
      image: imageUrl,
    });

    await newMessage.save();

    const receiverSocketId = getReceiverSocketId(receiverId);
    if (receiverSocketId) {
      io.to(receiverSocketId).emit("newMessage", newMessage);
    }

    res.status(200).json(newMessage);
  } catch (error) {
    console.log("Error in sendMessage:", error.message);
    res.status(500).json({ error: "Internal Server Error in send msg" });
  }
};

export const editMessage = async (req, res) => {
  try {
    const { messageId } = req.params;
    const { text } = req.body;

    if (typeof text !== "string" || !text.trim()) {
      return res.status(400).json({ message: "Message text cannot be empty" });
    }

    const message = await Message.findOneAndUpdate(
      { _id: messageId, senderId: req.user._id },
      { $set: { text: text.trim() } },
      { new: true, runValidators: true }
    );

    if (!message) {
      return res.status(404).json({
        message: "Message not found or you are not allowed to edit it",
      });
    }

    notifyParticipants(message, "messageUpdated", message);
    res.status(200).json(message);
  } catch (error) {
    console.log("Error in editMessage:", error.message);
    res.status(500).json({ message: "Internal Server Error" });
  }
};

export const deleteMessage = async (req, res) => {
  try {
    const { messageId } = req.params;

    const message = await Message.findOneAndDelete({
      _id: messageId,
      senderId: req.user._id,
    });

    if (!message) {
      return res.status(404).json({
        message: "Message not found or you are not allowed to delete it",
      });
    }

    notifyParticipants(message, "messageDeleted", {
      messageId: String(message._id),
    });

    res.status(200).json({
      message: "Message deleted successfully",
      messageId: String(message._id),
    });
  } catch (error) {
    console.log("Error in deleteMessage:", error.message);
    res.status(500).json({ message: "Internal Server Error" });
  }
};

export const getUnreadCounts = async (req, res) => {
  try {
    const unreadMessages = await Message.aggregate([
      {
        $match: {
          receiverId: new mongoose.Types.ObjectId(String(req.user._id)),
          seen: false,
        },
      },
      {
        $group: {
          _id: "$senderId",
          count: { $sum: 1 },
        },
      },
    ]);

    const counts = {};
    unreadMessages.forEach((item) => {
      counts[String(item._id)] = item.count;
    });

    res.status(200).json(counts);
  } catch (error) {
    console.log("Error in getUnreadCounts:", error.message);
    res.status(500).json({ message: "Could not load unread counts" });
  }
};

export const markMessagesAsRead = async (req, res) => {
  try {
    const { senderId } = req.params;

    const filter = {
      senderId,
      receiverId: req.user._id,
      seen: false,
    };

    const unreadMessages = await Message.find(filter).select("_id");

    if (unreadMessages.length > 0) {
      await Message.updateMany(filter, { $set: { seen: true } });

      const messageIds = unreadMessages.map((message) =>
        String(message._id)
      );

      const senderSocketId = getReceiverSocketId(senderId);

      if (senderSocketId) {
        io.to(senderSocketId).emit("messagesSeen", {
          messageIds,
          seenBy: String(req.user._id),
        });
      }

      return res.status(200).json({ messageIds });
    }

    res.status(200).json({ messageIds: [] });
  } catch (error) {
    console.log("Error in markMessagesAsRead:", error.message);
    res.status(500).json({ message: "Could not mark messages as read" });
  }
};


// server.js

import dotenv from "dotenv";
import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import { connectDB } from "./lib/db.js";

import authRoutes from "./routes/auth.route.js";
import messageRoutes from "./routes/message.route.js";
import { app, server } from "./lib/socket.js"; // âœ… use app/server from lib

dotenv.config();

const PORT = process.env.PORT || 5001;


// Middleware
app.use(express.json());
app.use(cookieParser());
const allowedOrigins = [
  "http://localhost:5173",
  "https://chatty-app-rho.vercel.app",
  "https://chatty-nndb3zjsw-farah901s-projects.vercel.app",
];

app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    return callback(new Error("Not allowed by CORS"));
  },
  credentials: true,
}));

// Routes
app.use("/api/auth", authRoutes);
app.use("/api/messages", messageRoutes);



// Start server
server.listen(PORT, () => {
  console.log(`ðŸš€ Server running on http://localhost:${PORT}`);
  connectDB();
});



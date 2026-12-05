require("dotenv").config();
const express = require("express");
const cors = require("cors");

const authRoutes = require("./routes/auth");
const workerRoutes = require("./routes/worker");
const adminRoutes = require("./routes/admin");
const setupRoutes = require("./routes/setup");

const app = express();

app.use(cors());
app.use(express.json());

app.use("/api/auth", authRoutes);
app.use("/api/worker", workerRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/setup", setupRoutes);

app.get("/api/health", (req, res) => res.json({ status: "ok" }));

module.exports = app;

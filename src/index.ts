import express from "express";
import cors from "cors";
import path, { dirname } from "path";
import { fileURLToPath } from "url";
import apiRoutes from "./routes/api.js";
import proxyRoutes from "./routes/proxy.js";

const app = express();
const PORT = parseInt(process.env.PORT || "5521", 10);

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

// API routes
app.use("/api", apiRoutes);
app.use("/api", proxyRoutes);

// Serve the main page
app.get("/", (_req, res) => {
    res.sendFile(path.join(__dirname, "public", "index.html"));
});

// Serve the reader page
app.get("/reader", (_req, res) => {
    res.sendFile(path.join(__dirname, "public", "reader.html"));
});

app.listen(PORT, () => {
    console.log(`\n⚔️  Novel Lore is running at http://localhost:${PORT}\n`);
});

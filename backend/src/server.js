import cors from "cors";
import express from "express";
import pool from "./db/connection.js";

const app = express();
app.use(cors());
const PORT = process.env.PORT || 5000;

app.get("/api/v1/health", async (req, res) => {
    try {
        await pool.query("SELECT 1");

        res.status(200).json({
            status: "ok",
            database: "connected"
        });
    } catch (error) {
        res.status(503).json({
            status: "error",
            database: "disconnected"
        });
    }
});

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
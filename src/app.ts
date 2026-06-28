import express from "express";
import cors from "cors";
import cookiePareser from "cookie-parser";

const app = express();

app.use(express.json());
app.use(express.urlencoded({ extended: true, limit: "16kb" }));
app.use(express.static("public"));

app.use(cookiePareser());

// CORS configuration
app.use(
    cors({
        origin: process.env.CORS_ORIGIN!?.split(",") || "http://localhost:5173",
        credentials: true,
        methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allowedHeaders: ["Authorization", "Content-Type"],
    }),
);

app.get("/", (_, res) => {
    res.send("Welcome to Project Management System");
});

import authRouter from "./routes/auth.route";
import healthCheckRouter from "./routes/healthCheck.route";

app.use("/api/v1/healthCheck", healthCheckRouter);
app.use("/api/v1/auth", authRouter);

export default app;

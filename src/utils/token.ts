import jwt from "jsonwebtoken";
import type { Secret, SignOptions } from "jsonwebtoken";
import crypto from "crypto";

export const generateAccessToken = (
    userId: string,
    email: string,
    username: string,
) => {
    return jwt.sign(
        { userId: userId, email: email, username: username },
        process.env.ACCESS_TOKEN_SECRET as Secret,
        {
            expiresIn: process.env
                .ACCESS_TOKEN_EXPIRY as SignOptions["expiresIn"],
        },
    );
};

export const generateRefreshToken = (userId: string) => {
    return jwt.sign({ userId }, process.env.REFRESH_TOKEN_SECRET as Secret, {
        expiresIn: process.env.REFRESH_TOKEN_EXPIRY as SignOptions["expiresIn"],
    });
};

export const generateTemporaryToken = () => {
    const unHashedToken = crypto.randomBytes(20).toString("hex");

    const hashedToken = crypto
        .createHash("sha256")
        .update(unHashedToken)
        .digest("hex");

    const tokenExpiry = Date.now() + 20 * 60 * 1000; // 20 mins

    return { unHashedToken, hashedToken, tokenExpiry };
};

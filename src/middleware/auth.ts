import type { NextFunction, Request, Response } from "express";
import { asyncHandler } from "../utils/AsyncHandler";
import { ApiError } from "../utils/ApiError";
import jwt from "jsonwebtoken";
import type { User } from "@prisma/client";
import { prisma } from "../db/prisma";

declare global {
    namespace Express {
        interface Request {
            user?: Omit<
                User,
                | "password"
                | "refreshToken"
                | "forgotPasswordToken"
                | "forgotPasswordExpiry"
                | "emailVerificationToken"
                | "emailVerificationExpiry"
            >;
        }
    }
}

export const verifyJWT = asyncHandler(
    async (req: Request, res: Response, next: NextFunction) => {
        const token =
            req.cookies?.accessToken ||
            req.header("Authorization")?.replace("Bearer ", "");

        if (!token) throw new ApiError(401, "Unauthorized Request");

        try {
            const decodedToken = jwt.verify(
                token!,
                process.env.ACCESS_TOKEN_SECRET!,
            ) as jwt.JwtPayload;

            // console.log("Decoded:", decodedToken);

            const userId = decodedToken.userId;

            if (!userId) throw new ApiError(401, "Unauthorized Request");

            const user = await prisma.user.findUnique({
                where: {
                    id: userId,
                },
                omit: {
                    password: true,
                    refreshToken: true,
                    forgotPasswordToken: true,
                    forgotPasswordExpiry: true,
                    emailVerificationToken: true,
                    emailVerificationExpiry: true,
                },
            });

            if (!user) throw new ApiError(401, "Invalid Access Token");

            req.user = user;

            next();
        } catch (error) {
            throw new ApiError(401, "Invalid Access Token Request");
        }
    },
);

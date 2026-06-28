import type { Request, Response } from "express";
import { prisma } from "../db/prisma";
import { ApiResponse } from "../utils/ApiResponse";
import { ApiError } from "../utils/ApiError";
import { asyncHandler } from "../utils/AsyncHandler";
import bcrypt from "bcrypt";
import {
    generateAccessToken,
    generateRefreshToken,
    generateTemporaryToken,
} from "../utils/token";
import {
    emailVerificationMailgenContent,
    sendEmail,
} from "../services/mail.service";

export const generateAccessAndRefreshToken = async (
    userId: string,
): Promise<{ accessToken: string; refreshToken: string }> => {
    try {
        const user = await prisma.user.findUnique({
            where: {
                id: userId,
            },
        });

        if (!user) {
            throw new ApiError(404, "User not found");
        }

        const accessToken = generateAccessToken(user.id);
        const refreshToken = generateRefreshToken(user.id);

        // Save refreshToken in the Database
        await prisma.user.update({
            where: {
                id: user.id,
            },
            data: {
                refreshToken,
            },
        });

        return {
            accessToken,
            refreshToken,
        };
    } catch (error) {
        throw new ApiError(
            500,
            "Something went wrong while Generating Access and Refresh Tokens",
        );
    }
};

export const registerUser = asyncHandler(
    async (req: Request, res: Response) => {
        const { username, email, password, fullName } = req.body;

        const existingUser = await prisma.user.findFirst({
            where: {
                OR: [{ email }, { username }],
            },
        });

        if (existingUser) {
            throw new ApiError(409, "User already exists.");
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const { unHashedToken, hashedToken, tokenExpiry } =
            generateTemporaryToken();

        const user = await prisma.user.create({
            data: {
                username,
                email,
                fullName,
                password: hashedPassword,

                isEmailVerified: false,

                emailVerificationToken: hashedToken,
                emailVerificationExpiry: new Date(tokenExpiry),
            },
        });

        const { accessToken, refreshToken } =
            await generateAccessAndRefreshToken(user.id);

        await sendEmail({
            email: user.email,
            subject: "Please Verify Your Email",
            mailgenContent: emailVerificationMailgenContent(
                user.fullName,
                `${req.protocol}://${req.get("host")}/api/v1/users/verify-email/${unHashedToken}`,
            ),
        });

        return res
            .status(201)
            .cookie("accessToken", accessToken, {
                httpOnly: true,
                secure: process.env.NODE_ENV === "production",
                sameSite: "strict",
            })
            .cookie("refreshToken", refreshToken, {
                httpOnly: true,
                secure: process.env.NODE_ENV === "production",
                sameSite: "strict",
            })
            .json(
                new ApiResponse(
                    201,
                    {
                        user: {
                            id: user.id,
                            username: user.username,
                            email: user.email,
                            fullName: user.fullName,
                            avatar: user.avatar,
                            isEmailVerified: user.isEmailVerified,
                            createdAt: user.createdAt,
                            updatedAt: user.updatedAt,
                        },
                    },
                    "User registered successfully and verification email has been sent to your email",
                ),
            );
    },
);

export const loginUser = asyncHandler(async (req: Request, res: Response) => {
    const { email, password } = req.body;

    if (!email) throw new ApiError(400, "Email is required");

    const user = await prisma.user.findUnique({
        where: {
            email,
        },
    });

    if (!user) throw new ApiError(404, "User does not exist");

    const isPasswordValid = await bcrypt.compare(password, user.password);

    if (!isPasswordValid) throw new ApiError(400, "Invalid Credentials");

    const { accessToken, refreshToken } = await generateAccessAndRefreshToken(
        user.id,
    );

    const loggedInUser = await prisma.user.findFirst({
        where: { id: user.id },
        select: {
            id: true,
            username: true,
            email: true,
            fullName: true,
            avatar: true,
            isEmailVerified: true,
            createdAt: true,
            updatedAt: true,
        },
    });

    const options = {
        httpOnly: true,
        secure: true,
    };

    return res
        .status(200)
        .cookie("accessToken", accessToken, options)
        .cookie("refreshToken", refreshToken, options)
        .json(
            new ApiResponse(
                200,
                {
                    user: loggedInUser,
                    accessToken,
                    refreshToken,
                },
                "User Logged in successfully.",
            ),
        );
});

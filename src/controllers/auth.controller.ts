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
    forgotPasswordMailgenContent,
    sendEmail,
} from "../services/mail.service";
import crypto from "crypto";
import jwt from "jsonwebtoken";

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

        const accessToken = generateAccessToken(
            user.id,
            user.email,
            user.username,
        );

        // console.log(jwt.decode(accessToken));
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

        const options = {
            httpOnly: true,
            secure: true,
        };

        return res
            .status(201)
            .cookie("accessToken", accessToken, options)
            .cookie("refreshToken", refreshToken, options)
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

export const logoutUser = asyncHandler(async (req: Request, res: Response) => {
    await prisma.user.update({
        where: {
            id: req.user?.id,
        },
        data: {
            refreshToken: null,
        },
    });

    const options = {
        httpOnly: true,
        secure: true,
    };

    return res
        .status(200)
        .clearCookie("accessToken", options)
        .clearCookie("refreshToken", options)
        .json(new ApiResponse(200, "User Logged out successfully."));
});

export const getCurrentUser = asyncHandler(
    async (req: Request, res: Response) => {
        return res
            .status(200)
            .json(
                new ApiResponse(
                    200,
                    req.user,
                    "Current user fetched Successfully.",
                ),
            );
    },
);

export const verifyEmail = asyncHandler(async (req: Request, res: Response) => {
    const { verificationToken } = req.params;
    const token = Array.isArray(verificationToken)
        ? verificationToken[0]
        : verificationToken;

    if (!token) {
        throw new ApiError(400, "Email verification token is missing.");
    }

    const hashedToken = crypto.createHash("sha256").update(token).digest("hex");

    const user = await prisma.user.findFirst({
        where: {
            emailVerificationToken: hashedToken,
            emailVerificationExpiry: {
                gt: new Date(), // greater than current time
            },
        },
    });

    if (!user)
        throw new ApiError(
            400,
            "Email verification token is invalid or expired.",
        );

    await prisma.user.update({
        where: {
            id: user.id,
        },
        data: {
            isEmailVerified: true,
            emailVerificationToken: null,
            emailVerificationExpiry: null,
        },
    });

    return res
        .status(200)
        .json(
            new ApiResponse(
                200,
                { isEmailVerified: true },
                "Email verified successfully.",
            ),
        );
});

export const resendEmailVerification = asyncHandler(
    async (req: Request, res: Response) => {
        const user = await prisma.user.findUnique({
            where: {
                id: req.user?.id,
            },
        });

        if (!user) throw new ApiError(404, "User does not exist.");

        if (user.isEmailVerified)
            throw new ApiError(409, "Email is already verified.");

        const { unHashedToken, hashedToken, tokenExpiry } =
            generateTemporaryToken();

        await prisma.user.update({
            where: {
                id: user.id,
            },
            data: {
                emailVerificationToken: hashedToken,
                emailVerificationExpiry: new Date(tokenExpiry),
            },
        });

        await sendEmail({
            email: user.email,
            subject: "Please Verify Your Email",
            mailgenContent: emailVerificationMailgenContent(
                user.fullName,
                `${req.protocol}://${req.get("host")}/api/v1/users/verify-email/${unHashedToken}`,
            ),
        });

        res.status(200).json(
            new ApiResponse(
                200,
                {},
                "Verification email has been sent successfully.",
            ),
        );
    },
);

export const refreshAccessToken = asyncHandler(
    async (req: Request, res: Response) => {
        const incommingRefreshToken =
            req.cookies.refreshToken || req.body.refreshToken;

        if (!incommingRefreshToken)
            throw new ApiError(401, "Unauthorized access.");

        try {
            const decodedToken = jwt.verify(
                incommingRefreshToken,
                process.env.REFRESH_TOKEN_SECRET!,
            ) as jwt.JwtPayload;

            const userId = decodedToken.userId;

            if (!userId) throw new ApiError(401, "Unauthorized Request");

            const user = await prisma.user.findUnique({
                where: {
                    id: userId,
                },
            });

            if (!user) throw new ApiError(401, "Invalid Access Token");

            if (incommingRefreshToken !== user.refreshToken)
                throw new ApiResponse(401, "Refresh Token is expireed.");

            const options = {
                httpOnly: true,
                secure: true,
            };

            const { accessToken, refreshToken: newRefreshToken } =
                await generateAccessAndRefreshToken(user.id);

            await prisma.user.update({
                where: {
                    id: user.id,
                },
                data: {
                    refreshToken: newRefreshToken,
                },
            });

            return res
                .status(200)
                .cookie("accessToken", accessToken, options)
                .cookie("refreshToken", newRefreshToken, options)
                .json(
                    new ApiResponse(
                        200,
                        { accessToken, refreshToken: newRefreshToken },
                        "Access token refreshed.",
                    ),
                );
        } catch (error) {
            throw new ApiError(401, "Invalid refresh token.");
        }
    },
);

export const forgotPasswordRequest = asyncHandler(
    async (req: Request, res: Response) => {
        const { email } = req.body;

        const user = await prisma.user.findUnique({
            where: {
                email,
            },
        });

        if (!user) throw new ApiError(404, "User does't exist.");

        const { unHashedToken, hashedToken, tokenExpiry } =
            generateTemporaryToken();

        await prisma.user.update({
            where: {
                email,
            },
            data: {
                forgotPasswordToken: hashedToken,
                forgotPasswordExpiry: new Date(tokenExpiry),
            },
        });

        await sendEmail({
            email: user.email,
            subject: "Password reset request",
            mailgenContent: forgotPasswordMailgenContent(
                user.fullName,
                `${process.env.FORGOT_PASSWORD_REDIRECT_URL}/${unHashedToken}`,
            ),
        });

        return res
            .status(200)
            .json(
                new ApiResponse(
                    200,
                    {},
                    "Password reset mail has been sent on your Email.",
                ),
            );
    },
);

export const resetForgotPassword = asyncHandler(
    async (req: Request, res: Response) => {
        const { resetToken } = req.params;
        const { newPassword } = req.body;

        const token = Array.isArray(resetToken) ? resetToken[0] : resetToken;

        if (!token) {
            throw new ApiError(400, "Email verification token is missing.");
        }

        let hashedToken = crypto
            .createHash("sha256")
            .update(token)
            .digest("hex");

        const user = await prisma.user.findFirst({
            where: {
                forgotPasswordToken: hashedToken,
                forgotPasswordExpiry: {
                    gt: new Date(),
                },
            },
        });

        if (!user) throw new ApiError(489, "Token is invalid or expired.");

        const hashedPassword = await bcrypt.hash(newPassword, 10);

        await prisma.user.update({
            where: {
                id: user.id,
            },
            data: {
                password: hashedPassword,
                forgotPasswordToken: null,
                forgotPasswordExpiry: null,
            },
        });

        return res
            .status(200)
            .json(new ApiResponse(200, {}, "Password reset Successfully."));
    },
);

export const changeCurrentPassword = asyncHandler(
    async (req: Request, res: Response) => {
        const { oldPassword, newPassword } = req.body;

        if (!req.user) {
            throw new ApiError(401, "Unauthorized request.");
        }

        const user = await prisma.user.findUnique({
            where: {
                id: req.user.id,
            },
        });

        if (!user) {
            throw new ApiError(404, "User not found.");
        }

        const isPasswordCorrect = await bcrypt.compare(
            oldPassword,
            user.password,
        );

        if (!isPasswordCorrect) {
            throw new ApiError(400, "Old Password is incorrect.");
        }

        const hashedPassword = await bcrypt.hash(newPassword, 10);

        await prisma.user.update({
            where: {
                id: user.id,
            },
            data: {
                password: hashedPassword,
            },
        });

        return res
            .status(200)
            .json(new ApiResponse(200, {}, "Password changed successfully."));
    },
);
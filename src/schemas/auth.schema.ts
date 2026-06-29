import { z } from "zod";

export const registerUserSchema = z.object({
    username: z
        .string("Username is required")
        .min(3, "Username must be at least 3 characters")
        .trim()
        .toLowerCase(),

    email: z
        .string("Email is required")
        .email("Invalid email address")
        .trim()
        .toLowerCase(),

    fullName: z
        .string("Full Name is required")
        .min(3, "Full name must be at least 3 characters")
        .trim(),

    password: z
        .string("Password is required")
        .min(6, "Password must be at least 6 characters"),

    avatar: z.any().optional(), // multer will provide this
});

export type RegisterUserInput = z.infer<typeof registerUserSchema>;

export const loginUserSchema = z.object({
    email: z
        .string("Email is required")
        .email("Invalid email address")
        .trim()
        .toLowerCase(),

    password: z
        .string("Password is required")
        .min(6, "Password must be at least 6 characters"),
});

export type LoginUserInput = z.infer<typeof loginUserSchema>;

export const userChangeCurrentPasswordSchema = z.object({
    oldPassword: z
        .string("Old Password is required")
        .trim()
        .min(6, "Password must be at least 6 characters"),

    newPassword: z
        .string("New Password is required")
        .trim()
        .min(6, "Password must be at least 6 characters"),
});

export type userChangeCurrentPasswordInput = z.infer<
    typeof userChangeCurrentPasswordSchema
>;

export const userForgotPasswordSchema = z.object({
    email: z
        .string("Email is required")
        .email("Invalid email address")
        .trim()
        .toLowerCase(),
});

export type userForgotPasswordInput = z.infer<typeof userForgotPasswordSchema>;

export const userResetForgotPasswordSchema = z.object({
    newPassword: z
        .string("New Password is required")
        .trim()
        .min(6, "Password must be at least 6 characters"),
})

export type userResetForgotPasswordInput = z.infer<typeof userResetForgotPasswordSchema>;

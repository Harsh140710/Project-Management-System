import { Router } from "express";
import { validate } from "../middleware/validate";
import {
    registerUserSchema,
    loginUserSchema,
    userForgotPasswordSchema,
    userResetForgotPasswordSchema,
    userChangeCurrentPasswordSchema,
} from "../schemas/auth.schema";
import {
    changeCurrentPassword,
    forgotPasswordRequest,
    getCurrentUser,
    loginUser,
    logoutUser,
    refreshAccessToken,
    registerUser,
    resendEmailVerification,
    resetForgotPassword,
    verifyEmail,
} from "../controllers/auth.controller";
import { verifyJWT } from "../middleware/auth";

const router = Router();

// unsecured routes
router.post("/register", validate(registerUserSchema), registerUser);
router.post("/login", validate(loginUserSchema), loginUser);
router.get("/verify-email/:verificationToken", verifyEmail);
router.post("/refresh-token", refreshAccessToken);
router.post(
    "/forgot-password",
    validate(userForgotPasswordSchema),
    forgotPasswordRequest,
);
router.post(
    "/reset-password/:resetToken",
    validate(userResetForgotPasswordSchema),
    resetForgotPassword,
);

// secure routes
router.post("/logout", verifyJWT, logoutUser);
router.get("/current-user", verifyJWT, getCurrentUser);
router.post(
    "/change-password",
    verifyJWT,
    validate(userChangeCurrentPasswordSchema),
    changeCurrentPassword,
);
router.post("/resend-email-verificatin", verifyJWT, resendEmailVerification);

export default router;

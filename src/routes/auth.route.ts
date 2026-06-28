import { Router } from "express";
import { validate } from "../middleware/validate";
import { registerUserSchema, loginUserSchema } from "../schemas/auth.schema";
import { loginUser, registerUser } from "../controllers/auth.controller";

const router = Router();

router.post("/register", validate(registerUserSchema), registerUser);
router.post("/login", validate(loginUserSchema), loginUser);

export default router;

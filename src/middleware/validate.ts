import type { ZodSchema } from "zod";
import type { Request, Response, NextFunction } from "express";
import { ApiError } from "../utils/ApiError";

export const validate =
    (schema: ZodSchema) =>
    (req: Request, res: Response, next: NextFunction) => {
        const result = schema.safeParse(req.body);

        if (!result.success) {
            const error = new ApiError(
                400,
                "Validation Failed",
                result.error.issues,
            );

            return res.status(error.statusCode).json(error.errors.map(e => e.message));
        }

        req.body = result.data;
        next();
    };

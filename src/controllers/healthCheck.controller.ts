import type { Request, Response } from "express";
import { ApiResponse } from "../utils/ApiResponse";
import { ApiError } from "../utils/ApiError";
import { asyncHandler } from "../utils/AsyncHandler";

// export const healthCheck = (_: Request, res: Response) => {
//     try {
//         res.status(200).json(
//             new ApiResponse(200, { message: "Server is Running" }),
//         );
//     } catch (error: any) {
//         return new ApiError(500, error.message || "Something went wrong");
//     }
// };

export const healthCheck = asyncHandler(async (_: Request, res: Response) => {
    res.status(200).json(
        new ApiResponse(200, { message: "Server is Running" }),
    );
});

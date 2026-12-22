import express from "express";
import { requireUser } from "../middleware/auth.js";
import aiRouter from "./ai.js";
import filesRouter from "./files.js";

const router = express.Router();

// Every /api route needs a signed-in user. This runs before any body parsing, storage call or AI work.
router.use(requireUser);
router.use("/files", filesRouter);
router.use(aiRouter);

export default router;

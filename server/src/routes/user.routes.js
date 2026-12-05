import { Router } from "express";
import { listUsers } from "../controllers/user.controller.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const router = Router();

// Every route in this file requires a logged-in ADMIN.
router.use(requireAuth, requireRole("ADMIN"));

router.get("/", listUsers);

export default router;

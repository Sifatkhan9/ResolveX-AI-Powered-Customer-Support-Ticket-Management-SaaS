import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import { requireOrg, requireOrgRole } from "../middleware/orgAuth.js";
import {
  getCategories,
  addCategory,
  editCategory,
  removeCategory,
} from "../controllers/category.controller.js";

const router = Router();

router.use(requireAuth, requireOrg);

router.get("/", getCategories);
router.post("/", requireOrgRole("ADMIN"), addCategory);
router.patch("/:id", requireOrgRole("ADMIN"), editCategory);
router.delete("/:id", requireOrgRole("ADMIN"), removeCategory);

export default router;

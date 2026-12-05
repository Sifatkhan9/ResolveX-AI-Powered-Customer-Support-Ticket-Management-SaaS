import { validateCategoryInput } from "../utils/ticketValidators.js";
import {
  listCategories,
  createCategory,
  updateCategory,
  deleteCategory,
} from "../services/category.service.js";

export async function getCategories(req, res) {
  const categories = await listCategories(req.organization.id);
  res.json({ categories });
}

export async function addCategory(req, res) {
  const input = validateCategoryInput(req.body ?? {});
  const category = await createCategory(req.organization.id, input);
  res.status(201).json({ category });
}

export async function editCategory(req, res) {
  const updates = validateCategoryInput(req.body ?? {}, true);
  const category = await updateCategory(req.organization.id, req.params.id, updates);
  res.json({ category });
}

export async function removeCategory(req, res) {
  await deleteCategory(req.organization.id, req.params.id);
  res.json({ message: "Category deleted" });
}

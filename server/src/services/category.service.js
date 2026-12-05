import prisma from "../lib/prisma.js";
import HttpError from "../utils/httpError.js";

export async function listCategories(organizationId) {
  return prisma.ticketCategory.findMany({
    where: { organizationId },
    include: { _count: { select: { tickets: true } } },
    orderBy: { name: "asc" },
  });
}

export async function createCategory(organizationId, data) {
  const existing = await prisma.ticketCategory.findUnique({
    where: { organizationId_name: { organizationId, name: data.name } },
  });
  if (existing) {
    throw new HttpError(409, "A category with this name already exists", {
      name: "Category name must be unique",
    });
  }

  return prisma.ticketCategory.create({
    data: { ...data, organizationId },
  });
}

export async function updateCategory(organizationId, categoryId, data) {
  const category = await prisma.ticketCategory.findFirst({
    where: { id: categoryId, organizationId },
  });
  if (!category) {
    throw new HttpError(404, "Category not found");
  }

  if (data.name && data.name !== category.name) {
    const conflict = await prisma.ticketCategory.findUnique({
      where: { organizationId_name: { organizationId, name: data.name } },
    });
    if (conflict) {
      throw new HttpError(409, "A category with this name already exists", {
        name: "Category name must be unique",
      });
    }
  }

  return prisma.ticketCategory.update({
    where: { id: category.id },
    data,
  });
}

export async function deleteCategory(organizationId, categoryId) {
  const category = await prisma.ticketCategory.findFirst({
    where: { id: categoryId, organizationId },
  });
  if (!category) {
    throw new HttpError(404, "Category not found");
  }

  await prisma.ticketCategory.delete({ where: { id: category.id } });
}

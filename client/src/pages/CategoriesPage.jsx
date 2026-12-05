import { useCallback, useEffect, useState } from "react";
import { Plus, Trash2, Tag } from "lucide-react";
import { useAuth } from "../context/AuthContext.jsx";
import api, { getErrorMessage, getFieldErrors } from "../services/api.js";
import Card from "../components/ui/Card.jsx";
import Table from "../components/ui/Table.jsx";
import Button from "../components/ui/Button.jsx";
import Input from "../components/ui/Input.jsx";
import Modal from "../components/ui/Modal.jsx";

function CategoriesPage() {
  const { currentOrg } = useAuth();
  const [categories, setCategories] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const loadCategories = useCallback(async () => {
    if (!currentOrg) return;
    setIsLoading(true);
    setErrorMessage("");
    try {
      const res = await api.get("/categories");
      setCategories(res.data.categories || []);
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
    } finally {
      setIsLoading(false);
    }
  }, [currentOrg]);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  async function handleCreate(event) {
    event.preventDefault();
    setFormError("");
    setFieldErrors({});
    setIsSaving(true);
    try {
      await api.post("/categories", { name, description: description || undefined });
      setName("");
      setDescription("");
      setIsModalOpen(false);
      await loadCategories();
    } catch (error) {
      setFieldErrors(getFieldErrors(error));
      setFormError(getErrorMessage(error));
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDelete(categoryId) {
    setErrorMessage("");
    try {
      await api.delete(`/categories/${categoryId}`);
      await loadCategories();
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
    }
  }

  const columns = [
    {
      key: "name",
      header: "Category",
      render: (c) => <span className="font-medium text-ink-900">{c.name}</span>,
    },
    {
      key: "description",
      header: "Description",
      render: (c) => c.description || <span className="text-ink-400">—</span>,
    },
    {
      key: "tickets",
      header: "Tickets",
      render: (c) => c._count?.tickets ?? 0,
    },
    {
      key: "actions",
      header: "Actions",
      render: (c) => (
        <Button
          size="sm"
          variant="ghost"
          icon={Trash2}
          aria-label={`Delete ${c.name}`}
          onClick={() => handleDelete(c.id)}
        />
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Ticket categories</h2>
          <p className="mt-1 text-sm text-ink-500">
            Organize support requests for <span className="font-medium text-ink-700">{currentOrg?.name}</span>.
          </p>
        </div>
        <Button icon={Plus} onClick={() => setIsModalOpen(true)}>
          New category
        </Button>
      </div>

      {errorMessage && (
        <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50/90 px-4 py-3 text-sm text-rose-700">
          {errorMessage}
        </p>
      )}

      <Card title="Categories" description={`${categories.length} configured`} padded={false}>
        <Table
          columns={columns}
          rows={categories}
          isLoading={isLoading}
          emptyTitle="No categories yet"
          emptyDescription="Add categories like Billing, Technical Support, or Account Access."
        />
      </Card>

      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="Create category">
        <form onSubmit={handleCreate} noValidate className="space-y-4">
          {formError && (
            <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50/90 px-3.5 py-2.5 text-sm text-rose-700">
              {formError}
            </p>
          )}
          <Input
            label="Category name"
            placeholder="Billing"
            icon={Tag}
            value={name}
            onChange={(e) => setName(e.target.value)}
            error={fieldErrors.name}
            required
          />
          <Input
            label="Description (optional)"
            placeholder="Invoices, refunds, and subscriptions"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            error={fieldErrors.description}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={isSaving}>
              Save category
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default CategoriesPage;

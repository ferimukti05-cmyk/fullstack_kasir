import React, { useState } from 'react';
import { Plus, Trash2, Pencil, Check, X, Loader2 } from 'lucide-react';
import Modal from './Modal';
import { api } from '../lib/api';
import { useToast } from '../context/ToastContext';

export default function CategoryManagerModal({ open, onClose, categories, onChanged }) {
  const toast = useToast();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      await api.post('/api/categories', { name: name.trim(), description: description.trim() });
      toast.success('Kategori berhasil ditambahkan.');
      setName('');
      setDescription('');
      onChanged?.();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleUpdate = async (id) => {
    if (!editName.trim()) return;
    try {
      await api.put(`/api/categories/${id}`, { name: editName.trim(), description: editDesc.trim() });
      toast.success('Kategori diperbarui.');
      setEditingId(null);
      onChanged?.();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleDelete = async (cat) => {
    if (!confirm(`Hapus kategori "${cat.name}"? Produk dalam kategori ini tetap aman.`)) return;
    try {
      await api.delete(`/api/categories/${cat.id}`);
      toast.success(`Kategori "${cat.name}" dihapus.`);
      onChanged?.();
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Kelola Kategori Produk" size="md">
      <div className="space-y-5">
        <form onSubmit={handleAdd} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
          <p className="text-xs font-semibold text-slate-700">Tambah Kategori Baru</p>
          <div className="grid sm:grid-cols-2 gap-2.5">
            <input
              type="text"
              placeholder="Nama kategori (mis. Minuman)"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
              required
            />
            <input
              type="text"
              placeholder="Deskripsi (opsional)"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-50"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
            Tambah Kategori
          </button>
        </form>

        <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
          {categories.length === 0 ? (
            <div className="p-6 text-center text-sm text-slate-500">Belum ada kategori.</div>
          ) : (
            categories.map((cat) => (
              <div key={cat.id} className="p-3 flex items-center gap-3 bg-white">
                {editingId === cat.id ? (
                  <div className="flex-1 flex flex-col sm:flex-row gap-2">
                    <input
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 text-sm"
                    />
                    <input
                      value={editDesc}
                      onChange={(e) => setEditDesc(e.target.value)}
                      placeholder="Deskripsi"
                      className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 text-sm"
                    />
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => handleUpdate(cat.id)}
                        className="p-1.5 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                      >
                        <Check className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => setEditingId(null)}
                        className="p-1.5 rounded-lg bg-slate-100 text-slate-600 hover:bg-slate-200"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-sm text-slate-800">{cat.name}</span>
                        <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                          {cat.product_count ?? 0} produk
                        </span>
                      </div>
                      {cat.description && (
                        <p className="text-xs text-slate-500 truncate mt-0.5">{cat.description}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => {
                          setEditingId(cat.id);
                          setEditName(cat.name);
                          setEditDesc(cat.description || '');
                        }}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-700 hover:bg-emerald-50"
                        title="Edit"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDelete(cat)}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-rose-700 hover:bg-rose-50"
                        title="Hapus"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </Modal>
  );
}

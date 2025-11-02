import { useState } from 'react';
// Import Layout and DataContext relative to the root of the project. When this file
// is copied into the `pages` directory at build time, the parent directory
// contains these modules. Using `../` ensures the imports resolve correctly
// after the build process.
import Layout from '../Layout';
import { useData } from '../DataContext';
import { useRouter } from 'next/router';
import { format } from 'date-fns';

/**
 * Expenses page allows the business to record operational costs. Each
 * expense can be associated with a vendor (optional), categorised and
 * have a related document attached (for example, a receipt or
 * invoice). Users can add new expenses, edit existing ones and
 * remove entries. Documents are stored as base64 strings in local
 * storage to simplify hosting on static environments. On shared
 * hosting this data persists within the browser per device. A
 * backend would be required to share data across devices.
 */
export default function ExpensesPage() {
  const data = useData();
  const {
    vendors,
    expenses,
    addExpense,
    updateExpense,
    removeExpense,
    loggedIn,
  } = data;
  const router = useRouter();
  if (typeof window !== 'undefined' && !loggedIn) {
    router.replace('/');
    return null;
  }
  // Form state for adding/editing an expense
  const [form, setForm] = useState({
    vendorId: '',
    category: 'Other',
    description: '',
    amount: '',
    date: new Date().toISOString().substring(0, 10),
    document: null,
  });
  const [editId, setEditId] = useState(null);

  const categories = ['Vendor Payment', 'Utility', 'Office', 'Other'];

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = ev.target.result;
      setForm((prev) => ({ ...prev, document: dataUrl }));
    };
    reader.readAsDataURL(file);
  };

  const resetForm = () => {
    setForm({ vendorId: '', category: 'Other', description: '', amount: '', date: new Date().toISOString().substring(0, 10), document: null });
    setEditId(null);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const amt = parseFloat(form.amount);
    if (isNaN(amt) || amt <= 0) {
      alert('Enter a valid amount');
      return;
    }
    const expense = {
      vendorId: form.vendorId || null,
      category: form.category,
      description: form.description,
      amount: amt,
      date: new Date(form.date).toISOString(),
      document: form.document,
    };
    if (editId) {
      updateExpense(editId, expense);
    } else {
      addExpense(expense);
    }
    resetForm();
  };

  const startEdit = (ex) => {
    setEditId(ex.id);
    setForm({
      vendorId: ex.vendorId || '',
      category: ex.category || 'Other',
      description: ex.description || '',
      amount: ex.amount.toString(),
      date: ex.date ? new Date(ex.date).toISOString().substring(0, 10) : new Date().toISOString().substring(0, 10),
      document: ex.document || null,
    });
  };

  const viewDocument = (doc) => {
    if (!doc) return;
    const win = window.open();
    win.document.write('<iframe src="' + doc + '" style="width:100%;height:100%"></iframe>');
  };

  return (
    <Layout>
      <h1>Expenses</h1>
      <div className="card">
        <h3>{editId ? 'Edit Expense' : 'Add Expense'}</h3>
        <form onSubmit={handleSubmit}>
          <label htmlFor="vendorId">Vendor</label>
          <select name="vendorId" id="vendorId" value={form.vendorId} onChange={handleChange}>
            <option value="">-- None --</option>
            {vendors.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name}
              </option>
            ))}
          </select>
          <label htmlFor="category">Category</label>
          <select name="category" id="category" value={form.category} onChange={handleChange}>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <label htmlFor="description">Description</label>
          <input name="description" id="description" value={form.description} onChange={handleChange} required />
          <label htmlFor="amount">Amount (₹)</label>
          <input type="number" name="amount" id="amount" value={form.amount} onChange={handleChange} step="0.01" required />
          <label htmlFor="date">Date</label>
          <input type="date" name="date" id="date" value={form.date} onChange={handleChange} required />
          <label htmlFor="document">Related Document</label>
          <input type="file" name="document" id="document" accept="image/*,application/pdf" onChange={handleFileChange} />
          {form.document && (
            <div style={{ marginBottom: '0.5rem' }}>
              <button type="button" className="secondary" onClick={() => setForm((prev) => ({ ...prev, document: null }))}>
                Remove Document
              </button>
            </div>
          )}
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button type="submit" className="primary">
              {editId ? 'Update' : 'Add'}
            </button>
            {editId && (
              <button type="button" className="secondary" onClick={resetForm}>
                Cancel
              </button>
            )}
          </div>
        </form>
      </div>
      <div className="card">
        <h3>Expense List</h3>
        {expenses.length === 0 ? (
          <p>No expenses recorded</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Vendor</th>
                <th>Category</th>
                <th>Description</th>
                <th>Amount</th>
                <th>Document</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {expenses.map((ex) => {
                const vendor = ex.vendorId ? vendors.find((v) => v.id === ex.vendorId) : null;
                return (
                  <tr key={ex.id}>
                    <td>{format(new Date(ex.date), 'dd/MM/yyyy')}</td>
                    <td>{vendor ? vendor.name : '-'}</td>
                    <td>{ex.category}</td>
                    <td>{ex.description}</td>
                    <td>₹{ex.amount.toLocaleString(undefined, { maximumFractionDigits: 2 })}</td>
                    <td>
                      {ex.document ? (
                        <button className="secondary" onClick={() => viewDocument(ex.document)}>
                          View
                        </button>
                      ) : (
                        '-'
                      )}
                    </td>
                    <td>
                      <button className="secondary" onClick={() => startEdit(ex)}>
                        Edit
                      </button>{' '}
                      <button className="danger" onClick={() => removeExpense(ex.id)}>
                        Delete
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </Layout>
  );
}
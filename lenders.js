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
 * Lenders page tracks loans taken by the business and repayments made.
 * Each lender record includes the lender name, total amount borrowed,
 * amount paid back and optional notes. Users can record new loans
 * and register repayments. A simple outstanding balance is
 * calculated for each lender.
 */
export default function LendersPage() {
  const data = useData();
  const { lenders, addLender, updateLender, removeLender, loggedIn } = data;
  const router = useRouter();
  if (typeof window !== 'undefined' && !loggedIn) {
    router.replace('/');
    return null;
  }
  // Form state for adding/editing a lender
  const [form, setForm] = useState({ name: '', amount: '', paid: '', date: new Date().toISOString().substring(0, 10), notes: '' });
  const [editId, setEditId] = useState(null);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const resetForm = () => {
    setForm({ name: '', amount: '', paid: '', date: new Date().toISOString().substring(0, 10), notes: '' });
    setEditId(null);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const amt = parseFloat(form.amount);
    const paid = parseFloat(form.paid) || 0;
    if (!form.name || isNaN(amt) || amt <= 0) {
      alert('Enter a valid lender name and amount');
      return;
    }
    const lender = {
      name: form.name,
      amount: amt,
      paid,
      date: new Date(form.date).toISOString(),
      notes: form.notes,
    };
    if (editId) {
      updateLender(editId, lender);
    } else {
      addLender(lender);
    }
    resetForm();
  };

  const startEdit = (l) => {
    setEditId(l.id);
    setForm({
      name: l.name || '',
      amount: l.amount.toString(),
      paid: (l.paid || 0).toString(),
      date: l.date ? new Date(l.date).toISOString().substring(0, 10) : new Date().toISOString().substring(0, 10),
      notes: l.notes || '',
    });
  };

  // Record repayment reduces outstanding by the entered amount
  const recordRepayment = (l) => {
    const input = prompt('Enter repayment amount');
    const amt = parseFloat(input);
    if (isNaN(amt) || amt <= 0) {
      alert('Invalid amount');
      return;
    }
    const newPaid = (l.paid || 0) + amt;
    updateLender(l.id, { paid: newPaid });
  };

  return (
    <Layout>
      <h1>Lenders</h1>
      <div className="card">
        <h3>{editId ? 'Edit Lender' : 'Add Lender'}</h3>
        <form onSubmit={handleSubmit}>
          <label htmlFor="name">Lender Name</label>
          <input name="name" id="name" value={form.name} onChange={handleChange} required />
          <label htmlFor="amount">Amount Borrowed (₹)</label>
          <input type="number" name="amount" id="amount" step="0.01" value={form.amount} onChange={handleChange} required />
          <label htmlFor="paid">Amount Paid (₹)</label>
          <input type="number" name="paid" id="paid" step="0.01" value={form.paid} onChange={handleChange} />
          <label htmlFor="date">Loan Date</label>
          <input type="date" name="date" id="date" value={form.date} onChange={handleChange} required />
          <label htmlFor="notes">Notes</label>
          <textarea name="notes" id="notes" value={form.notes} onChange={handleChange} rows={2} />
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
        <h3>Lender List</h3>
        {lenders.length === 0 ? (
          <p>No lenders recorded</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Date</th>
                <th>Amount</th>
                <th>Paid</th>
                <th>Outstanding</th>
                <th>Notes</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {lenders.map((l) => {
                const outstanding = (l.amount || 0) - (l.paid || 0);
                return (
                  <tr key={l.id}>
                    <td>{l.name}</td>
                    <td>{format(new Date(l.date), 'dd/MM/yyyy')}</td>
                    <td>₹{(l.amount || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}</td>
                    <td>₹{(l.paid || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}</td>
                    <td>₹{outstanding.toLocaleString(undefined, { maximumFractionDigits: 2 })}</td>
                    <td>{l.notes || '-'}</td>
                    <td>
                      <button className="secondary" onClick={() => startEdit(l)}>
                        Edit
                      </button>{' '}
                      <button className="secondary" onClick={() => recordRepayment(l)}>
                        Pay
                      </button>{' '}
                      <button className="danger" onClick={() => removeLender(l.id)}>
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
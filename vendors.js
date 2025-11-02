import { useState } from 'react';
import Layout from '../Layout';
import { useData } from '../DataContext';
import { useRouter } from 'next/router';

/**
 * Vendors page manages the list of suppliers or contractors working with
 * VAIBWORK. Each vendor can store company/personal name, contact
 * details, GSTIN, bank account details, UPI ID and the total amount
 * paid. CRUD operations are supported with immediate persistence.
 */
export default function VendorsPage() {
  const data = useData();
  const { vendors, addVendor, updateVendor, removeVendor, loggedIn } = data;
  const router = useRouter();
  if (typeof window !== 'undefined' && !loggedIn) {
    router.replace('/');
    return null;
  }
  const [form, setForm] = useState({
    name: '',
    phone: '',
    gst: '',
    email: '',
    bank: '',
    upi: '',
    amountPaid: '',
  });
  const [editId, setEditId] = useState(null);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const amount = parseFloat(form.amountPaid || '0');
    const vendorData = { ...form, amountPaid: isNaN(amount) ? 0 : amount };
    if (editId) {
      updateVendor(editId, vendorData);
      setEditId(null);
    } else {
      addVendor(vendorData);
    }
    setForm({ name: '', phone: '', gst: '', email: '', bank: '', upi: '', amountPaid: '' });
  };

  const startEdit = (v) => {
    setEditId(v.id);
    setForm({
      name: v.name || '',
      phone: v.phone || '',
      gst: v.gst || '',
      email: v.email || '',
      bank: v.bank || '',
      upi: v.upi || '',
      amountPaid: v.amountPaid != null ? v.amountPaid.toString() : '',
    });
  };

  const cancelEdit = () => {
    setEditId(null);
    setForm({ name: '', phone: '', gst: '', email: '', bank: '', upi: '', amountPaid: '' });
  };

  return (
    <Layout>
      <h1>Vendors</h1>
      <div className="card">
        <h3>{editId ? 'Edit Vendor' : 'Add Vendor'}</h3>
        <form onSubmit={handleSubmit}>
          <label htmlFor="name">Name / Company</label>
          <input name="name" id="name" value={form.name} onChange={handleChange} required />
          <label htmlFor="phone">Phone</label>
          <input name="phone" id="phone" value={form.phone} onChange={handleChange} />
          <label htmlFor="gst">GSTIN</label>
          <input name="gst" id="gst" value={form.gst} onChange={handleChange} />
          <label htmlFor="email">Email</label>
          <input name="email" id="email" type="email" value={form.email} onChange={handleChange} />
          <label htmlFor="bank">Bank Details</label>
          <textarea name="bank" id="bank" value={form.bank} onChange={handleChange} rows={2} />
          <label htmlFor="upi">UPI ID</label>
          <input name="upi" id="upi" value={form.upi} onChange={handleChange} />
          <label htmlFor="amountPaid">Amount Paid</label>
          <input name="amountPaid" id="amountPaid" type="number" step="0.01" value={form.amountPaid} onChange={handleChange} />
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button type="submit" className="primary">
              {editId ? 'Update' : 'Add'}
            </button>
            {editId && (
              <button type="button" className="secondary" onClick={cancelEdit}>
                Cancel
              </button>
            )}
          </div>
        </form>
      </div>
      <div className="card">
        <h3>Vendor List</h3>
        {vendors.length === 0 ? (
          <p>No vendors added</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Phone</th>
                <th>GSTIN</th>
                <th>Email</th>
                <th>Bank</th>
                <th>UPI</th>
                <th>Amount Paid</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {vendors.map((v) => (
                <tr key={v.id}>
                  <td>{v.name}</td>
                  <td>{v.phone}</td>
                  <td>{v.gst}</td>
                  <td>{v.email}</td>
                  <td>{v.bank}</td>
                  <td>{v.upi}</td>
                  <td>₹{(v.amountPaid || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}</td>
                  <td>
                    <button className="secondary" onClick={() => startEdit(v)}>
                      Edit
                    </button>{' '}
                    <button className="danger" onClick={() => removeVendor(v.id)}>
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </Layout>
  );
}
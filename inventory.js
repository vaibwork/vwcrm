import { useState } from 'react';
import Layout from '../Layout';
import { useData } from '../DataContext';
import { useRouter } from 'next/router';

/**
 * Inventory page allows users to manage the list of services offered by
 * VAIBWORK. Users can add new services, edit existing ones or remove
 * services. Each service consists of a name, description, HSN/SAC code and
 * price. All changes are persisted via the DataContext.
 */
export default function InventoryPage() {
  const data = useData();
  const { services, addService, updateService, removeService, loggedIn } = data;
  const router = useRouter();
  if (typeof window !== 'undefined' && !loggedIn) {
    router.replace('/');
    return null;
  }
  const [form, setForm] = useState({ name: '', description: '', hsn: '', price: '' });
  const [editId, setEditId] = useState(null);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.name || !form.price) return;
    const priceNum = parseFloat(form.price);
    if (Number.isNaN(priceNum)) return;
    if (editId) {
      updateService(editId, { ...form, price: priceNum });
      setEditId(null);
    } else {
      addService({ ...form, price: priceNum });
    }
    setForm({ name: '', description: '', hsn: '', price: '' });
  };

  const startEdit = (service) => {
    setEditId(service.id);
    setForm({
      name: service.name,
      description: service.description,
      hsn: service.hsn,
      price: service.price.toString(),
    });
  };

  const cancelEdit = () => {
    setEditId(null);
    setForm({ name: '', description: '', hsn: '', price: '' });
  };

  return (
    <Layout>
      <h1>Inventory</h1>
      <div className="card">
        <h3>{editId ? 'Edit Service' : 'Add Service'}</h3>
        <form onSubmit={handleSubmit}>
          <label htmlFor="name">Name</label>
          <input
            name="name"
            id="name"
            value={form.name}
            onChange={handleChange}
            placeholder="Service name"
            required
          />
          <label htmlFor="description">Description</label>
          <textarea
            name="description"
            id="description"
            value={form.description}
            onChange={handleChange}
            rows={2}
            placeholder="Short description"
          />
          <label htmlFor="hsn">HSN/SAC Code</label>
          <input
            name="hsn"
            id="hsn"
            value={form.hsn}
            onChange={handleChange}
            placeholder="HSN/SAC code"
          />
          <label htmlFor="price">Price</label>
          <input
            name="price"
            id="price"
            type="number"
            step="0.01"
            value={form.price}
            onChange={handleChange}
            placeholder="0.00"
            required
          />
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
        <h3>Service List</h3>
        {services.length === 0 ? (
          <p>No services available</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Description</th>
                <th>HSN/SAC</th>
                <th>Price</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {services.map((s) => (
                <tr key={s.id}>
                  <td>{s.name}</td>
                  <td>{s.description}</td>
                  <td>{s.hsn}</td>
                  <td>₹{s.price.toLocaleString(undefined, { maximumFractionDigits: 2 })}</td>
                  <td>
                    <button className="secondary" onClick={() => startEdit(s)}>
                      Edit
                    </button>{' '}
                    <button className="danger" onClick={() => removeService(s.id)}>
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
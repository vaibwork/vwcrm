import { useState } from 'react';
import Layout from '../Layout';
import { useData } from '../DataContext';
import { useRouter } from 'next/router';
import { format } from 'date-fns';

/**
 * Payments page lists all invoices that have outstanding balances and
 * allows the user to record partial or full payments. Each payment
 * updates the invoice's paid amount and logs the payment in the
 * payments dataset. When an invoice becomes fully paid a sale record
 * is created automatically. Users can also view a simple history of
 * payments below the table.
 */
export default function PaymentsPage() {
  const data = useData();
  const {
    invoices,
    clients,
    updateInvoice,
    addPayment,
    addSale,
    sales,
    payments,
    loggedIn,
  } = data;
  const router = useRouter();
  if (typeof window !== 'undefined' && !loggedIn) {
    router.replace('/');
    return null;
  }
  // State to track user inputs for each invoice
  const [inputs, setInputs] = useState({});

  // Filter invoices that still have outstanding amounts
  const outstandingInvoices = invoices.filter((inv) => {
    const paid = inv.paid || 0;
    return paid < (inv.total || 0);
  });

  const handleInputChange = (invoiceId, field, value) => {
    setInputs((prev) => ({
      ...prev,
      [invoiceId]: { ...prev[invoiceId], [field]: value },
    }));
  };

  const recordPayment = (inv) => {
    const input = inputs[inv.id] || {};
    const amount = parseFloat(input.amount);
    if (isNaN(amount) || amount <= 0) {
      alert('Enter a valid payment amount');
      return;
    }
    const outstanding = (inv.total || 0) - (inv.paid || 0);
    if (amount > outstanding) {
      alert('Amount exceeds outstanding balance');
      return;
    }
    const dateStr = input.date || new Date().toISOString().substring(0, 10);
    const method = input.method || 'Cash';
    // Record the payment
    addPayment({ invoiceId: inv.id, date: new Date(dateStr).toISOString(), amount, method });
    // Update invoice paid amount
    const newPaid = (inv.paid || 0) + amount;
    updateInvoice(inv.id, { paid: newPaid });
    // Create sale if fully paid
    if (newPaid >= inv.total) {
      const exists = sales.some((s) => s.invoiceId === inv.id);
      if (!exists) {
        addSale({ invoiceId: inv.id, date: new Date(dateStr).toISOString(), amount: inv.total });
      }
    }
    // Clear inputs for this invoice
    setInputs((prev) => {
      const copy = { ...prev };
      delete copy[inv.id];
      return copy;
    });
  };

  return (
    <Layout>
      <h1>Payments</h1>
      <div className="card">
        <h3>Outstanding Invoices</h3>
        {outstandingInvoices.length === 0 ? (
          <p>All invoices are paid.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Invoice</th>
                <th>Date</th>
                <th>Client</th>
                <th>Total</th>
                <th>Paid</th>
                <th>Outstanding</th>
                <th>Amount</th>
                <th>Date</th>
                <th>Method</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {outstandingInvoices.map((inv) => {
                const client = clients.find((c) => c.id === inv.clientId);
                const out = (inv.total || 0) - (inv.paid || 0);
                const input = inputs[inv.id] || {};
                return (
                  <tr key={inv.id}>
                    <td>{inv.number}</td>
                    <td>{format(new Date(inv.date), 'dd/MM/yyyy')}</td>
                    <td>{client ? client.name : 'Unknown'}</td>
                    <td>₹{inv.total.toLocaleString(undefined, { maximumFractionDigits: 2 })}</td>
                    <td>₹{(inv.paid || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}</td>
                    <td>₹{out.toLocaleString(undefined, { maximumFractionDigits: 2 })}</td>
                    <td>
                      <input
                        type="number"
                        min="0.01"
                        step="0.01"
                        value={input.amount || ''}
                        onChange={(e) => handleInputChange(inv.id, 'amount', e.target.value)}
                        style={{ width: '70px' }}
                      />
                    </td>
                    <td>
                      <input
                        type="date"
                        value={input.date || new Date().toISOString().substring(0, 10)}
                        onChange={(e) => handleInputChange(inv.id, 'date', e.target.value)}
                      />
                    </td>
                    <td>
                      <select
                        value={input.method || 'Cash'}
                        onChange={(e) => handleInputChange(inv.id, 'method', e.target.value)}
                      >
                        <option value="Cash">Cash</option>
                        <option value="Bank">Bank</option>
                        <option value="UPI">UPI</option>
                        <option value="Other">Other</option>
                      </select>
                    </td>
                    <td>
                      <button className="primary" onClick={() => recordPayment(inv)}>
                        Record
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
      {payments.length > 0 && (
        <div className="card">
          <h3>Payment History</h3>
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Invoice</th>
                <th>Client</th>
                <th>Amount</th>
                <th>Method</th>
              </tr>
            </thead>
            <tbody>
              {payments.map((p) => {
                const inv = invoices.find((x) => x.id === p.invoiceId);
                const client = inv ? clients.find((c) => c.id === inv.clientId) : null;
                return (
                  <tr key={p.id}>
                    <td>{format(new Date(p.date), 'dd/MM/yyyy')}</td>
                    <td>{inv ? inv.number : ''}</td>
                    <td>{client ? client.name : ''}</td>
                    <td>₹{p.amount.toLocaleString(undefined, { maximumFractionDigits: 2 })}</td>
                    <td>{p.method}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Layout>
  );
}
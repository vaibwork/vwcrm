import { useState } from 'react';
import Layout from '../Layout';
import { useData } from '../DataContext';
import { format } from 'date-fns';
import { useRouter } from 'next/router';
// Import jsPDF and html2canvas statically for use on the client.  This
// avoids the complexity of dynamic imports and improves
// compatibility across environments.
import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';

/**
 * Invoices page records sales transactions. Users can generate new
 * invoices by selecting a client, picking services and specifying a due
 * date. The page lists all invoices with totals and outstanding
 * balances. PDFs can be generated for each invoice.
 */
export default function InvoicesPage() {
  const data = useData();
  const {
    invoices,
    addInvoice,
    removeInvoice,
    services,
    clients,
    companyProfile,
    generateInvoiceNumber,
    updateInvoice,
    loggedIn,
    addPayment,
    addSale,
    sales,
  } = data;
  const router = useRouter();
  if (typeof window !== 'undefined' && !loggedIn) {
    router.replace('/');
    return null;
  }

  const [creating, setCreating] = useState(false);
  const [clientId, setClientId] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [terms, setTerms] = useState('Due on Receipt');
  const [placeOfSupply, setPlaceOfSupply] = useState('');
  const [itemsState, setItemsState] = useState(() => services.map((s) => ({ serviceId: s.id, qty: 0 })));

  // Share an invoice via WhatsApp using a simple preformatted message. The
  // message includes the invoice number, client name and total amount.
  /**
   * Share an invoice via WhatsApp or the Web Share API.  When file
   * sharing is supported the generated PDF will be attached to the
   * share intent.  Otherwise the function falls back to opening
   * WhatsApp with a prefilled message.  The PDF must already exist
   * (preview element hidden in the DOM) for this to work correctly.
   */
  const shareInvoice = async (inv) => {
    if (typeof window === 'undefined') return;
    const client = clients.find((c) => c.id === inv.clientId);
    const clientName = client ? client.name : '';
    const textMsg = `Invoice ${inv.number} from ${companyProfile.name} for ${clientName} amount ₹${inv.total.toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
    try {
      const element = document.getElementById(`invoice-preview-${inv.id}`);
      if (!element) throw new Error('Preview not found');
      // Clone the preview offscreen so html2canvas can capture it.
      const clone = element.cloneNode(true);
      clone.style.display = 'block';
      clone.style.visibility = 'visible';
      clone.style.position = 'absolute';
      clone.style.left = '-9999px';
      clone.style.top = '0';
      document.body.appendChild(clone);
      const canvas = await html2canvas(clone, { scale: 2 });
      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF({ unit: 'mm', format: 'a4' });
      const pageW = pdf.internal.pageSize.getWidth();
      const pageH = pdf.internal.pageSize.getHeight();
      const props = pdf.getImageProperties(imgData);
      const ratio = Math.min(pageW / props.width, pageH / props.height);
      const w = props.width * ratio;
      const h = props.height * ratio;
      pdf.addImage(imgData, 'PNG', (pageW - w) / 2, 10, w, h);
      const pdfBlob = pdf.output('blob');
      // Remove the clone from the DOM after capture
      document.body.removeChild(clone);
      const file = new File([pdfBlob], `${inv.number}.pdf`, { type: 'application/pdf' });
      if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ title: `Invoice ${inv.number}`, text: textMsg, files: [file] });
      } else {
        const url = `https://api.whatsapp.com/send?text=${encodeURIComponent(textMsg)}`;
        window.open(url, '_blank');
      }
    } catch (err) {
      const url = `https://api.whatsapp.com/send?text=${encodeURIComponent(textMsg)}`;
      window.open(url, '_blank');
    }
  };

  const handleQtyChange = (serviceId, qty) => {
    setItemsState((prev) => prev.map((i) => (i.serviceId === serviceId ? { ...i, qty: parseFloat(qty) || 0 } : i)));
  };
  const selectedItems = itemsState.filter((i) => i.qty > 0);
  const subTotal = selectedItems.reduce((acc, i) => {
    const s = services.find((x) => x.id === i.serviceId);
    return acc + (s ? s.price * i.qty : 0);
  }, 0);
  const cgstRate = 0.09;
  const sgstRate = 0.09;
  const cgstAmount = subTotal * cgstRate;
  const sgstAmount = subTotal * sgstRate;
  const total = subTotal + cgstAmount + sgstAmount;

  const resetForm = () => {
    setClientId('');
    setDueDate('');
    setTerms('Due on Receipt');
    setPlaceOfSupply('');
    setItemsState(services.map((s) => ({ serviceId: s.id, qty: 0 })));
  };

  const handleSaveInvoice = () => {
    if (!clientId || selectedItems.length === 0) {
      alert('Please select a client and at least one service');
      return;
    }
    const number = generateInvoiceNumber();
    const today = new Date();
    const invoice = {
      number,
      date: today.toISOString(),
      dueDate: dueDate ? new Date(dueDate).toISOString() : null,
      terms,
      placeOfSupply,
      clientId,
      items: selectedItems,
      subTotal,
      cgstRate,
      sgstRate,
      cgstAmount,
      sgstAmount,
      total,
      paid: 0,
      notes: companyProfile.notes,
      termsText: companyProfile.terms,
    };
    addInvoice(invoice);
    setCreating(false);
    resetForm();
    alert('Invoice saved');
  };

  /**
   * Generate a PDF for the given invoice and trigger a download.  The
   * preview HTML is rendered off-screen to a canvas, then drawn into
   * a jsPDF document.  A margin of 10mm at the top is left.  See the
   * shareInvoice function for an implementation that shares the PDF.
   */
  const generatePDF = async (invoice) => {
    if (typeof window === 'undefined') return;
    const element = document.getElementById(`invoice-preview-${invoice.id}`);
    if (!element) {
      alert('Unable to find invoice preview');
      return;
    }
    // Clone the preview offscreen so html2canvas can render it.
    const clone = element.cloneNode(true);
    clone.style.display = 'block';
    clone.style.visibility = 'visible';
    clone.style.position = 'absolute';
    clone.style.left = '-9999px';
    clone.style.top = '0';
    document.body.appendChild(clone);
    const canvas = await html2canvas(clone, { scale: 2 });
    const imgData = canvas.toDataURL('image/png');
    const pdf = new jsPDF({ unit: 'mm', format: 'a4' });
    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const imgProps = pdf.getImageProperties(imgData);
    const ratio = Math.min(pageWidth / imgProps.width, pageHeight / imgProps.height);
    const imgWidth = imgProps.width * ratio;
    const imgHeight = imgProps.height * ratio;
    pdf.addImage(imgData, 'PNG', (pageWidth - imgWidth) / 2, 10, imgWidth, imgHeight);
    pdf.save(`${invoice.number}.pdf`);
    // Remove the clone from the DOM
    document.body.removeChild(clone);
  };

  const markAsPaid = (inv) => {
    const amount = prompt('Enter amount paid', inv.total - inv.paid);
    const num = parseFloat(amount);
    if (!isNaN(num) && num > 0) {
      const newPaid = (inv.paid || 0) + num;
      // Record payment
      addPayment({ invoiceId: inv.id, date: new Date().toISOString(), amount: num, method: 'Cash' });
      updateInvoice(inv.id, { paid: newPaid });
      // If invoice is fully paid, create a sale record once
      if (newPaid >= inv.total) {
        const exists = sales.some((s) => s.invoiceId === inv.id);
        if (!exists) {
          addSale({ invoiceId: inv.id, date: new Date().toISOString(), amount: inv.total });
        }
      }
    }
  };

  return (
    <Layout>
      <h1>Invoices</h1>
      {creating ? (
        <div className="card">
          <h3>Create Invoice</h3>
          <label>Client</label>
          <select value={clientId} onChange={(e) => setClientId(e.target.value)} required>
            <option value="">Select client</option>
            {clients.map((c) => (
              <option value={c.id} key={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <label>Due Date</label>
          <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          <label>Terms</label>
          <input value={terms} onChange={(e) => setTerms(e.target.value)} />
          <label>Place of Supply</label>
          <input value={placeOfSupply} onChange={(e) => setPlaceOfSupply(e.target.value)} placeholder="State (19)" />
          <h4>Services</h4>
          {services.length === 0 ? (
            <p>No services available</p>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Service</th>
                  <th>Price</th>
                  <th>Quantity</th>
                  <th>Subtotal</th>
                </tr>
              </thead>
              <tbody>
                {services.map((s) => {
                  const item = itemsState.find((i) => i.serviceId === s.id);
                  const qty = item ? item.qty : 0;
                  const line = qty * s.price;
                  return (
                    <tr key={s.id}>
                      <td>{s.name}</td>
                      <td>₹{s.price.toLocaleString(undefined, { maximumFractionDigits: 2 })}</td>
                      <td>
                        <input
                          type="number"
                          min="0"
                          value={qty}
                          onChange={(e) => handleQtyChange(s.id, e.target.value)}
                          style={{ width: '60px' }}
                        />
                      </td>
                      <td>₹{line.toLocaleString(undefined, { maximumFractionDigits: 2 })}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
          <div style={{ marginTop: '1rem' }}>
            <p>Subtotal: ₹{subTotal.toLocaleString(undefined, { maximumFractionDigits: 2 })}</p>
            <p>CGST (9%): ₹{cgstAmount.toLocaleString(undefined, { maximumFractionDigits: 2 })}</p>
            <p>SGST (9%): ₹{sgstAmount.toLocaleString(undefined, { maximumFractionDigits: 2 })}</p>
            <p style={{ fontWeight: 600 }}>
              Total: ₹{total.toLocaleString(undefined, { maximumFractionDigits: 2 })}
            </p>
          </div>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button className="primary" onClick={handleSaveInvoice}>
              Save Invoice
            </button>
            <button className="secondary" onClick={() => { setCreating(false); resetForm(); }}>
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <>
          <button className="primary" onClick={() => setCreating(true)} style={{ marginBottom: '1rem' }}>
            New Invoice
          </button>
          <div className="card">
            <h3>Invoice List</h3>
            {invoices.length === 0 ? (
              <p>No invoices created</p>
            ) : (
              <table>
                <thead>
                  <tr>
                    <th>Number</th>
                    <th>Date</th>
                    <th>Client</th>
                    <th>Total</th>
                    <th>Balance</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {invoices.map((inv) => {
                    const client = clients.find((c) => c.id === inv.clientId);
                    const balance = inv.total - (inv.paid || 0);
                    return (
                      <tr key={inv.id}>
                        <td>{inv.number}</td>
                        <td>{format(new Date(inv.date), 'dd/MM/yyyy')}</td>
                        <td>{client ? client.name : 'Unknown'}</td>
                        <td>₹{inv.total.toLocaleString(undefined, { maximumFractionDigits: 2 })}</td>
                        <td>₹{balance.toLocaleString(undefined, { maximumFractionDigits: 2 })}</td>
                        <td>
                          <button className="secondary" onClick={() => {
                            const el = document.getElementById(`invoice-preview-${inv.id}`);
                            if (!el) return;
                            el.style.display = el.style.display === 'none' ? 'block' : 'none';
                          }}>
                            View
                          </button>{' '}
                          <button className="secondary" onClick={() => generatePDF(inv)}>
                            Download
                          </button>{' '}
                          <button className="secondary" onClick={() => shareInvoice(inv)}>
                            Share
                          </button>{' '}
                          <button className="secondary" onClick={() => markAsPaid(inv)}>
                            Mark Paid
                          </button>{' '}
                          <button className="danger" onClick={() => removeInvoice(inv.id)}>
                            Delete
                          </button>
                          <div
                            id={`invoice-preview-${inv.id}`}
                            style={{ display: 'none', width: '800px', background: '#fff', padding: '20px', color: '#000' }}
                          >
                            <InvoicePreview invoice={inv} clients={clients} services={services} company={companyProfile} />
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}
    </Layout>
  );
}

// Convert a number into English words. See definition in quotations page for more details.
function numberToWords(num) {
  const ones = [
    'zero','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve','thirteen','fourteen','fifteen','sixteen','seventeen','eighteen','nineteen',
  ];
  const tens = ['', '', 'twenty','thirty','forty','fifty','sixty','seventy','eighty','ninety'];
  if (num < 0) return 'minus ' + numberToWords(Math.abs(num));
  if (num < 20) return ones[num];
  if (num < 100) {
    const t = Math.floor(num / 10);
    const o = num % 10;
    return tens[t] + (o ? '-' + ones[o] : '');
  }
  if (num < 1000) {
    const h = Math.floor(num / 100);
    const rem = num % 100;
    return ones[h] + ' hundred' + (rem ? ' ' + numberToWords(rem) : '');
  }
  if (num < 100000) {
    const th = Math.floor(num / 1000);
    const rem = num % 1000;
    return numberToWords(th) + ' thousand' + (rem ? ' ' + numberToWords(rem) : '');
  }
  if (num < 10000000) {
    const lakh = Math.floor(num / 100000);
    const rem = num % 100000;
    return numberToWords(lakh) + ' lakh' + (rem ? ' ' + numberToWords(rem) : '');
  }
  const crore = Math.floor(num / 10000000);
  const rem = num % 10000000;
  return numberToWords(crore) + ' crore' + (rem ? ' ' + numberToWords(rem) : '');
}

function InvoicePreview({ invoice, clients, services, company }) {
  const client = clients.find((c) => c.id === invoice.clientId) || {};
  const totalRounded = Math.round(invoice.total || 0);
  const totalInWords = numberToWords(totalRounded);
  const totalWordsCapitalised = totalInWords.replace(/\b\w/g, (c) => c.toUpperCase());
  return (
    <div style={{ fontFamily: 'Helvetica, Arial, sans-serif', fontSize: '12px', color: '#000' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
        <div>
          {company.logo && (
            <img
              src={company.logo}
              alt="Logo"
              style={{
                width: company.logoWidth || 150,
                height: company.logoHeight || 60,
                objectFit: 'contain',
                marginBottom: '5px',
              }}
            />
          )}
          <h2 style={{ margin: '0', fontSize: '20px' }}>{company.name}</h2>
          <p style={{ margin: '0' }}>{company.address}</p>
          <p style={{ margin: '0' }}>GSTIN: {company.gst}</p>
          <p style={{ margin: '0' }}>HSN/SAC: {company.hsn}</p>
          <p style={{ margin: '0' }}>Phone: {company.phone}</p>
          <p style={{ margin: '0' }}>Email: {company.email}</p>
        </div>
        <div style={{ textAlign: 'right' }}>
          <h1 style={{ margin: '0', fontSize: '24px', color: '#3c7cff' }}>INVOICE</h1>
          <p style={{ margin: '0' }}>Number: {invoice.number}</p>
          <p style={{ margin: '0' }}>Date: {format(new Date(invoice.date), 'dd/MM/yyyy')}</p>
          {invoice.dueDate && <p style={{ margin: '0' }}>Due Date: {format(new Date(invoice.dueDate), 'dd/MM/yyyy')}</p>}
          {invoice.placeOfSupply && <p style={{ margin: '0' }}>Place of Supply: {invoice.placeOfSupply}</p>}
          <p style={{ margin: '0' }}>Terms: {invoice.terms}</p>
        </div>
      </div>
      <hr />
      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '5px' }}>
        <div style={{ width: '50%' }}>
          <strong>Bill To:</strong>
          <p style={{ margin: '0' }}>{client.name}</p>
          <p style={{ margin: '0' }}>{client.address}</p>
          <p style={{ margin: '0' }}>GSTIN: {client.gst}</p>
          <p style={{ margin: '0' }}>Phone: {client.phone}</p>
        </div>
        <div style={{ width: '50%' }} />
      </div>
      <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: '10px' }}>
        <thead>
          <tr>
            <th style={{ border: '1px solid #ccc', padding: '4px' }}>#</th>
            <th style={{ border: '1px solid #ccc', padding: '4px' }}>Item & Description</th>
            <th style={{ border: '1px solid #ccc', padding: '4px' }}>HSN/SAC</th>
            <th style={{ border: '1px solid #ccc', padding: '4px' }}>Qty</th>
            <th style={{ border: '1px solid #ccc', padding: '4px' }}>Rate</th>
            <th style={{ border: '1px solid #ccc', padding: '4px' }}>CGST (%)</th>
            <th style={{ border: '1px solid #ccc', padding: '4px' }}>CGST Amt</th>
            <th style={{ border: '1px solid #ccc', padding: '4px' }}>SGST (%)</th>
            <th style={{ border: '1px solid #ccc', padding: '4px' }}>SGST Amt</th>
            <th style={{ border: '1px solid #ccc', padding: '4px' }}>Amount</th>
          </tr>
        </thead>
        <tbody>
          {invoice.items.map((item, index) => {
            const svc = services.find((s) => s.id === item.serviceId) || {};
            const amount = svc.price * item.qty;
            const cgst = amount * invoice.cgstRate;
            const sgst = amount * invoice.sgstRate;
            return (
              <tr key={index}>
                <td style={{ border: '1px solid #ccc', padding: '4px', textAlign: 'center' }}>{index + 1}</td>
                <td style={{ border: '1px solid #ccc', padding: '4px' }}>
                  <strong>{svc.name}</strong>
                  <br />
                  <span>{svc.description}</span>
                </td>
                <td style={{ border: '1px solid #ccc', padding: '4px', textAlign: 'center' }}>{svc.hsn}</td>
                <td style={{ border: '1px solid #ccc', padding: '4px', textAlign: 'center' }}>{item.qty}</td>
                <td style={{ border: '1px solid #ccc', padding: '4px', textAlign: 'right' }}>₹{svc.price.toLocaleString(undefined, { maximumFractionDigits: 2 })}</td>
                <td style={{ border: '1px solid #ccc', padding: '4px', textAlign: 'center' }}>{(invoice.cgstRate * 100).toFixed(0)}%</td>
                <td style={{ border: '1px solid #ccc', padding: '4px', textAlign: 'right' }}>₹{cgst.toLocaleString(undefined, { maximumFractionDigits: 2 })}</td>
                <td style={{ border: '1px solid #ccc', padding: '4px', textAlign: 'center' }}>{(invoice.sgstRate * 100).toFixed(0)}%</td>
                <td style={{ border: '1px solid #ccc', padding: '4px', textAlign: 'right' }}>₹{sgst.toLocaleString(undefined, { maximumFractionDigits: 2 })}</td>
                <td style={{ border: '1px solid #ccc', padding: '4px', textAlign: 'right' }}>₹{amount.toLocaleString(undefined, { maximumFractionDigits: 2 })}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <div style={{ textAlign: 'right', marginTop: '10px' }}>
        <p>Sub Total: ₹{invoice.subTotal.toLocaleString(undefined, { maximumFractionDigits: 2 })}</p>
        <p>CGST ({(invoice.cgstRate * 100).toFixed(0)}%): ₹{invoice.cgstAmount.toLocaleString(undefined, { maximumFractionDigits: 2 })}</p>
        <p>SGST ({(invoice.sgstRate * 100).toFixed(0)}%): ₹{invoice.sgstAmount.toLocaleString(undefined, { maximumFractionDigits: 2 })}</p>
        <h3>Total: ₹{invoice.total.toLocaleString(undefined, { maximumFractionDigits: 2 })}</h3>
        {/* Show the amount in words */}
        <p style={{ fontStyle: 'italic' }}>
          <strong>Total In Words:</strong> Indian Rupee {totalWordsCapitalised} Only
        </p>
        {invoice.paid > 0 && (
          <p>Paid: ₹{invoice.paid.toLocaleString(undefined, { maximumFractionDigits: 2 })}</p>
        )}
        <p>Balance Due: ₹{(invoice.total - (invoice.paid || 0)).toLocaleString(undefined, { maximumFractionDigits: 2 })}</p>
      </div>
      {/* Bank details and UPI from the company profile */}
      {(company.bankDetails || company.upi) && (
        <div style={{ marginTop: '10px' }}>
          {company.bankDetails && (
            <>
              <strong>Bank Details:</strong>
              <p style={{ margin: 0 }}>{company.bankDetails}</p>
            </>
          )}
          {company.upi && (
            <>
              <strong>UPI ID:</strong>
              <p style={{ margin: 0 }}>{company.upi}</p>
            </>
          )}
        </div>
      )}
      {company.signature && (
        <div style={{ marginTop: '30px', textAlign: 'right' }}>
          <img
            src={company.signature}
            alt="Signature"
            style={{
              width: company.signatureWidth || 150,
              height: company.signatureHeight || 60,
              objectFit: 'contain',
            }}
          />
          <p style={{ margin: 0 }}>Authorized Signature</p>
        </div>
      )}
      {invoice.notes && (
        <div style={{ marginTop: '20px' }}>
          <strong>Notes:</strong>
          <p>{invoice.notes}</p>
        </div>
      )}
      {invoice.termsText && (
        <div style={{ marginTop: '10px' }}>
          <strong>Terms &amp; Conditions:</strong>
          <p>{invoice.termsText}</p>
        </div>
      )}
    </div>
  );
}
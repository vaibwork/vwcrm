import { useState, useRef } from 'react';
import Layout from '../Layout';
import { useData } from '../DataContext';
import { format } from 'date-fns';
import { useRouter } from 'next/router';
// Import jsPDF and html2canvas statically. These libraries are required for
// generating PDFs. Static import avoids the complexity of Next.js
// dynamic import wrappers and ensures the functions behave as expected.
// Import jsPDF and html2canvas statically.  Using static
// imports rather than dynamic imports ensures these libraries
// are available when the component code runs on the client.
import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';

/**
 * Quotations page lists all existing quotes and provides a form to
 * assemble a new quotation. When creating a quote the user selects a
 * client, chooses one or more services, specifies quantities and
 * optionally a subject, expiry date and place of supply. Totals are
 * calculated automatically. Upon saving the quote a PDF can be
 * downloaded or shared via WhatsApp. Quotes persist in local storage.
 */
export default function QuotationsPage() {
  const data = useData();
  const {
    quotations,
    addQuotation,
    services,
    clients,
    companyProfile,
    generateQuoteNumber,
    removeQuotation,
    loggedIn,
  } = data;
  const router = useRouter();
  if (typeof window !== 'undefined' && !loggedIn) {
    router.replace('/');
    return null;
  }

  const [creating, setCreating] = useState(false);
  const [clientId, setClientId] = useState('');
  const [subject, setSubject] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [placeOfSupply, setPlaceOfSupply] = useState('');
  // items: array of { serviceId, qty }
  const [itemsState, setItemsState] = useState(() => services.map((s) => ({ serviceId: s.id, qty: 0 })));
  // Reference to hidden document for PDF generation
  const docRef = useRef(null);

  // See the definition of shareQuotation below for an updated
  // implementation that attempts to share a PDF when possible.

  // Reset form when toggling creating
  const resetForm = () => {
    setClientId('');
    setSubject('');
    setExpiryDate('');
    setPlaceOfSupply('');
    setItemsState(services.map((s) => ({ serviceId: s.id, qty: 0 })));
  };

  const handleQtyChange = (serviceId, qty) => {
    setItemsState((prev) => prev.map((item) => (item.serviceId === serviceId ? { ...item, qty: parseFloat(qty) || 0 } : item)));
  };

  const selectedItems = itemsState.filter((it) => it.qty > 0);
  const subTotal = selectedItems.reduce((acc, item) => {
    const service = services.find((s) => s.id === item.serviceId);
    return acc + (service ? service.price * item.qty : 0);
  }, 0);
  const cgstRate = 0.09; // 9%
  const sgstRate = 0.09;
  const cgstAmount = subTotal * cgstRate;
  const sgstAmount = subTotal * sgstRate;
  const total = subTotal + cgstAmount + sgstAmount;

  const handleSaveQuote = async () => {
    if (!clientId || selectedItems.length === 0) {
      alert('Please select a client and at least one service');
      return;
    }
    const number = generateQuoteNumber();
    const today = new Date();
    const quote = {
      number,
      date: today.toISOString(),
      expiryDate: expiryDate ? new Date(expiryDate).toISOString() : null,
      placeOfSupply,
      clientId,
      subject,
      items: selectedItems,
      subTotal,
      cgstRate,
      sgstRate,
      cgstAmount,
      sgstAmount,
      total,
      notes: companyProfile.notes,
      terms: companyProfile.terms,
    };
    addQuotation(quote);
    setCreating(false);
    resetForm();
    alert('Quotation saved');
  };

  // Generate PDF for a quote by rendering an offscreen element to canvas
  /**
   * Create a PDF for a given quotation and trigger a download.  The
   * preview HTML is rendered to a canvas via html2canvas, then drawn
   * into a jsPDF document.  This function is synchronous aside from
   * awaiting canvas creation and blob conversion.  See invoices page
   * for a similar implementation.
   */
  const generatePDF = async (quote) => {
    if (typeof window === 'undefined') return;
    const element = document.getElementById(`quote-preview-${quote.id}`);
    if (!element) {
      alert('Unable to generate PDF: preview not found');
      return;
    }
    // Clone the preview element offscreen. html2canvas ignores
    // elements with display:none, so create a visible clone outside
    // the viewport and capture that.
    const clone = element.cloneNode(true);
    clone.style.display = 'block';
    clone.style.visibility = 'visible';
    clone.style.position = 'absolute';
    clone.style.left = '-9999px';
    clone.style.top = '0';
    document.body.appendChild(clone);
    // Render the clone into a canvas.  Use a high scale for fidelity.
    const canvas = await html2canvas(clone, { scale: 2 });
    const imgData = canvas.toDataURL('image/png');
    // Create a new PDF instance.
    const pdf = new jsPDF({ unit: 'mm', format: 'a4' });
    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const imgProps = pdf.getImageProperties(imgData);
    const ratio = Math.min(pageWidth / imgProps.width, pageHeight / imgProps.height);
    const imgWidth = imgProps.width * ratio;
    const imgHeight = imgProps.height * ratio;
    // Center the image horizontally and leave some top margin.
    const x = (pageWidth - imgWidth) / 2;
    const y = 10;
    pdf.addImage(imgData, 'PNG', x, y, imgWidth, imgHeight);
    pdf.save(`${quote.number}.pdf`);
    // Remove the clone from the DOM
    document.body.removeChild(clone);
  };

  /**
   * Share a quotation via WhatsApp or the Web Share API.  When
   * available, the Web Share API will be used to attach the generated
   * PDF directly to the share intent.  If the API or file sharing
   * capability is not supported, the function falls back to opening
   * WhatsApp with a prefilled text message containing the quote
   * details.  The user can then manually attach the downloaded PDF in
   * WhatsApp if needed.
   */
  const shareQuotation = async (quote) => {
    if (typeof window === 'undefined') return;
    const client = clients.find((c) => c.id === quote.clientId);
    const clientName = client ? client.name : '';
    const textMsg = `Quotation ${quote.number} from ${companyProfile.name} for ${clientName} amount ₹${quote.total.toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
    try {
      // First generate a PDF blob from the preview.  Only attempt
      // file sharing if the Web Share API is supported with files.
      const element = document.getElementById(`quote-preview-${quote.id}`);
      if (!element) throw new Error('Preview not found');
      // Clone preview offscreen for rendering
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
      // Remove the clone from the DOM
      document.body.removeChild(clone);
      const file = new File([pdfBlob], `${quote.number}.pdf`, { type: 'application/pdf' });
      if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: `Quotation ${quote.number}`,
          text: textMsg,
          files: [file],
        });
      } else {
        // Fall back to WhatsApp text sharing via URL scheme.
        const url = `https://api.whatsapp.com/send?text=${encodeURIComponent(textMsg)}`;
        window.open(url, '_blank');
      }
    } catch (err) {
      // On any errors (e.g., share not supported), open WhatsApp with text only
      const url = `https://api.whatsapp.com/send?text=${encodeURIComponent(textMsg)}`;
      window.open(url, '_blank');
    }
  };

  return (
    <Layout>
      <h1>Quotations</h1>
      {creating ? (
        <div className="card">
          <h3>Create Quotation</h3>
          <div style={{ marginBottom: '1rem' }}>
            <label>Client</label>
            <select value={clientId} onChange={(e) => setClientId(e.target.value)} required>
              <option value="">Select client</option>
              {clients.map((c) => (
                <option value={c.id} key={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <label>Subject</label>
            <input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Subject" />
            <label>Expiry Date</label>
            <input
              type="date"
              value={expiryDate}
              onChange={(e) => setExpiryDate(e.target.value)}
            />
            <label>Place of Supply</label>
            <input
              value={placeOfSupply}
              onChange={(e) => setPlaceOfSupply(e.target.value)}
              placeholder="State (e.g. West Bengal (19))"
            />
          </div>
          <h4>Select Services</h4>
          {services.length === 0 ? (
            <p>No services available. Add some in Inventory.</p>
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
                  const lineTotal = qty * s.price;
                  return (
                    <tr key={s.id}>
                      <td>{s.name}</td>
                      <td>₹{s.price.toLocaleString(undefined, { maximumFractionDigits: 2 })}</td>
                      <td>
                        <input
                          type="number"
                          min="0"
                          step="1"
                          value={qty}
                          onChange={(e) => handleQtyChange(s.id, e.target.value)}
                          style={{ width: '60px' }}
                        />
                      </td>
                      <td>₹{lineTotal.toLocaleString(undefined, { maximumFractionDigits: 2 })}</td>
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
            <button className="primary" onClick={handleSaveQuote}>
              Save Quotation
            </button>
            <button className="secondary" onClick={() => { setCreating(false); resetForm(); }}>
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <>
          <button className="primary" onClick={() => setCreating(true)} style={{ marginBottom: '1rem' }}>
            New Quotation
          </button>
          <div className="card">
            <h3>Quotation List</h3>
            {quotations.length === 0 ? (
              <p>No quotations created</p>
            ) : (
              <table>
                <thead>
                  <tr>
                    <th>Number</th>
                    <th>Date</th>
                    <th>Client</th>
                    <th>Total</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {quotations.map((q) => {
                    const client = clients.find((c) => c.id === q.clientId);
                    return (
                      <tr key={q.id}>
                        <td>{q.number}</td>
                        <td>{format(new Date(q.date), 'dd/MM/yyyy')}</td>
                        <td>{client ? client.name : 'Unknown'}</td>
                        <td>₹{(q.total || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}</td>
                        <td>
                          <button
                            className="secondary"
                            onClick={() => {
                              // create preview container if not exists
                              const preview = document.getElementById(`quote-preview-${q.id}`);
                              if (!preview) return;
                              preview.style.display = preview.style.display === 'none' ? 'block' : 'none';
                            }}
                          >
                            View
                          </button>{' '}
                          <button className="secondary" onClick={() => generatePDF(q)}>
                            Download
                          </button>{' '}
                          <button className="secondary" onClick={() => shareQuotation(q)}>
                            Share
                          </button>{' '}
                          <button className="danger" onClick={() => removeQuotation(q.id)}>
                            Delete
                          </button>
                          {/* Hidden preview for PDF generation */}
                          <div
                            id={`quote-preview-${q.id}`}
                            style={{ display: 'none', width: '800px', background: '#fff', padding: '20px', color: '#000' }}
                          >
                            <QuotePreview quote={q} clients={clients} services={services} company={companyProfile} />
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

// The QuotePreview component constructs an HTML representation of the
// quotation using plain markup. It is used both on screen (when
// expanding a quote in the list) and off screen when converting to
// PDF. Extracting it into its own component ensures consistency between
// the visual preview and the PDF.
// Convert a number into English words for amounts. Supports values up to
// crore by recursively handling lakhs and thousands. This helper is used
// when rendering the quotation to display the total amount in words.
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

function QuotePreview({ quote, clients, services, company }) {
  const client = clients.find((c) => c.id === quote.clientId) || {};
  // Round the total for word conversion (ignore paise for words)
  const totalRounded = Math.round(quote.total || 0);
  const totalInWords = numberToWords(totalRounded);
  // Capitalise each word for nicer presentation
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
          <h1 style={{ margin: '0', fontSize: '24px', color: '#3c7cff' }}>QUOTE</h1>
          <p style={{ margin: '0' }}>Number: {quote.number}</p>
          <p style={{ margin: '0' }}>Date: {format(new Date(quote.date), 'dd/MM/yyyy')}</p>
          {quote.expiryDate && <p style={{ margin: '0' }}>Expiry: {format(new Date(quote.expiryDate), 'dd/MM/yyyy')}</p>}
          {quote.placeOfSupply && <p style={{ margin: '0' }}>Place of Supply: {quote.placeOfSupply}</p>}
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
        <div style={{ width: '50%' }}>
          {quote.subject && (
            <>
              <strong>Subject:</strong>
              <p style={{ margin: '0' }}>{quote.subject}</p>
            </>
          )}
        </div>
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
          {quote.items.map((item, index) => {
            const svc = services.find((s) => s.id === item.serviceId) || {};
            const amount = svc.price * item.qty;
            const cgst = amount * quote.cgstRate;
            const sgst = amount * quote.sgstRate;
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
                <td style={{ border: '1px solid #ccc', padding: '4px', textAlign: 'center' }}>{(quote.cgstRate * 100).toFixed(0)}%</td>
                <td style={{ border: '1px solid #ccc', padding: '4px', textAlign: 'right' }}>₹{cgst.toLocaleString(undefined, { maximumFractionDigits: 2 })}</td>
                <td style={{ border: '1px solid #ccc', padding: '4px', textAlign: 'center' }}>{(quote.sgstRate * 100).toFixed(0)}%</td>
                <td style={{ border: '1px solid #ccc', padding: '4px', textAlign: 'right' }}>₹{sgst.toLocaleString(undefined, { maximumFractionDigits: 2 })}</td>
                <td style={{ border: '1px solid #ccc', padding: '4px', textAlign: 'right' }}>₹{amount.toLocaleString(undefined, { maximumFractionDigits: 2 })}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <div style={{ textAlign: 'right', marginTop: '10px' }}>
        <p>Sub Total: ₹{quote.subTotal.toLocaleString(undefined, { maximumFractionDigits: 2 })}</p>
        <p>CGST ({(quote.cgstRate * 100).toFixed(0)}%): ₹{quote.cgstAmount.toLocaleString(undefined, { maximumFractionDigits: 2 })}</p>
        <p>SGST ({(quote.sgstRate * 100).toFixed(0)}%): ₹{quote.sgstAmount.toLocaleString(undefined, { maximumFractionDigits: 2 })}</p>
        <h3>Total: ₹{quote.total.toLocaleString(undefined, { maximumFractionDigits: 2 })}</h3>
        {/* Display the amount in words for clarity */}
        <p style={{ fontStyle: 'italic' }}>
          <strong>Total In Words:</strong> Indian Rupee {totalWordsCapitalised} Only
        </p>
      </div>
      {/* Bank details and UPI are fetched from the company profile */}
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
      {quote.notes && (
        <div style={{ marginTop: '20px' }}>
          <strong>Notes:</strong>
          <p>{quote.notes}</p>
        </div>
      )}
      {quote.terms && (
        <div style={{ marginTop: '10px' }}>
          <strong>Terms &amp; Conditions:</strong>
          <p>{quote.terms}</p>
        </div>
      )}
    </div>
  );
}
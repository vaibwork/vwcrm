import { useState, useMemo, useRef } from 'react';
// Import Layout and DataContext relative to the root of the project. When this file
// is copied into the `pages` directory at build time, the parent directory
// contains these modules. Using `../` ensures the imports resolve correctly
// after the build process.
import Layout from '../Layout';
import { useData } from '../DataContext';
import { useRouter } from 'next/router';
import { format } from 'date-fns';
import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';

/**
 * Sales page summarises revenue collected from fully-paid invoices. Users
 * can filter sales by date range (month, year or custom) and export
 * filtered data to PDF. Each sale record references an invoice and
 * contains the date and amount paid. A simple total is displayed at
 * the bottom of the table.
 */
export default function SalesPage() {
  const data = useData();
  const { sales, invoices, clients, loggedIn } = data;
  const router = useRouter();
  if (typeof window !== 'undefined' && !loggedIn) {
    router.replace('/');
    return null;
  }
  // Filter state
  const [filterType, setFilterType] = useState('month'); // 'month', 'year', 'custom'
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');

  // Compute default date values: first day of this month and today's date
  const today = new Date();
  const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);

  // Determine the start and end date based on filter type
  const [startDate, endDate] = useMemo(() => {
    if (filterType === 'month') {
      return [startOfMonth, today];
    }
    if (filterType === 'year') {
      const startOfYear = new Date(today.getFullYear(), 0, 1);
      return [startOfYear, today];
    }
    // custom range
    const s = customStart ? new Date(customStart) : new Date('1970-01-01');
    const e = customEnd ? new Date(customEnd) : new Date();
    return [s, e];
  }, [filterType, customStart, customEnd, startOfMonth, today]);

  // Filter sales within the date range
  const filteredSales = useMemo(() => {
    return sales.filter((s) => {
      const d = new Date(s.date);
      return d >= startDate && d <= endDate;
    });
  }, [sales, startDate, endDate]);

  // Compute total revenue
  const totalRevenue = filteredSales.reduce((acc, s) => acc + (s.amount || 0), 0);

  // Reference for export area
  const tableRef = useRef(null);

  /**
   * Export the filtered sales to a PDF. The table is rendered offscreen
   * so that html2canvas can capture it. The resulting PDF contains a
   * simple table with date, invoice number, client and amount.
   */
  const exportToPDF = async () => {
    if (!tableRef.current) return;
    const tableElement = tableRef.current;
    // Clone and style for offscreen rendering
    const clone = tableElement.cloneNode(true);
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
    pdf.save('sales-report.pdf');
    document.body.removeChild(clone);
  };

  return (
    <Layout>
      <h1>Sales</h1>
      <div className="card">
        <h3>Filter</h3>
        <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
          <label>
            <input
              type="radio"
              name="filterType"
              value="month"
              checked={filterType === 'month'}
              onChange={() => setFilterType('month')}
            />
            Current Month
          </label>
          <label>
            <input
              type="radio"
              name="filterType"
              value="year"
              checked={filterType === 'year'}
              onChange={() => setFilterType('year')}
            />
            Current Year
          </label>
          <label>
            <input
              type="radio"
              name="filterType"
              value="custom"
              checked={filterType === 'custom'}
              onChange={() => setFilterType('custom')}
            />
            Custom Range
          </label>
          {filterType === 'custom' && (
            <>
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
              />
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
              />
            </>
          )}
        </div>
      </div>
      <div className="card">
        <h3>Sales Records</h3>
        {filteredSales.length === 0 ? (
          <p>No sales in selected range</p>
        ) : (
          <div>
            <table ref={tableRef}>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Invoice</th>
                  <th>Client</th>
                  <th>Amount</th>
                </tr>
              </thead>
              <tbody>
                {filteredSales.map((s) => {
                  const inv = invoices.find((x) => x.id === s.invoiceId);
                  const client = inv ? clients.find((c) => c.id === inv.clientId) : null;
                  return (
                    <tr key={s.id}>
                      <td>{format(new Date(s.date), 'dd/MM/yyyy')}</td>
                      <td>{inv ? inv.number : ''}</td>
                      <td>{client ? client.name : ''}</td>
                      <td>₹{s.amount.toLocaleString(undefined, { maximumFractionDigits: 2 })}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <p style={{ marginTop: '0.5rem', fontWeight: 600 }}>
              Total Revenue: ₹{totalRevenue.toLocaleString(undefined, { maximumFractionDigits: 2 })}
            </p>
            <button className="primary" onClick={exportToPDF}>
              Export as PDF
            </button>
          </div>
        )}
      </div>
    </Layout>
  );
}
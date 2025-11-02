import Layout from '../Layout';
import { useData } from '../DataContext';
import { format } from 'date-fns';
import { useRouter } from 'next/router';
// Import chart components and register chart.js modules. Charts are
// rendered client-side only. The Bar component is used to display
// monthly revenue/expenses/profit statistics.
// We previously used Chart.js for the revenue/expenses/profit chart. However,
// Chart.js cannot be installed in this environment, so we implement a
// simple bar chart using HTML and CSS. The chart computes bar heights
// relative to the maximum value and uses different colours for revenue,
// expenses and profit.

/**
 * Dashboard summarises the key metrics of the application: number of clients
 * (leads), number of services sold (invoices), upcoming meetings and
 * outstanding payments. It uses small cards for each metric and a table
 * listing the next few meetings. All calculations derive from context
 * data.
 */
export default function Dashboard() {
  const data = useData();
  const { clients, invoices, meetings, sales, expenses } = data;
  const { loggedIn } = data;
  const router = useRouter();
  if (typeof window !== 'undefined' && !loggedIn) {
    router.replace('/');
    return null;
  }


  // Compute total sales (sum of invoice totals)
  const totalSales = invoices.reduce((acc, inv) => acc + (inv.total || 0), 0);
  // Compute outstanding payments: sum of invoice total where paid < total
  const paymentsDue = invoices.reduce((acc, inv) => {
    const paid = inv.paid || 0;
    const due = (inv.total || 0) - paid;
    return acc + (due > 0 ? due : 0);
  }, 0);
  // Upcoming meetings (future meetings sorted by date)
  const upcomingMeetings = meetings
    .filter((m) => new Date(m.dateTime) >= new Date())
    .sort((a, b) => new Date(a.dateTime) - new Date(b.dateTime))
    .slice(0, 5);

  /**
   * Prepare chart data for monthly revenue vs expenses vs profit.
   * We take the last 12 months including the current month. Each
   * dataset sums the amounts for the corresponding month. Profit is
   * calculated as revenue minus expenses. If there is no data for a
   * month the value is zero.
   */
  // Prepare chart data for last 12 months. Instead of returning a
  // Chart.js dataset, we return arrays for labels, revenue, expenses and
  // profit and compute a maximum value for scaling bar heights.
  const chartData = (() => {
    const now = new Date();
    const labels = [];
    const revenueData = [];
    const expenseData = [];
    const profitData = [];
    for (let i = 11; i >= 0; i--) {
      const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const label = format(date, 'MMM yy');
      labels.push(label);
      const year = date.getFullYear();
      const month = date.getMonth();
      const rev = sales
        .filter((s) => {
          const d = new Date(s.date);
          return d.getFullYear() === year && d.getMonth() === month;
        })
        .reduce((acc, s) => acc + (s.amount || 0), 0);
      const exp = expenses
        .filter((ex) => {
          const d = new Date(ex.date);
          return d.getFullYear() === year && d.getMonth() === month;
        })
        .reduce((acc, ex) => acc + (ex.amount || 0), 0);
      revenueData.push(rev);
      expenseData.push(exp);
      profitData.push(rev - exp);
    }
    const maxVal = Math.max(...revenueData, ...expenseData, ...profitData, 1);
    return { labels, revenueData, expenseData, profitData, maxVal };
  })();

  return (
    <Layout>
      <h1>Dashboard</h1>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem' }}>
        <div className="card" style={{ flex: '1 1 220px' }}>
          <h3>Clients</h3>
          <p style={{ fontSize: '1.5rem', fontWeight: 600 }}>{clients.length}</p>
        </div>
        <div className="card" style={{ flex: '1 1 220px' }}>
          <h3>Total Sales</h3>
          <p style={{ fontSize: '1.5rem', fontWeight: 600 }}>
            ₹{totalSales.toLocaleString(undefined, { maximumFractionDigits: 2 })}
          </p>
        </div>
        <div className="card" style={{ flex: '1 1 220px' }}>
          <h3>Payments Due</h3>
          <p style={{ fontSize: '1.5rem', fontWeight: 600, color: 'var(--danger)' }}>
            ₹{paymentsDue.toLocaleString(undefined, { maximumFractionDigits: 2 })}
          </p>
        </div>
        <div className="card" style={{ flex: '1 1 220px' }}>
          <h3>Upcoming Meetings</h3>
          <p style={{ fontSize: '1.5rem', fontWeight: 600 }}>{upcomingMeetings.length}</p>
        </div>
      </div>
      <div className="card">
        <h3>Next Meetings</h3>
        {upcomingMeetings.length === 0 ? (
          <p>No upcoming meetings</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Client</th>
                <th>Date &amp; Time</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {upcomingMeetings.map((m) => {
                const client = clients.find((c) => c.id === m.clientId);
                return (
                  <tr key={m.id}>
                    <td>{client ? client.name : 'Unknown'}</td>
                    <td>{format(new Date(m.dateTime), 'dd/MM/yyyy HH:mm')}</td>
                    <td>{m.status}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
      {/* Chart Section */}
      <div className="card" style={{ marginTop: '1rem' }}>
        <h3>Financial Overview (Last 12 Months)</h3>
        <div className="bar-chart" style={{ display: 'flex', alignItems: 'flex-end', gap: '0.5rem', height: '200px' }}>
          {chartData.labels.map((label, idx) => {
            const revenueHeight = (chartData.revenueData[idx] / chartData.maxVal) * 100;
            const expenseHeight = (chartData.expenseData[idx] / chartData.maxVal) * 100;
            const profitHeight = (chartData.profitData[idx] / chartData.maxVal) * 100;
            return (
              <div key={label} style={{ flex: '1 1 0', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                {/* Bars stack from bottom up */}
                <div style={{ display: 'flex', alignItems: 'flex-end', height: '150px', width: '100%' }}>
                  <div style={{ flex: 1, margin: '0 1px', backgroundColor: 'rgba(75, 192, 192, 0.6)', height: `${revenueHeight}%` }} title={`Revenue: ₹${chartData.revenueData[idx]}`} />
                  <div style={{ flex: 1, margin: '0 1px', backgroundColor: 'rgba(255, 99, 132, 0.6)', height: `${expenseHeight}%` }} title={`Expenses: ₹${chartData.expenseData[idx]}`} />
                  <div style={{ flex: 1, margin: '0 1px', backgroundColor: 'rgba(255, 205, 86, 0.6)', height: `${profitHeight}%` }} title={`Profit: ₹${chartData.profitData[idx]}`} />
                </div>
                <div style={{ fontSize: '0.7rem', marginTop: '0.25rem', textAlign: 'center' }}>{label}</div>
              </div>
            );
          })}
        </div>
        {/* Legend */}
        <div style={{ display: 'flex', justifyContent: 'center', gap: '1rem', marginTop: '0.5rem' }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}><span style={{ width: '12px', height: '12px', backgroundColor: 'rgba(75, 192, 192, 0.6)' }}></span> Revenue</span>
          <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}><span style={{ width: '12px', height: '12px', backgroundColor: 'rgba(255, 99, 132, 0.6)' }}></span> Expenses</span>
          <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}><span style={{ width: '12px', height: '12px', backgroundColor: 'rgba(255, 205, 86, 0.6)' }}></span> Profit</span>
        </div>
      </div>
    </Layout>
  );
}
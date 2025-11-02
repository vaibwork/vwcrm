import { useState } from 'react';
import Layout from '../Layout';
import { useData } from '../DataContext';
import { format, parseISO } from 'date-fns';
import { useRouter } from 'next/router';

/**
 * Meetings page schedules and tracks appointments with clients. Each meeting
 * stores the associated client, the date and time, an optional Google
 * Meet link and its status (postponed, cancelled or done). Meetings are
 * sorted by date for convenience.
 */
export default function MeetingsPage() {
  const data = useData();
  const { meetings, addMeeting, updateMeeting, removeMeeting, clients, loggedIn } = data;
  const router = useRouter();
  if (typeof window !== 'undefined' && !loggedIn) {
    router.replace('/');
    return null;
  }
  const [form, setForm] = useState({ clientId: '', date: '', time: '', link: '', status: 'Scheduled' });
  const [editId, setEditId] = useState(null);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.clientId || !form.date || !form.time) return;
    const iso = new Date(`${form.date}T${form.time}`).toISOString();
    const meetingData = { clientId: form.clientId, dateTime: iso, link: form.link, status: form.status };
    if (editId) {
      updateMeeting(editId, meetingData);
      setEditId(null);
    } else {
      addMeeting(meetingData);
    }
    setForm({ clientId: '', date: '', time: '', link: '', status: 'Scheduled' });
  };

  const startEdit = (m) => {
    setEditId(m.id);
    const dt = new Date(m.dateTime);
    setForm({
      clientId: m.clientId,
      date: dt.toISOString().slice(0, 10),
      time: dt.toISOString().slice(11, 16),
      link: m.link || '',
      status: m.status || 'Scheduled',
    });
  };

  const cancelEdit = () => {
    setEditId(null);
    setForm({ clientId: '', date: '', time: '', link: '', status: 'Scheduled' });
  };

  const sortedMeetings = [...meetings].sort((a, b) => new Date(a.dateTime) - new Date(b.dateTime));

  return (
    <Layout>
      <h1>Meetings</h1>
      <div className="card">
        <h3>{editId ? 'Edit Meeting' : 'Schedule Meeting'}</h3>
        <form onSubmit={handleSubmit}>
          <label htmlFor="client">Client</label>
          <select
            name="clientId"
            id="client"
            value={form.clientId}
            onChange={handleChange}
            required
          >
            <option value="">Select client</option>
            {clients.map((c) => (
              <option value={c.id} key={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <label htmlFor="date">Date</label>
          <input type="date" name="date" id="date" value={form.date} onChange={handleChange} required />
          <label htmlFor="time">Time</label>
          <input type="time" name="time" id="time" value={form.time} onChange={handleChange} required />
          <label htmlFor="link">Google Meet Link</label>
          <input name="link" id="link" value={form.link} onChange={handleChange} placeholder="https://meet.google.com/..." />
          <label htmlFor="status">Status</label>
          <select name="status" id="status" value={form.status} onChange={handleChange}>
            <option value="Scheduled">Scheduled</option>
            <option value="Postponed">Postponed</option>
            <option value="Cancelled">Cancelled</option>
            <option value="Done">Done</option>
          </select>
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
        <h3>Meeting Schedule</h3>
        {sortedMeetings.length === 0 ? (
          <p>No meetings scheduled</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Client</th>
                <th>Date &amp; Time</th>
                <th>Link</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {sortedMeetings.map((m) => {
                const client = clients.find((c) => c.id === m.clientId);
                return (
                  <tr key={m.id}>
                    <td>{client ? client.name : 'Unknown'}</td>
                    <td>{format(new Date(m.dateTime), 'dd/MM/yyyy HH:mm')}</td>
                    <td>
                      {m.link ? (
                        <a href={m.link} target="_blank" rel="noreferrer" style={{ color: 'var(--primary)' }}>
                          Link
                        </a>
                      ) : (
                        ''
                      )}
                    </td>
                    <td>{m.status}</td>
                    <td>
                      <button className="secondary" onClick={() => startEdit(m)}>
                        Edit
                      </button>{' '}
                      <button className="danger" onClick={() => removeMeeting(m.id)}>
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
import { useState } from 'react';
import { useRouter } from 'next/router';
import { useData } from '../DataContext';

/**
 * Login page. Displays a simple form for user ID and password. On
 * successful authentication the user is redirected to the dashboard. If
 * the user is already logged in, they are immediately redirected.
 */
export default function LoginPage() {
  const router = useRouter();
  const { login, loggedIn } = useData();
  const [id, setId] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  // If already logged in navigate away
  if (typeof window !== 'undefined' && loggedIn) {
    router.replace('/dashboard');
    return null;
  }

  const handleSubmit = (e) => {
    e.preventDefault();
    const ok = login(id, password);
    if (ok) {
      setError('');
      router.replace('/dashboard');
    } else {
      setError('Invalid ID or password');
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'var(--secondary)',
      }}
    >
      <div
        style={{
          background: '#fff',
          padding: '2rem',
          borderRadius: '8px',
          boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
          width: '90%',
          maxWidth: '400px',
        }}
      >
        <h2 style={{ textAlign: 'center', marginBottom: '1rem' }}>VAIBWORK Login</h2>
        <form onSubmit={handleSubmit}>
          <label htmlFor="userId">User ID</label>
          <input
            id="userId"
            type="text"
            value={id}
            onChange={(e) => setId(e.target.value)}
            required
          />
          <label htmlFor="password">Password</label>
          <input
            id="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          {error && (
            <p style={{ color: 'var(--danger)', fontSize: '0.85rem' }}>{error}</p>
          )}
          <button type="submit" className="primary" style={{ width: '100%' }}>
            Login
          </button>
        </form>
      </div>
    </div>
  );
}
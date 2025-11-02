import { useState } from 'react';
import Layout from '../Layout';
import { useData } from '../DataContext';
import { useRouter } from 'next/router';

/**
 * Settings page exposes the login credentials for editing. Users can
 * update their ID and password here; changes take effect immediately
 * on save. For security the password is not displayed in plain text.
 */
export default function SettingsPage() {
  const data = useData();
  const {
    credentials,
    updateCredentials,
    loggedIn,
    gstApiKey,
    updateGstApiKey,
    apiBaseUrl,
    updateApiConfig,
  } = data;
  const router = useRouter();
  if (typeof window !== 'undefined' && !loggedIn) {
    router.replace('/');
    return null;
  }
  const [id, setId] = useState(credentials.id);
  const [password, setPassword] = useState(credentials.password);
  const [apiKey, setApiKey] = useState(gstApiKey || '');
  const [baseUrl, setBaseUrl] = useState(apiBaseUrl || '');

  const handleSubmit = (e) => {
    e.preventDefault();
    updateCredentials(id, password);
    updateGstApiKey(apiKey);
    updateApiConfig(baseUrl.trim());
    alert('Settings updated');
  };

  return (
    <Layout>
      <h1>Settings</h1>
      <div className="card">
        <h3>Change Login Credentials</h3>
        <form onSubmit={handleSubmit}>
          <label htmlFor="id">User ID</label>
          <input name="id" id="id" value={id} onChange={(e) => setId(e.target.value)} required />
          <label htmlFor="pwd">Password</label>
          <input
            name="pwd"
            id="pwd"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          <hr />
          <h4>GST API Key</h4>
          <p style={{ fontSize: '0.9rem' }}>
            Provide your RapidAPI key for GST number lookup. Sign up at
            RapidAPI and subscribe to a GST verification API such as GSTIN Info API【75518225209586†L10-L33】.
          </p>
          <label htmlFor="apikey">API Key</label>
          <input
            name="apikey"
            id="apikey"
            type="text"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            placeholder="Enter RapidAPI key"
          />
        <hr />
        <h4>Backend API URL</h4>
        <p style={{ fontSize: '0.9rem' }}>
          Provide the full URL where your PHP API is hosted on Hostinger, for example
          <code>https://crm.vaibwork.com</code>. Leave this blank to use localStorage
          only (data will not sync across devices).
        </p>
        <label htmlFor="baseUrl">API Base URL</label>
        <input
          name="baseUrl"
          id="baseUrl"
          type="text"
          value={baseUrl}
          onChange={(e) => setBaseUrl(e.target.value)}
          placeholder="https://your-domain.com"
        />
          <button type="submit" className="primary">
            Save
          </button>
        </form>
      </div>
    </Layout>
  );
}
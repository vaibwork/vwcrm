import React, { createContext, useContext, useEffect, useState } from 'react';
// Import helper to create a Supabase client.  The '@supabase/supabase-js'
// dependency must be installed.  When supabaseUrl and supabaseKey are
// provided (via Settings), getSupabaseClient() will construct a client.
// We avoid importing the official Supabase client because it cannot be installed
// in this environment. Instead, we provide our own helper functions below
// that use the Supabase REST API directly via fetch. These helpers are
// defined later in the DataProvider component.

// Create a context to hold all data and operations. The app stores its state
// in localStorage so that user data persists between reloads without a
// backend. If localStorage is empty on first load the provider
// initialises sensible defaults such as the default login credentials
// (123456/123456) and empty lists for services, vendors, clients, etc.

const DataContext = createContext();

// Utility: parse JSON from localStorage safely
function safeParse(item) {
  try {
    return JSON.parse(item);
  } catch (e) {
    return null;
  }
}

export function DataProvider({ children }) {
  // Application state. Each piece of state corresponds to one module of
  // functionality. Data is loaded from localStorage on mount and saved back
  // whenever it changes via a side effect.
  const [credentials, setCredentials] = useState({ id: '123456', password: '123456' });
  const [loggedIn, setLoggedIn] = useState(false);
  const [services, setServices] = useState([]);
  const [vendors, setVendors] = useState([]);
  const [clients, setClients] = useState([]);
  const [meetings, setMeetings] = useState([]);
  const [companyProfile, setCompanyProfile] = useState({
    name: '',
    hsn: '',
    gst: '',
    bankDetails: '',
    upi: '',
    logo: null, // base64 string
    address: '',
    notes: '',
    terms: '',
    phone: '',
    email: '',
    signature: null, // base64 string
    // Dimensions for logo and signature used in PDFs (in pixels)
    logoWidth: 150,
    logoHeight: 60,
    signatureWidth: 150,
    signatureHeight: 60,
  });
  const [quotations, setQuotations] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [quoteCounter, setQuoteCounter] = useState(1);
  const [invoiceCounter, setInvoiceCounter] = useState(1);

  // Additional datasets for new features
  // List of expenses recorded against vendors and other categories.
  const [expenses, setExpenses] = useState([]);
  // Payment records capturing partial or full payments against invoices.
  const [payments, setPayments] = useState([]);
  // Sales records created when invoices are fully paid.
  const [sales, setSales] = useState([]);
  // Lender records for tracking loans taken and repayments.
  const [lenders, setLenders] = useState([]);
  // API key for GST number lookup. Stored here to allow remote fetches from client pages.
  const [gstApiKey, setGstApiKey] = useState('');

  // API base URL.  When configured via the Settings page this value
  // points to your Hostinger backend (e.g. https://crm.example.com).  When
  // apiBaseUrl is defined the app will persist data to the PHP backend
  // running on Hostinger and fetch existing data from the database on
  // initial load.
  const [apiBaseUrl, setApiBaseUrl] = useState('');

  /**
   * --- Backend REST Helpers ---
   *
   * These helper functions perform CRUD operations against the PHP backend
   * running on Hostinger. They require apiBaseUrl to be configured. Each
   * dataset is stored in its own table; data is encoded as JSON in the
   * `data` column.  When apiBaseUrl is not set these helpers return
   * immediately and have no effect, so localStorage is used instead.
   */
  const fetchCollection = async (entity) => {
    if (!apiBaseUrl) return [];
    try {
      const response = await fetch(`${apiBaseUrl}/api.php?entity=${entity}&action=list`);
      if (!response.ok) throw new Error('Fetch error');
      return await response.json();
    } catch (err) {
      console.error(`Error fetching ${entity}:`, err);
      return [];
    }
  };

  const createItem = async (entity, item) => {
    if (!apiBaseUrl) return;
    try {
      await fetch(`${apiBaseUrl}/api.php?entity=${entity}&action=create`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(item),
      });
    } catch (err) {
      console.error(`Error creating ${entity} item`, err);
    }
  };

  const updateItem = async (entity, id, data) => {
    if (!apiBaseUrl) return;
    try {
      await fetch(`${apiBaseUrl}/api.php?entity=${entity}&action=update&id=${encodeURIComponent(id)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
    } catch (err) {
      console.error(`Error updating ${entity} item`, err);
    }
  };

  const deleteItem = async (entity, id) => {
    if (!apiBaseUrl) return;
    try {
      await fetch(`${apiBaseUrl}/api.php?entity=${entity}&action=delete&id=${encodeURIComponent(id)}`);
    } catch (err) {
      console.error(`Error deleting ${entity} item`, err);
    }
  };

  // On mount load saved data from localStorage or from the backend
  useEffect(() => {
    // Load stored data from localStorage in case Supabase is not configured.
    const stored = safeParse(localStorage.getItem('vaibwork_data'));
    if (stored) {
      // Load data from localStorage as a fallback
      setCredentials(stored.credentials || { id: '123456', password: '123456' });
      setServices(stored.services || []);
      setVendors(stored.vendors || []);
      setClients(stored.clients || []);
      setMeetings(stored.meetings || []);
      setCompanyProfile(stored.companyProfile ? { ...companyProfile, ...stored.companyProfile } : companyProfile);
      setQuotations(stored.quotations || []);
      setInvoices(stored.invoices || []);
      setQuoteCounter(stored.quoteCounter || 1);
      setInvoiceCounter(stored.invoiceCounter || 1);
      setExpenses(stored.expenses || []);
      setPayments(stored.payments || []);
      setSales(stored.sales || []);
      setLenders(stored.lenders || []);
      setGstApiKey(stored.gstApiKey || '');
    }
    // Load API base URL from localStorage
    const apiCfg = safeParse(localStorage.getItem('vaibwork_api'));
    if (apiCfg && apiCfg.baseUrl) {
      setApiBaseUrl(apiCfg.baseUrl);
    }
    // Persist login state across reloads within a session. Use sessionStorage so
    // the user is logged out when the browser closes.
    const logged = sessionStorage.getItem('vaibwork_logged');
    if (logged === 'true') setLoggedIn(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Removed Supabase synchronisation effect.  The Hostinger version
  // exclusively uses localStorage for persistence.

  // When apiBaseUrl is set, fetch all entities from the backend and populate
  // local state.  Each table returns an array of objects with an id and
  // associated properties.  Settings and company_profile tables may
  // contain a single row.
  useEffect(() => {
    if (!apiBaseUrl) return;
    const fetchAll = async () => {
      try {
        const svc = await fetchCollection('services');
        setServices(svc || []);
        const ven = await fetchCollection('vendors');
        setVendors(ven || []);
        const cli = await fetchCollection('clients');
        setClients(cli || []);
        const meet = await fetchCollection('meetings');
        setMeetings(meet || []);
        const comp = await fetchCollection('company_profile');
        if (comp && comp.length > 0) {
          setCompanyProfile((prev) => ({ ...prev, ...comp[0] }));
        }
        const quo = await fetchCollection('quotations');
        setQuotations(quo || []);
        const inv = await fetchCollection('invoices');
        setInvoices(inv || []);
        const exp = await fetchCollection('expenses');
        setExpenses(exp || []);
        const pay = await fetchCollection('payments');
        setPayments(pay || []);
        const sal = await fetchCollection('sales');
        setSales(sal || []);
        const lend = await fetchCollection('lenders');
        setLenders(lend || []);
        const keys = await fetchCollection('settings');
        if (keys && keys.length > 0) {
          setGstApiKey(keys[0].gstApiKey || '');
          setQuoteCounter(keys[0].quoteCounter || 1);
          setInvoiceCounter(keys[0].invoiceCounter || 1);
        }
      } catch (err) {
        console.error('Error fetching data from backend', err);
      }
    };
    fetchAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apiBaseUrl]);

  // Persist state to localStorage whenever relevant parts change
  useEffect(() => {
    const data = {
      credentials,
      services,
      vendors,
      clients,
      meetings,
      companyProfile,
      quotations,
      invoices,
      quoteCounter,
      invoiceCounter,
      expenses,
      payments,
      sales,
      lenders,
      gstApiKey,
    };
    localStorage.setItem('vaibwork_data', JSON.stringify(data));
  }, [credentials, services, vendors, clients, meetings, companyProfile, quotations, invoices, quoteCounter, invoiceCounter, expenses, payments, sales, lenders, gstApiKey]);

  // Persist API base URL whenever it changes
  useEffect(() => {
    if (apiBaseUrl) {
      localStorage.setItem('vaibwork_api', JSON.stringify({ baseUrl: apiBaseUrl }));
    }
  }, [apiBaseUrl]);

  // Removed Supabase configuration effect.

  // Login function verifies credentials and sets loggedIn true when matched
  const login = (id, password) => {
    if (id === credentials.id && password === credentials.password) {
      setLoggedIn(true);
      sessionStorage.setItem('vaibwork_logged', 'true');
      return true;
    }
    return false;
  };

  // Logout resets loggedIn state and sessionStorage flag
  const logout = () => {
    setLoggedIn(false);
    sessionStorage.removeItem('vaibwork_logged');
  };

  // Change credentials
  const updateCredentials = (id, password) => {
    setCredentials({ id, password });
  };

  /**
   * Update Supabase configuration.  When called with a URL and anon key,
   * these values are stored in state and localStorage and a new client
   * is instantiated.  Existing data will be synchronised from the
   * remote tables on next load.
   * @param {string} url Supabase project URL
   * @param {string} key Supabase anon key
   */
  // updateSupabaseConfig is removed because Supabase integration is not used in
  // the Hostinger version.  If you add a remote backend later, reintroduce
  // this function to store the project URL and anon key.
  // const updateSupabaseConfig = (url, key) => {
  //   setSupabaseUrl(url);
  //   setSupabaseKey(key);
  // };

  // Utility to generate incremental quote/invoice numbers
  const generateQuoteNumber = () => {
    const num = String(quoteCounter).padStart(6, '0');
    const newValue = quoteCounter + 1;
    setQuoteCounter(newValue);
    // Persist new counter to backend settings table
    if (apiBaseUrl) {
      updateItem('settings', 'singleton', { quoteCounter: newValue });
    }
    return `QT-${num}`;
  };

  const generateInvoiceNumber = () => {
    const num = String(invoiceCounter).padStart(6, '0');
    const newValue = invoiceCounter + 1;
    setInvoiceCounter(newValue);
    if (apiBaseUrl) {
      updateItem('settings', 'singleton', { invoiceCounter: newValue });
    }
    return `INV-${num}`;
  };

  // CRUD operations for each dataset

  // Services CRUD
  const addService = async (service) => {
    const newItem = { ...service, id: Date.now().toString() };
    setServices((prev) => [...prev, newItem]);
    if (apiBaseUrl) {
      await createItem('services', newItem);
    }
  };
  const updateService = async (id, data) => {
    setServices((prev) => prev.map((s) => (s.id === id ? { ...s, ...data } : s)));
    if (apiBaseUrl) {
      await updateItem('services', id, data);
    }
  };
  const removeService = async (id) => {
    setServices((prev) => prev.filter((s) => s.id !== id));
    if (apiBaseUrl) {
      await deleteItem('services', id);
    }
  };

  // Vendors CRUD
  const addVendor = async (vendor) => {
    const newItem = { ...vendor, id: Date.now().toString() };
    setVendors((prev) => [...prev, newItem]);
    if (apiBaseUrl) {
      await createItem('vendors', newItem);
    }
  };
  const updateVendor = async (id, data) => {
    setVendors((prev) => prev.map((v) => (v.id === id ? { ...v, ...data } : v)));
    if (apiBaseUrl) {
      await updateItem('vendors', id, data);
    }
  };
  const removeVendor = async (id) => {
    setVendors((prev) => prev.filter((v) => v.id !== id));
    if (apiBaseUrl) {
      await deleteItem('vendors', id);
    }
  };

  // Clients CRUD
  const addClient = async (client) => {
    const newItem = { ...client, id: Date.now().toString() };
    setClients((prev) => [...prev, newItem]);
    if (apiBaseUrl) {
      await createItem('clients', newItem);
    }
  };
  const updateClient = async (id, data) => {
    setClients((prev) => prev.map((c) => (c.id === id ? { ...c, ...data } : c)));
    if (apiBaseUrl) {
      await updateItem('clients', id, data);
    }
  };
  const removeClient = async (id) => {
    setClients((prev) => prev.filter((c) => c.id !== id));
    if (apiBaseUrl) {
      await deleteItem('clients', id);
    }
  };

  // Meetings CRUD
  const addMeeting = async (meeting) => {
    const newItem = { ...meeting, id: Date.now().toString() };
    setMeetings((prev) => [...prev, newItem]);
    if (apiBaseUrl) {
      await createItem('meetings', newItem);
    }
  };
  const updateMeeting = async (id, data) => {
    setMeetings((prev) => prev.map((m) => (m.id === id ? { ...m, ...data } : m)));
    if (apiBaseUrl) {
      await updateItem('meetings', id, data);
    }
  };
  const removeMeeting = async (id) => {
    setMeetings((prev) => prev.filter((m) => m.id !== id));
    if (apiBaseUrl) {
      await deleteItem('meetings', id);
    }
  };

  // Company profile
  const saveCompanyProfile = async (data) => {
    setCompanyProfile((prev) => ({ ...prev, ...data }));
    if (apiBaseUrl) {
      // Upsert into company_profile table with id 'singleton'
      await updateItem('company_profile', 'singleton', data);
    }
  };

  // Quotations CRUD
  const addQuotation = async (quotation) => {
    const newItem = { ...quotation, id: Date.now().toString() };
    setQuotations((prev) => [...prev, newItem]);
    if (apiBaseUrl) {
      await createItem('quotations', newItem);
    }
  };
  const updateQuotation = async (id, data) => {
    setQuotations((prev) => prev.map((q) => (q.id === id ? { ...q, ...data } : q)));
    if (apiBaseUrl) {
      await updateItem('quotations', id, data);
    }
  };
  const removeQuotation = async (id) => {
    setQuotations((prev) => prev.filter((q) => q.id !== id));
    if (apiBaseUrl) {
      await deleteItem('quotations', id);
    }
  };

  // Invoices CRUD
  const addInvoice = async (invoice) => {
    const newItem = { ...invoice, id: Date.now().toString() };
    setInvoices((prev) => [...prev, newItem]);
    if (apiBaseUrl) {
      await createItem('invoices', newItem);
    }
  };
  const updateInvoice = async (id, data) => {
    setInvoices((prev) => prev.map((inv) => (inv.id === id ? { ...inv, ...data } : inv)));
    if (apiBaseUrl) {
      await updateItem('invoices', id, data);
    }
  };
  const removeInvoice = async (id) => {
    setInvoices((prev) => prev.filter((inv) => inv.id !== id));
    if (apiBaseUrl) {
      await deleteItem('invoices', id);
    }
  };

  // Expense operations
  const addExpense = async (expense) => {
    const newItem = { ...expense, id: Date.now().toString() };
    setExpenses((prev) => [...prev, newItem]);
    if (apiBaseUrl) {
      await createItem('expenses', newItem);
    }
  };
  const updateExpense = async (id, data) => {
    setExpenses((prev) => prev.map((ex) => (ex.id === id ? { ...ex, ...data } : ex)));
    if (apiBaseUrl) {
      await updateItem('expenses', id, data);
    }
  };
  const removeExpense = async (id) => {
    setExpenses((prev) => prev.filter((ex) => ex.id !== id));
    if (apiBaseUrl) {
      await deleteItem('expenses', id);
    }
  };

  // Payment operations
  const addPayment = async (payment) => {
    const newItem = { ...payment, id: Date.now().toString() };
    setPayments((prev) => [...prev, newItem]);
    if (apiBaseUrl) {
      await createItem('payments', newItem);
    }
  };
  const updatePayment = async (id, data) => {
    setPayments((prev) => prev.map((p) => (p.id === id ? { ...p, ...data } : p)));
    if (apiBaseUrl) {
      await updateItem('payments', id, data);
    }
  };
  const removePayment = async (id) => {
    setPayments((prev) => prev.filter((p) => p.id !== id));
    if (apiBaseUrl) {
      await deleteItem('payments', id);
    }
  };

  // Sales operations
  const addSale = async (sale) => {
    const newItem = { ...sale, id: Date.now().toString() };
    setSales((prev) => [...prev, newItem]);
    if (apiBaseUrl) {
      await createItem('sales', newItem);
    }
  };
  const updateSale = async (id, data) => {
    setSales((prev) => prev.map((s) => (s.id === id ? { ...s, ...data } : s)));
    if (apiBaseUrl) {
      await updateItem('sales', id, data);
    }
  };
  const removeSale = async (id) => {
    setSales((prev) => prev.filter((s) => s.id !== id));
    if (apiBaseUrl) {
      await deleteItem('sales', id);
    }
  };

  // Lender operations
  const addLender = async (lender) => {
    const newItem = { ...lender, id: Date.now().toString() };
    setLenders((prev) => [...prev, newItem]);
    if (apiBaseUrl) {
      await createItem('lenders', newItem);
    }
  };
  const updateLender = async (id, data) => {
    setLenders((prev) => prev.map((l) => (l.id === id ? { ...l, ...data } : l)));
    if (apiBaseUrl) {
      await updateItem('lenders', id, data);
    }
  };
  const removeLender = async (id) => {
    setLenders((prev) => prev.filter((l) => l.id !== id));
    if (apiBaseUrl) {
      await deleteItem('lenders', id);
    }
  };

  // GST API key
  const updateGstApiKey = (key) => {
    setGstApiKey(key);
  };

  /**
   * Update the API base URL.  When set to a non-empty string the app will
   * fetch and store data using the PHP backend.  When cleared the app
   * falls back to localStorage for persistence.  The value is stored in
   * localStorage under 'vaibwork_api'.
   */
  const updateApiConfig = (url) => {
    setApiBaseUrl(url);
  };

  const value = {
    credentials,
    loggedIn,
    services,
    vendors,
    clients,
    meetings,
    companyProfile,
    quotations,
    invoices,
    quoteCounter,
    invoiceCounter,
    login,
    logout,
    updateCredentials,
    addService,
    updateService,
    removeService,
    addVendor,
    updateVendor,
    removeVendor,
    addClient,
    updateClient,
    removeClient,
    addMeeting,
    updateMeeting,
    removeMeeting,
    saveCompanyProfile,
    addQuotation,
    updateQuotation,
    removeQuotation,
    addInvoice,
    updateInvoice,
    removeInvoice,
    generateQuoteNumber,
    generateInvoiceNumber,
    // New state & operations
    expenses,
    addExpense,
    updateExpense,
    removeExpense,
    payments,
    addPayment,
    updatePayment,
    removePayment,
    sales,
    addSale,
    updateSale,
    removeSale,
    lenders,
    addLender,
    updateLender,
    removeLender,
    gstApiKey,
    updateGstApiKey,
    apiBaseUrl,
    updateApiConfig,
  };

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export const useData = () => useContext(DataContext);
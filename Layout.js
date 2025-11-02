import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { useData } from './DataContext';

/**
 * Layout component wraps page content with a sidebar navigation and
 * optional mobile toggle. It uses next/router to highlight active
 * links. The sidebar can be collapsed on small screens by toggling
 * a CSS class. Each page using this layout should wrap its content
 * within <Layout> to gain a consistent look and navigation. The
 * logout link calls the logout function from DataContext.
 */
export default function Layout({ children }) {
  const router = useRouter();
  const { logout } = useData();
  const [open, setOpen] = useState(false);

  const navItems = [
    { href: '/dashboard', label: 'Dashboard' },
    { href: '/inventory', label: 'Inventory' },
    { href: '/vendors', label: 'Vendors' },
    { href: '/clients', label: 'Clients' },
    { href: '/meetings', label: 'Meetings' },
    { href: '/company-profile', label: 'Company Profile' },
    { href: '/quotations', label: 'Quotations' },
    { href: '/invoices', label: 'Invoices' },
    { href: '/expenses', label: 'Expenses' },
    { href: '/payments', label: 'Payments' },
    { href: '/sales', label: 'Sales' },
    { href: '/lenders', label: 'Lenders' },
    { href: '/settings', label: 'Settings' },
  ];

  return (
    <div className="layout">
      <button
        className="mobile-toggle"
        onClick={() => setOpen(!open)}
        aria-label="Toggle navigation"
      >
        ☰
      </button>
      <aside className={`sidebar ${open ? 'open' : ''}`}>
        <h2>VAIBWORK</h2>
        <nav>
          {navItems.map((item) => (
            <Link key={item.href} href={item.href} legacyBehavior>
              <a
                className={router.pathname === item.href ? 'active' : ''}
                onClick={() => setOpen(false)}
              >
                {item.label}
              </a>
            </Link>
          ))}
          <a
            href="#"
            onClick={(e) => {
              e.preventDefault();
              logout();
              router.push('/');
            }}
          >
            Logout
          </a>
        </nav>
      </aside>
      <main className="content">{children}</main>
    </div>
  );
}
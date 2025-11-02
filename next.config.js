/**
 * Custom Next.js configuration for a flattened project structure. When the
 * repository contains all source files in the root directory (with no
 * `pages` folder), Next will normally fail to find any page modules.
 *
 * To work around this limitation, this configuration dynamically
 * creates a temporary `pages` directory at build time and copies the
 * root-level page files into it. The generated `pages` folder is not
 * committed to the repository and is created on demand. As long as the
 * root contains files like `index.js`, `dashboard.js`, `inventory.js`,
 * etc., they will be copied into `pages` before the build runs.
 */
const fs = require('fs');
const path = require('path');

// Determine the root of the project. `__dirname` points to the folder
// where this config file resides (the repository root in our case).
const projectRoot = __dirname;

// List of filenames in the root that should be treated as pages. When
// adding a new page file, include its filename here so it is copied
// into the `pages` directory for Next.js to discover. Note that
// supporting files (like the context, layout and global styles) will
// also be copied separately to satisfy relative imports within the
// flattened pages.
const potentialPages = [
  'index.js',
  'dashboard.js',
  'inventory.js',
  'vendors.js',
  'clients.js',
  'meetings.js',
  'company-profile.js',
  'quotations.js',
  'invoices.js',
  'settings.js',
  '_app.js',
  'payments.js',
  'expenses.js',
  'sales.js',
  'lenders.js',
];


// Ensure a pages directory exists and copy each potential page into it. If
// the pages directory already contains a file it will be overwritten on
// every run to keep the copies in sync with the root versions.
const pagesDir = path.join(projectRoot, 'pages');
try {
  if (!fs.existsSync(pagesDir)) {
    fs.mkdirSync(pagesDir);
  }
  potentialPages.forEach((file) => {
    const src = path.join(projectRoot, file);
    const dest = path.join(pagesDir, file);
    if (fs.existsSync(src)) {
      fs.copyFileSync(src, dest);
    }
  });
} catch (err) {
  console.warn('Warning: failed to set up temporary pages directory:', err);
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  eslint: {
    // Disables eslint warnings on build. This repository does not ship eslint
    ignoreDuringBuilds: true,
  },
  images: {
    // Disable image optimization since we are not using the Next.js image
    // component and want to avoid build errors when deploying a flattened
    // project structure.
    unoptimized: true,
  },
  // Export the application as a static site. This enables deployment on
  // shared hosting where Node.js is not available. Running
  // `next build && next export` will generate an `out` folder containing
  // static HTML, CSS and JavaScript files. All interactive
  // functionality remains client-side.
  output: 'export',
};

module.exports = nextConfig;
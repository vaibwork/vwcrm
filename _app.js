// When this file is copied into the temporary pages directory the relative
// imports must reference the parent folder (the project root) to find
// their modules. Using '../' here works both in the flattened root
// (this file is unused there) and in the copied pages version.
import '../globals.css';
import { DataProvider } from '../DataContext';
import Head from 'next/head';

export default function App({ Component, pageProps }) {
  return (
    <DataProvider>
      {/*
        Head component ensures a favicon is set for all pages. Using a PNG
        favicon avoids additional conversion steps and keeps the bundled
        assets simple. If a different image is desired the user can
        replace public/favicon.png with their preferred file. */}
      <Head>
        {/* Favicon lives in the same directory when the project is flattened */}
        <link rel="icon" href="./favicon.png" />
        <title>VAIBWORK Management</title>
      </Head>
      <Component {...pageProps} />
    </DataProvider>
  );
}
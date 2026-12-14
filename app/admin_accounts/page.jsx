"use client";

import dynamic from 'next/dynamic';
import { useState, useEffect } from 'react';

// Dynamically import the AdminAccounts component to avoid SSR issues
const AdminAccounts = dynamic(() => import('../../src/pages_components/AdminAccounts'), {
  ssr: false,
  loading: () => <div>Loading...</div>
});

export default function AdminAccountsPage() {
  const [isClient, setIsClient] = useState(false);

  useEffect(() => {
    setIsClient(true);
  }, []);

  if (!isClient) {
    return <div>Loading...</div>;
  }

  return <AdminAccounts />;
}

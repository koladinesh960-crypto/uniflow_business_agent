'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function Home() {
  const router = useRouter();

  useEffect(() => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('uniflow_token') : null;
    router.replace(token ? '/dashboard' : '/login');
  }, [router]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-surface-900">
      <div className="animate-pulse-slow">
        <h1 className="text-3xl font-bold gradient-text">UniFlow</h1>
        <p className="text-slate-400 mt-2">Loading...</p>
      </div>
    </div>
  );
}

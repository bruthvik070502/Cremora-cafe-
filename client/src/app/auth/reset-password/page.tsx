'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { FloatingInput, MagneticButton } from '@/components/ui/Primitives';
import { apiFetch, ApiError } from '@/lib/api';
import { useUIStore } from '@/stores/uiStore';

function ResetPasswordInner() {
  const params = useSearchParams();
  const router = useRouter();
  const pushToast = useUIStore((s) => s.pushToast);
  const [token, setToken] = useState(params?.get('token') ?? '');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await apiFetch('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ token, password }),
      });
      pushToast({ title: 'Password updated', description: 'You may now sign in.' });
      router.push('/auth/login');
    } catch (err) {
      pushToast({
        title: 'Reset failed',
        description: err instanceof ApiError ? err.message : 'Invalid or expired token',
        tone: 'warning',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="mx-auto flex min-h-[75vh] max-w-md items-center px-6 py-12">
      <div className="w-full rounded-3xl border border-[var(--hairline)] bg-[var(--surface-strong)] p-8 shadow-[var(--shadow-soft)]">
        <p className="text-[10px] uppercase tracking-[0.22em] text-muted">Choose New Password</p>
        <h1 className="mt-2 font-serif text-4xl italic text-ink">Update password</h1>
        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          <FloatingInput label="Reset Token" required value={token} onChange={(e) => setToken(e.target.value)} />
          <FloatingInput
            label="New Password (8+ chars)"
            type="password"
            minLength={8}
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <MagneticButton type="submit" loading={loading} size="lg" className="w-full">
            Save New Password
          </MagneticButton>
        </form>
      </div>
    </main>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="py-20 text-center text-xs text-muted">Loading…</div>}>
      <ResetPasswordInner />
    </Suspense>
  );
}

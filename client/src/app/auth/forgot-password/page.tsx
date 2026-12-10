'use client';

import Link from 'next/link';
import { useState } from 'react';
import { FloatingInput, MagneticButton } from '@/components/ui/Primitives';
import { apiFetch } from '@/lib/api';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [devToken, setDevToken] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await apiFetch<{ message: string; devResetToken?: string }>(
        '/auth/forgot-password',
        { method: 'POST', body: JSON.stringify({ email }) },
      );
      setMessage(res.message);
      if (res.devResetToken) setDevToken(res.devResetToken);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="mx-auto flex min-h-[75vh] max-w-md items-center px-6 py-12">
      <div className="w-full rounded-3xl border border-[var(--hairline)] bg-[var(--surface-strong)] p-8 shadow-[var(--shadow-soft)]">
        <p className="text-[10px] uppercase tracking-[0.22em] text-muted">Password Recovery</p>
        <h1 className="mt-2 font-serif text-4xl italic text-ink">Reset your key</h1>
        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          <FloatingInput
            label="Account Email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <MagneticButton type="submit" loading={loading} size="lg" className="w-full">
            Send Reset Link
          </MagneticButton>
        </form>
        {message && <p className="mt-4 text-xs text-ink">{message}</p>}
        {devToken && (
          <div className="mt-3 rounded-2xl border border-[var(--hairline)] bg-bg p-3 text-[11px]">
            <p className="text-muted">Dev reset token:</p>
            <code className="break-all text-ink">{devToken}</code>
            <Link
              href={`/auth/reset-password?token=${devToken}`}
              className="mt-2 block font-medium text-ink underline"
            >
              Continue to Reset Password →
            </Link>
          </div>
        )}
      </div>
    </main>
  );
}

'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { FloatingInput, MagneticButton } from '@/components/ui/Primitives';
import { apiFetch, ApiError } from '@/lib/api';
import { useUIStore } from '@/stores/uiStore';
import type { UserProfile } from '@/types/cremora';

const loginSchema = z.object({
  email: z.string().email('Enter a valid email'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

type LoginForm = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const router = useRouter();
  const pushToast = useUIStore((s) => s.pushToast);
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<LoginForm>({ resolver: zodResolver(loginSchema) });

  const onSubmit = async (values: LoginForm) => {
    setSubmitting(true);
    try {
      const res = await apiFetch<{ user: UserProfile }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify(values),
      });
      pushToast({ title: `Welcome back, ${res.user.name}` });
      router.push(res.user.role === 'admin' || res.user.role === 'staff' ? '/admin' : '/profile');
    } catch (err) {
      pushToast({
        title: 'Sign in failed',
        description: err instanceof ApiError ? err.message : 'Check your credentials',
        tone: 'warning',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="mx-auto flex min-h-[78vh] max-w-md items-center px-6 py-12">
      <div className="w-full rounded-3xl border border-[var(--hairline)] bg-[var(--surface-strong)] p-8 shadow-[var(--shadow-soft)] backdrop-blur-xl">
        <p className="text-[10px] uppercase tracking-[0.22em] text-muted">Cremora Member Access</p>
        <h1 className="mt-2 font-serif text-4xl italic text-ink">Sign in</h1>

        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-5">
          <FloatingInput label="Email" type="email" error={errors.email?.message} {...register('email')} />
          <FloatingInput
            label="Password"
            type="password"
            error={errors.password?.message}
            {...register('password')}
          />

          <MagneticButton type="submit" loading={submitting} size="lg" className="w-full">
            Sign in
          </MagneticButton>
        </form>

        <div className="mt-5 rounded-2xl border border-[var(--hairline)] bg-bg/60 p-3.5 text-[11px] text-muted">
          <p className="font-medium text-ink">Quick demo accounts (password: Cremora@2026)</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {[
              { label: 'Customer', email: 'guest@cremora.cafe' },
              { label: 'Barista', email: 'barista@cremora.cafe' },
              { label: 'Admin', email: 'admin@cremora.cafe' },
            ].map((demo) => (
              <button
                key={demo.email}
                type="button"
                onClick={() => {
                  setValue('email', demo.email);
                  setValue('password', 'Cremora@2026');
                }}
                className="rounded-full border border-[var(--hairline)] bg-[var(--surface)] px-3 py-1 text-[10px] text-ink hover:border-ink"
              >
                Fill {demo.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-6 flex items-center justify-between text-xs text-muted">
          <Link href="/auth/forgot-password" className="hover:text-ink hover:underline">
            Forgot password?
          </Link>
          <Link href="/auth/register" className="font-medium text-ink hover:underline">
            Create account →
          </Link>
        </div>
      </div>
    </main>
  );
}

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

const registerSchema = z.object({
  name: z.string().min(2, 'Enter your full name'),
  email: z.string().email('Enter a valid email'),
  phone: z.string().optional(),
  password: z.string().min(8, 'Use at least 8 characters'),
});

type RegisterForm = z.infer<typeof registerSchema>;

export default function RegisterPage() {
  const router = useRouter();
  const pushToast = useUIStore((s) => s.pushToast);
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterForm>({ resolver: zodResolver(registerSchema) });

  const onSubmit = async (values: RegisterForm) => {
    setSubmitting(true);
    try {
      await apiFetch('/auth/register', { method: 'POST', body: JSON.stringify(values) });
      pushToast({ title: 'Welcome to Cremora', description: 'Your account is active.' });
      router.push('/profile');
    } catch (err) {
      pushToast({
        title: 'Registration failed',
        description: err instanceof ApiError ? err.message : 'Unable to register',
        tone: 'warning',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="mx-auto flex min-h-[78vh] max-w-md items-center px-6 py-12">
      <div className="w-full rounded-3xl border border-[var(--hairline)] bg-[var(--surface-strong)] p-8 shadow-[var(--shadow-soft)]">
        <p className="text-[10px] uppercase tracking-[0.22em] text-muted">Join the Atelier</p>
        <h1 className="mt-2 font-serif text-4xl italic text-ink">Create Account</h1>

        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-5">
          <FloatingInput label="Full Name" error={errors.name?.message} {...register('name')} />
          <FloatingInput label="Email" type="email" error={errors.email?.message} {...register('email')} />
          <FloatingInput label="Phone (optional)" {...register('phone')} />
          <FloatingInput
            label="Password (8+ chars)"
            type="password"
            error={errors.password?.message}
            {...register('password')}
          />

          <MagneticButton type="submit" loading={submitting} size="lg" className="w-full">
            Create Account
          </MagneticButton>
        </form>

        <p className="mt-6 text-center text-xs text-muted">
          Already have an account?{' '}
          <Link href="/auth/login" className="font-medium text-ink underline">
            Sign in
          </Link>
        </p>
      </div>
    </main>
  );
}

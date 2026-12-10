'use client';

import { useState } from 'react';
import { FloatingInput, MagneticButton } from '@/components/ui/Primitives';
import { apiFetch } from '@/lib/api';
import { useUIStore } from '@/stores/uiStore';

export default function ContactPage() {
  const pushToast = useUIStore((s) => s.pushToast);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await apiFetch('/contact', {
        method: 'POST',
        body: JSON.stringify({ name, email, subject, message }),
      });
      pushToast({ title: 'Note received', description: 'Our roastery team will reply shortly.' });
      setName('');
      setEmail('');
      setSubject('');
      setMessage('');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="mx-auto grid max-w-5xl gap-10 px-6 py-14 lg:grid-cols-2">
      <div>
        <p className="text-[10px] uppercase tracking-[0.22em] text-muted">Get in Touch</p>
        <h1 className="mt-2 font-serif text-5xl font-light italic text-ink">Contact the Atelier</h1>
        <p className="mt-4 text-xs leading-relaxed text-muted">
          Wholesale beans, private espresso-bar pop-ups, dietary questions, or courtyard events —
          write to us anytime.
        </p>
        <div className="mt-8 space-y-2 text-xs text-ink">
          <p>14 Pali Hill Courtyard, Bandra West, Mumbai 400050</p>
          <p className="text-muted">hello@cremora.cafe · +91 22 4092 1810</p>
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-5 rounded-3xl border border-[var(--hairline)] bg-[var(--surface-strong)] p-8 shadow-[var(--shadow-soft)]"
      >
        <FloatingInput label="Your Name" required value={name} onChange={(e) => setName(e.target.value)} />
        <FloatingInput label="Email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <FloatingInput label="Subject" required value={subject} onChange={(e) => setSubject(e.target.value)} />
        <div>
          <label className="text-[10px] uppercase tracking-[0.14em] text-muted">Message</label>
          <textarea
            required
            minLength={8}
            rows={4}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="mt-2 w-full rounded-2xl border border-[var(--hairline)] bg-bg/60 p-3 text-xs text-ink outline-none focus:border-ink"
          />
        </div>
        <MagneticButton type="submit" loading={loading} size="lg" className="w-full">
          Send Message
        </MagneticButton>
      </form>
    </main>
  );
}

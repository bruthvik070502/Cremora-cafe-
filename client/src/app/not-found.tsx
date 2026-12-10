import Link from 'next/link';
import { MagneticButton } from '@/components/ui/Primitives';

export default function NotFound() {
  return (
    <main className="flex min-h-[75vh] flex-col items-center justify-center px-6 text-center">
      <p className="font-serif text-[18vw] font-light leading-none tracking-[-0.03em] text-muted/20 sm:text-[12vw]">
        404
      </p>
      <h1 className="-mt-6 font-serif text-4xl italic text-ink">This glass is empty.</h1>
      <p className="mt-2 max-w-md text-xs text-muted">
        The page you requested could not be found. Return to the espresso bar to compose your pour.
      </p>
      <div className="mt-6 flex gap-3">
        <Link href="/">
          <MagneticButton>Return Home</MagneticButton>
        </Link>
        <Link href="/compose/the-tiramisu-pour">
          <MagneticButton variant="secondary">Open The Composer</MagneticButton>
        </Link>
      </div>
    </main>
  );
}

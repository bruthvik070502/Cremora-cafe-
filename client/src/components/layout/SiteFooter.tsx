import Link from 'next/link';

export function SiteFooter() {
  return (
    <footer className="relative z-10 border-t border-[var(--hairline)] bg-bg-2/70 backdrop-blur-sm">
      <div className="mx-auto grid max-w-7xl gap-10 px-6 py-14 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <p className="font-serif text-3xl italic text-ink">Cremora</p>
          <p className="mt-3 text-xs leading-relaxed text-muted">
            Architectural specialty coffee, first-harvest Uji matcha, and 72-hour French pastry —
            composed layer by layer to your exact taste.
          </p>
        </div>

        <div>
          <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-muted">Explore</p>
          <ul className="mt-3 space-y-2 text-xs text-ink">
            <li><Link href="/menu" className="hover:underline">Menu</Link></li>
            <li><Link href="/compose/the-tiramisu-pour" className="hover:underline">The Tiramisu Pour</Link></li>
            <li><Link href="/compose/custom-sandwich-builder" className="hover:underline">Build Your Own Order</Link></li>
            <li><Link href="/composer-lab" className="hover:underline">Composer Lab</Link></li>
          </ul>
        </div>

        <div>
          <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-muted">Visit & Info</p>
          <ul className="mt-3 space-y-2 text-xs text-ink">
            <li><Link href="/reservations" className="hover:underline">Table Reservations</Link></li>
            <li><Link href="/about" className="hover:underline">Our Roastery</Link></li>
            <li><Link href="/gallery" className="hover:underline">Editorial Gallery</Link></li>
            <li><Link href="/faq" className="hover:underline">FAQ</Link></li>
            <li><Link href="/contact" className="hover:underline">Contact</Link></li>
          </ul>
        </div>

        <div>
          <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-muted">Hours & Atelier</p>
          <p className="mt-3 text-xs text-ink">14 Pali Hill Courtyard, Bandra West</p>
          <p className="mt-1 text-xs text-muted">Mon – Fri: 07:30 – 22:30</p>
          <p className="text-xs text-muted">Sat – Sun: 08:00 – 23:30</p>
          <p className="mt-3 text-[11px] text-muted">hello@cremora.cafe · +91 22 4092 1810</p>
        </div>
      </div>

      <div className="border-t border-[var(--hairline)] px-6 py-4 text-center text-[11px] text-muted">
        © {new Date().getFullYear()} Cremora Roastery Atelier. Crafted with zero client price trust & 60fps calm motion.
      </div>
    </footer>
  );
}

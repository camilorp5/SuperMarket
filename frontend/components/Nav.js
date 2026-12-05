'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const LINKS = [
  { href: '/', icon: '🔎', label: 'Comparar' },
  { href: '/supermercados', icon: '🏪', label: 'Tiendas' },
  { href: '/registrar', icon: '+', label: 'Registrar', cta: true },
  { href: '/productos', icon: '📦', label: 'Productos' },
  { href: '/favoritos', icon: '★', label: 'Favoritos' },
];

export default function Nav() {
  const path = usePathname();
  return (
    <nav className="nav">
      {LINKS.map((l) => {
        const active = l.href === '/' ? path === '/' : path.startsWith(l.href);
        return (
          <Link key={l.href} href={l.href} className={`${active ? 'active' : ''} ${l.cta ? 'cta' : ''}`}>
            <span aria-hidden>{l.icon}</span>
            <span>{l.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

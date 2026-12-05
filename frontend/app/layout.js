import Nav from '@/components/Nav';
import './globals.css';

export const metadata = {
  title: 'Comparador de Súper',
  description: 'Registra compras y compara precio por kilo, litro o unidad entre supermercados.',
  applicationName: 'Comparador de Súper',
  appleWebApp: { capable: true, title: 'Súper', statusBarStyle: 'default' },
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#0f7b4f',
};

export default function RootLayout({ children }) {
  return (
    <html lang="es">
      <body>
        <Nav />
        <main>{children}</main>
      </body>
    </html>
  );
}

import './globals.css';

export const metadata = {
  title: 'Fantaciclismo Manageriale',
  description: 'Gestione leghe di fantaciclismo manageriale: rose, contratti, sponsor e bilanci.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="it">
      <body>{children}</body>
    </html>
  );
}

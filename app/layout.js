import '@fontsource/permanent-marker';
import './globals.css';

export const metadata = {
  title: 'Wheel and Deal · The cycling team manager game',
  description: 'Wheel and Deal: fantaciclismo manageriale. Rose, contratti, sponsor e bilanci della tua squadra.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="it">
      <body>{children}</body>
    </html>
  );
}

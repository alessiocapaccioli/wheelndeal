import './globals.css';

export const metadata = {
  title: 'Wheel & Deal · The cycling team manager game',
  description: 'Wheel & Deal: fantaciclismo manageriale. Rose, contratti, sponsor e bilanci della tua squadra.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="it">
      <body>{children}</body>
    </html>
  );
}

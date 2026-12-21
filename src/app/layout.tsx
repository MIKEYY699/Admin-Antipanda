import type { Metadata } from 'next';
import './globals.css';
import { AuthProvider } from '@/components/auth';
import { ToastProvider } from '@/components/ui';

export const metadata: Metadata = {
  title: 'DirectBite Admin',
  description: 'Manage restaurants, orders and promotions on DirectBite.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <ToastProvider>
          <AuthProvider>{children}</AuthProvider>
        </ToastProvider>
      </body>
    </html>
  );
}

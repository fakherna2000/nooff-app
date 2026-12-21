'use client';

import { ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { ThemeProvider } from 'next-themes';
import { AuthProvider } from '@/hooks/useAuth';
import { OfflineSyncProvider } from '@/hooks/useOfflineSync';

export function Providers({ children }: { children: ReactNode }) {
  // نعزل رابط الاستعادة حتى لا يستبدل جلسة المستخدم المفتوحة في المتصفح.
  if (usePathname() === '/reset-password') return <>{children}</>;
  return (
    <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false}>
      <AuthProvider>
        <OfflineSyncProvider>
          {children}
        </OfflineSyncProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}

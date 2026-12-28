'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { LogOut, Menu } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { Brand } from '@/components/brand';
import { LoadError } from '@/components/load-error';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/dialog';
import { api, authStatusQuery, type User } from '@/lib/api';
import { MODULES } from '@/lib/modules';
import { cn } from '@/lib/utils';

function Navigation({ user, onNavigate }: { user: User; onNavigate?: () => void }) {
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();
  const logout = useMutation({
    mutationFn: () => api('/auth/logout', { method: 'POST' }),
    onSuccess: () => {
      router.replace('/connexion');
      queryClient.clear();
    },
    onError: (error) => toast.error(error.message),
  });

  return (
    <div className="flex h-full flex-col">
      <nav aria-label="Navigation principale" className="flex-1">
        <ul className="space-y-0.5">
          {MODULES.map(({ slug, label, icon: Icon, planned }) => {
            const active = pathname === `/${slug}`;
            return (
              <li key={slug}>
                <Link
                  href={`/${slug}`}
                  onClick={onNavigate}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'flex h-11 items-center gap-3 rounded-md px-3 text-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40 lg:h-9.5',
                    active ? 'bg-secondary font-semibold text-secondary-foreground' : 'hover:bg-muted',
                    planned && !active && 'text-muted-foreground',
                  )}
                >
                  <Icon className="size-4.5 shrink-0" strokeWidth={1.75} />
                  <span className="flex-1">{label}</span>
                  {planned && (
                    <span className="text-xs text-muted-foreground" title={`Prévu pour la ${planned.version}`}>
                      {planned.version}
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <div className="mt-6 flex items-center justify-between gap-2 border-t pt-4 pl-3">
        <span className="min-w-0 truncate text-sm">{user.displayName}</span>
        <Button variant="ghost" size="icon" aria-label="Se déconnecter" title="Se déconnecter" disabled={logout.isPending} onClick={() => logout.mutate()}>
          <LogOut />
        </Button>
      </div>
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const status = useQuery(authStatusQuery);
  const [menuOpen, setMenuOpen] = useState(false);
  const user = status.data?.user;

  useEffect(() => {
    if (status.data && !status.data.user) router.replace('/connexion');
  }, [status.data, router]);

  if (status.isError && !user) {
    return <LoadError error={status.error} onRetry={() => void status.refetch()} />;
  }
  if (!user) return <p className="sr-only">Chargement…</p>;

  return (
    <div className="lg:grid lg:grid-cols-[16rem_1fr]">
      <aside className="sticky top-0 hidden h-dvh overflow-y-auto border-r bg-card px-3 py-5 lg:flex lg:flex-col">
        <Link href="/" className="mb-6 px-3">
          <Brand />
        </Link>
        <Navigation user={user} />
      </aside>

      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b bg-card px-4 lg:hidden">
        <Link href="/">
          <Brand />
        </Link>
        <Dialog open={menuOpen} onOpenChange={setMenuOpen}>
          <DialogTrigger asChild>
            <Button variant="ghost" size="icon" aria-label="Ouvrir le menu">
              <Menu className="size-5" />
            </Button>
          </DialogTrigger>
          <DialogContent side="left" title="Menu">
            <Navigation user={user} onNavigate={() => setMenuOpen(false)} />
          </DialogContent>
        </Dialog>
      </header>

      <main className="mx-auto w-full max-w-6xl min-w-0 px-4 py-6 sm:px-6 lg:px-10 lg:py-9">{children}</main>
    </div>
  );
}

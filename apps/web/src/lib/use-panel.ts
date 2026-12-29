import { usePathname, useRouter, useSearchParams } from 'next/navigation';

/**
 * Panneau latéral dont l'état vit dans l'adresse (`?ouvert=…`) : le bouton Retour du
 * téléphone le ferme au lieu de quitter la page.
 */
export function usePanel() {
  const router = useRouter();
  const pathname = usePathname();
  const opened = useSearchParams().get('ouvert');
  return {
    opened,
    open: (value: string) => router.push(`${pathname}?ouvert=${value}`, { scroll: false }),
    close: () => router.replace(pathname, { scroll: false }),
  };
}

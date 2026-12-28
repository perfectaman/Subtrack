import type { Metadata } from 'next';
import { PasswordForm } from '@/components/settings/password-form';
import { Button } from '@/components/ui/button';

export const metadata: Metadata = { title: 'Paramètres' };

export default function SettingsPage() {
  return (
    <div className="max-w-xl">
      <h1>Paramètres</h1>
      <PasswordForm />
      <section className="mt-8 border-t pt-6">
        <h2>Vos données</h2>
        <p className="mt-1 mb-4 text-sm text-muted-foreground">
          Téléchargez vos abonnements et vos paiements au format JSON. Le fichier n’est pas chiffré.
        </p>
        <Button variant="outline" asChild>
          <a href="/api/export" download>
            Exporter mes données
          </a>
        </Button>
      </section>
    </div>
  );
}

import type { Metadata } from 'next';
import { PasswordForm } from '@/components/settings/password-form';

export const metadata: Metadata = { title: 'Paramètres' };

export default function SettingsPage() {
  return (
    <div className="max-w-xl">
      <h1>Paramètres</h1>
      <PasswordForm />
    </div>
  );
}

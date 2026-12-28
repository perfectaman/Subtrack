'use client';

import { useMutation } from '@tanstack/react-query';
import { useRef, type FormEvent } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Field, FormError, Input } from '@/components/ui/field';
import { api } from '@/lib/api';

export function PasswordForm() {
  const form = useRef<HTMLFormElement>(null);
  const change = useMutation({
    mutationFn: (body: Record<string, FormDataEntryValue>) => api('/auth/password', { method: 'POST', body }),
    onSuccess: () => {
      form.current?.reset();
      toast.success('Mot de passe modifié. Vos autres appareils ont été déconnectés.');
    },
  });

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    change.mutate(Object.fromEntries(new FormData(event.currentTarget)));
  };

  return (
    <section className="mt-8 border-t pt-6">
      <h2>Mot de passe</h2>
      <p className="mt-1 text-sm text-muted-foreground">Le modifier déconnecte tous vos autres appareils.</p>
      <form ref={form} onSubmit={onSubmit} className="mt-4 max-w-sm space-y-4">
        <Field label="Mot de passe actuel">
          <Input name="currentPassword" type="password" autoComplete="current-password" required />
        </Field>
        <Field label="Nouveau mot de passe" hint="12 caractères ou plus.">
          <Input name="newPassword" type="password" autoComplete="new-password" required minLength={12} maxLength={200} />
        </Field>
        <FormError error={change.error} />
        <Button type="submit" disabled={change.isPending}>
          Modifier le mot de passe
        </Button>
      </form>
    </section>
  );
}

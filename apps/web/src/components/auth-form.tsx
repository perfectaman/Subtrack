'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useEffect, type FormEvent } from 'react';
import { Brand } from '@/components/brand';
import { LoadError } from '@/components/load-error';
import { Button } from '@/components/ui/button';
import { Field, FormError, Input } from '@/components/ui/field';
import { api, authStatusQuery, type AuthStatus, type User } from '@/lib/api';

export function AuthForm() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const status = useQuery(authStatusQuery);
  const isSetup = status.data?.setupRequired ?? false;

  const submit = useMutation({
    mutationFn: (body: Record<string, FormDataEntryValue>) =>
      api<User>(isSetup ? '/auth/setup' : '/auth/login', { method: 'POST', body }),
    onSuccess: (user) =>
      queryClient.setQueryData<AuthStatus>(authStatusQuery.queryKey, { setupRequired: false, user }),
  });

  useEffect(() => {
    if (status.data?.user) router.replace('/');
  }, [status.data, router]);

  if (status.isError) return <LoadError error={status.error} onRetry={() => void status.refetch()} />;
  if (!status.data || status.data.user) return null;

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    submit.mutate(Object.fromEntries(new FormData(event.currentTarget)));
  };

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-4 py-10">
      <Brand />
      <h1 className="mt-8">{isSetup ? 'Créez votre compte' : 'Connexion'}</h1>
      {isSetup && (
        <p className="mt-2 text-muted-foreground">
          Ce sera le seul compte de cette instance. Vos données restent sur votre serveur.
        </p>
      )}
      <form onSubmit={onSubmit} className="mt-6 space-y-4">
        {isSetup && (
          <Field label="Nom">
            <Input name="displayName" autoComplete="name" required maxLength={80} />
          </Field>
        )}
        <Field label="Courriel">
          <Input name="email" type="email" autoComplete="username" required maxLength={254} />
        </Field>
        <Field
          label="Mot de passe"
          hint={isSetup ? "12 caractères ou plus. Conservez-le : il n'existe pas de récupération par courriel." : undefined}
        >
          <Input
            name="password"
            type="password"
            autoComplete={isSetup ? 'new-password' : 'current-password'}
            required
            minLength={isSetup ? 12 : undefined}
            maxLength={200}
          />
        </Field>
        <FormError error={submit.error} />
        <Button type="submit" className="w-full" disabled={submit.isPending}>
          {isSetup ? 'Créer le compte' : 'Se connecter'}
        </Button>
      </form>
    </main>
  );
}

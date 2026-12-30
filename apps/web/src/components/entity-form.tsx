'use client';

import type { FormEvent, ReactNode } from 'react';
import { toast } from 'sonner';
import { readForm } from '@/components/form-fields';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogTrigger } from '@/components/ui/dialog';
import { FormError } from '@/components/ui/field';
import { api } from '@/lib/api';
import { useSave } from '@/lib/use-save';

interface Props {
  /** Adresse de la collection. Avec `id`, l'élément est modifié ; sinon il est créé. */
  path: string;
  item?: { id: string; name: string };
  addLabel: string;
  /** Ce que la suppression efface et ce qu'elle conserve. */
  deleteWarning: string;
  transform?: (fields: Record<string, unknown>) => Record<string, unknown>;
  onDone: () => void;
  children: ReactNode;
}

/** Formulaire d'ajout ou de modification, avec suppression confirmée. */
export function EntityForm({ path, item, addLabel, deleteWarning, transform, onDone, children }: Props) {
  const url = item ? `${path}/${item.id}` : path;
  const save = useSave(
    (body: Record<string, unknown>) => api<void>(url, { method: item ? 'PUT' : 'POST', body }),
    () => {
      toast.success(item ? 'Modifications enregistrées' : 'Ajout enregistré');
      onDone();
    },
  );
  const remove = useSave(
    () => api<void>(url, { method: 'DELETE' }),
    () => {
      toast.success(`${item?.name} supprimé`);
      onDone();
    },
    item?.id,
  );

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const fields = readForm(event.currentTarget);
    save.mutate(transform ? transform(fields) : fields);
  };

  return (
    <form onSubmit={onSubmit} className="grid grid-cols-2 gap-4">
      {children}
      <div className="col-span-2 space-y-4">
        <FormError error={save.error} />
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={save.isPending}>
            {item ? 'Enregistrer les modifications' : addLabel}
          </Button>
          {item && (
            <Dialog>
              <DialogTrigger asChild>
                <Button type="button" variant="ghost" className="text-destructive hover:bg-destructive/5 hover:text-destructive">
                  Supprimer
                </Button>
              </DialogTrigger>
              <DialogContent title={`Supprimer ${item.name} ?`} description={deleteWarning}>
                <FormError error={remove.error} />
                <div className="mt-2 flex flex-col gap-2 sm:flex-row-reverse">
                  <Button type="button" variant="destructive" disabled={remove.isPending} onClick={() => remove.mutate()}>
                    Supprimer définitivement
                  </Button>
                  <DialogClose asChild>
                    <Button type="button" variant="outline">
                      Conserver
                    </Button>
                  </DialogClose>
                </div>
              </DialogContent>
            </Dialog>
          )}
        </div>
      </div>
    </form>
  );
}

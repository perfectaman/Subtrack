'use client';

import Link from 'next/link';
import { EntityForm } from '@/components/entity-form';
import { ChoiceField } from '@/components/form-fields';
import { ItemList, ItemRow } from '@/components/item-list';
import { Button } from '@/components/ui/button';
import { Field, FormError, Input } from '@/components/ui/field';
import { api } from '@/lib/api';
import { formatCad, formatDate, localToday } from '@/lib/format';
import { ASSET_KINDS, type LiquidAsset, type Safety } from '@/lib/safety';
import { useSave } from '@/lib/use-save';
import { CheckRow } from './check-row';

export function AssetForm({ asset, onDone }: { asset?: LiquidAsset; onDone: () => void }) {
  return (
    <EntityForm
      path="/safety/assets"
      item={asset}
      addLabel="Ajouter"
      deleteWarning="Cette somme ne sera plus comptée dans votre autonomie."
      onDone={onDone}
    >
      <Field label="Nom" hint="Jamais de numéro de compte." className="col-span-2">
        <Input name="name" required maxLength={60} autoComplete="off" defaultValue={asset?.name} />
      </Field>
      <ChoiceField label="Type" name="kind" labels={ASSET_KINDS} value={asset?.kind} />
      <Field label="Montant (CAD)">
        <Input name="amount" required inputMode="decimal" placeholder="0,00" autoComplete="off" defaultValue={asset?.amount.replace('.', ',')} />
      </Field>
      <Field label="À la date du" className="col-span-2 sm:col-span-1">
        <Input name="asOf" type="date" required max={localToday()} defaultValue={localToday()} />
      </Field>
      <p className="col-span-2 text-[13px] text-muted-foreground">
        N’ajoutez ni votre compte principal ni une somme déjà suivie dans un objectif d’épargne : elle serait comptée deux fois. Ce montant ne
        change que si vous le modifiez.
      </p>
    </EntityForm>
  );
}

export function Liquidity({
  safety: { liquidity, incomes },
  onAdd,
  onOpen,
}: {
  safety: Safety;
  onAdd: () => void;
  onOpen: (id: string) => void;
}) {
  const saveGoal = useSave(({ id, liquid }: { id: string; liquid: boolean }) =>
    api<void>(`/safety/goals/${id}`, { method: 'PUT', body: { liquid } }),
  );
  const saveIncome = useSave(({ id, continues }: { id: string; continues: boolean }) =>
    api<void>(`/safety/incomes/${id}`, { method: 'PUT', body: { continues } }),
  );
  const { account, accountAsOf, assets, goals, total } = liquidity;
  return (
    <>
      <section>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2>Argent disponible{total !== null && ` : ${formatCad(total)}`}</h2>
          <Button variant="outline" size="sm" onClick={onAdd}>
            Ajouter un compte ou des espèces
          </Button>
        </div>
        <ul className="divide-y overflow-hidden rounded-lg border bg-card">
          <li className="flex items-center gap-3 px-4 py-3">
            <span className="min-w-0 flex-1">
              <span className="block font-medium">Compte principal</span>
              <Link href="/budget?ouvert=solde" className="text-[13px] text-primary underline-offset-4 hover:underline">
                {accountAsOf ? `Estimé d’après le solde du ${formatDate(accountAsOf)}, mettre à jour` : 'Indiquer le solde du compte'}
              </Link>
            </span>
            <span className="font-medium tabular-nums">{account ? formatCad(account) : 'Non renseigné'}</span>
          </li>
          {assets.map((asset) => (
            <ItemRow
              key={asset.id}
              name={asset.name}
              details={`${ASSET_KINDS[asset.kind]}, au ${formatDate(asset.asOf)}`}
              amount={formatCad(asset.amount)}
              onOpen={() => onOpen(asset.id)}
            />
          ))}
          {goals.map(({ id, name, amount, liquid }) => (
            <CheckRow
              key={id}
              label={name}
              details={liquid ? 'Objectif d’épargne, disponible rapidement' : 'Objectif d’épargne, non compté'}
              amount={formatCad(amount)}
              checked={liquid}
              disabled={saveGoal.isPending}
              onChange={(checked) => saveGoal.mutate({ id, liquid: checked })}
            />
          ))}
        </ul>
        <p className="mt-2 text-[13px] text-muted-foreground">
          Décochez une épargne que vous ne pourriez pas retirer rapidement. Les objectifs terminés ne sont pas comptés.
        </p>
        <div className="mt-3 empty:hidden">
          <FormError error={saveGoal.error} />
        </div>
      </section>
      {incomes.length > 0 && (
        <section>
          <h2 className="mb-1">Revenus qui continueraient</h2>
          <p className="mb-3 text-sm text-muted-foreground">Cochez ceux que vous recevriez encore sans votre emploi.</p>
          <ItemList>
            {incomes.map(({ id, name, monthly, continues }) => (
              <CheckRow
                key={id}
                label={name}
                amount={`${formatCad(monthly)} par mois`}
                checked={continues}
                disabled={saveIncome.isPending}
                onChange={(checked) => saveIncome.mutate({ id, continues: checked })}
              />
            ))}
          </ItemList>
          <div className="mt-3 empty:hidden">
            <FormError error={saveIncome.error} />
          </div>
        </section>
      )}
    </>
  );
}

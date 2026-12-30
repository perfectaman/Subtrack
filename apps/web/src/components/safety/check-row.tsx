import type { ReactNode } from 'react';

/** Ligne avec un choix oui ou non, enregistré aussitôt. */
export function CheckRow({
  label,
  details,
  amount,
  checked,
  disabled,
  onChange,
}: {
  label: ReactNode;
  details?: ReactNode;
  amount: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <li>
      <label className="flex cursor-pointer items-center gap-3 px-4 py-3 hover:bg-muted/60 has-disabled:cursor-default">
        <input
          type="checkbox"
          className="size-4.5 shrink-0 accent-primary"
          checked={checked}
          disabled={disabled}
          onChange={(event) => onChange(event.target.checked)}
        />
        <span className="min-w-0 flex-1">
          <span className="block font-medium break-words">{label}</span>
          {details && <span className="block text-[13px] text-muted-foreground">{details}</span>}
        </span>
        <span className="font-medium whitespace-nowrap tabular-nums">{amount}</span>
      </label>
    </li>
  );
}

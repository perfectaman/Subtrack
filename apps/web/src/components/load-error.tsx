import { Button } from '@/components/ui/button';

export function LoadError({ error, onRetry }: { error: Error; onRetry: () => void }) {
  return (
    <div role="alert" className="mx-auto max-w-md py-16 text-center">
      <h2>Les données n’ont pas pu être chargées</h2>
      <p className="mt-2 text-muted-foreground">{error.message}</p>
      <Button variant="outline" className="mt-5" onClick={onRetry}>
        Réessayer
      </Button>
    </div>
  );
}

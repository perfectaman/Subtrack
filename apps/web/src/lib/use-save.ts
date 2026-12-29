import { useMutation, useQueryClient } from '@tanstack/react-query';
import { authStatusQuery } from './api';

/**
 * Modifie des données, puis actualise tous les écrans : une seule écriture peut changer
 * le dashboard, les dépenses et les abonnements.
 * `deletedId` évite de redemander à l'API un élément qui vient d'être supprimé.
 */
export function useSave<Input = void, Output = void>(
  mutationFn: (input: Input) => Promise<Output>,
  onDone?: (output: Output) => void,
  deletedId?: string,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: (output) => {
      onDone?.(output);
      return queryClient.invalidateQueries({
        predicate: ({ queryKey }) =>
          queryKey[0] !== authStatusQuery.queryKey[0] && (!deletedId || queryKey[1] !== deletedId),
      });
    },
  });
}

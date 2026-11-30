import { QueryClient } from "@tanstack/react-query";

export async function optimisticPatch<T>(
  queryClient: QueryClient,
  queryKey: unknown[],
  updater: (current: T | undefined) => T,
  mutation: () => Promise<unknown>
) {
  await queryClient.cancelQueries({ queryKey });
  const previous = queryClient.getQueryData<T>(queryKey);
  queryClient.setQueryData<T>(queryKey, updater(previous));
  try {
    await mutation();
    await queryClient.invalidateQueries({ queryKey });
  } catch (error) {
    queryClient.setQueryData(queryKey, previous);
    throw error;
  }
}

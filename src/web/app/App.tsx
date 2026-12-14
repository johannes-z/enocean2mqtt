import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from '@tanstack/react-router';
import { router } from './router';

// Live WebSocket snapshots keep the cache current; refetch only when an action invalidates it.
const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  );
}

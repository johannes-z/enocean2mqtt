import { Outlet, useRouterState } from '@tanstack/react-router';
import { useState } from 'react';
import { findAppRoute } from '../../config/routes';
import { useLatestActionError } from '../../hooks/useAction';
import { useLiveSnapshot } from '../../lib/liveSnapshot';
import { Sidebar, TopBar } from './Navigation';

export function AppLayout() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const { snapshot, status, error: queryError } = useLiveSnapshot();
  const actionError = useLatestActionError();
  const [navigationOpen, setNavigationOpen] = useState(false);
  const error =
    (status === 'disconnected' ? 'Server connection lost. Reconnecting...' : '') ||
    actionError ||
    queryError?.message;

  return (
    <>
      <a
        className="skip-link"
        href="#main-content"
      >
        Skip to content
      </a>
      <div className={`app-shell ${navigationOpen ? 'navigation-open' : ''}`}>
        <Sidebar
          mqtt={snapshot?.mqtt ?? null}
          transport={snapshot?.transport ?? null}
          onNavigate={() => setNavigationOpen(false)}
        />
        <main
          className="main-content"
          id="main-content"
        >
          <TopBar
            title={findAppRoute(pathname)?.title ?? 'Page not found'}
            navigationOpen={navigationOpen}
            onToggleNavigation={() => setNavigationOpen(!navigationOpen)}
          />
          {error && (
            <div
              className="error-banner"
              role="alert"
            >
              {error}
            </div>
          )}
          <div className="page-content">
            {snapshot ? (
              <Outlet />
            ) : (
              <div
                className="loading-state"
                role="status"
              >
                Connecting to EnOcean2MQTT...
              </div>
            )}
          </div>
        </main>
      </div>
    </>
  );
}

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { BrowserRouter, HashRouter } from "react-router-dom";
import "@fontsource/inter";
import { App } from "./App";
import { hasAppApi } from "./lib/api";
import "./styles/globals.css";

// The installed app loads index.html from a file:// path, which can't carry routes, so it keeps
// the route in the hash (#/orders). The dev server and browser preview use normal paths.
const Router = window.location.protocol === "file:" ? HashRouter : BrowserRouter;

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    {hasAppApi ? (
      <QueryClientProvider client={queryClient}>
        <Router>
          <App />
        </Router>
        <ReactQueryDevtools initialIsOpen={false} />
      </QueryClientProvider>
    ) : (
      <main className="grid min-h-screen place-items-center p-6">
        <section role="alert" className="max-w-md space-y-3 rounded-lg border border-border p-6">
          <h1 className="text-xl font-semibold text-text-primary">Darzi couldn’t connect to local data</h1>
          <p className="text-text-secondary">
            Close this window and reopen the Darzi desktop app. If the message returns, reinstall Darzi or contact whoever set it up.
          </p>
        </section>
      </main>
    )}
  </StrictMode>
);

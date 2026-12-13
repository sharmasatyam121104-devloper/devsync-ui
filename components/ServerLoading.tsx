"use client";

import { Loader2, RefreshCw } from "lucide-react";
import Logo from "@/components/logo";
import { Button } from "@/components/ui/button";

export type ServerLoadingStatus = "loading" | "timeout";

interface ServerLoadingProps {
  status?: ServerLoadingStatus;
  onRetry?: () => void;
}

const WAKING_MESSAGE =
  "Please be patient for a few minutes. Our server is waking up. This may take a little longer.";

const DOTS = [0, 0.15, 0.3];

const ServerLoading = ({ status = "loading", onRetry }: ServerLoadingProps) => {
  const isLoading = status === "loading";

  return (
    <div className="fixed inset-0 z-50 flex min-h-screen w-full flex-col items-center justify-center overflow-hidden bg-background px-6 text-foreground">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 flex items-center justify-center"
      >
        <div className="h-[340px] w-[340px] rounded-full bg-primary/10 blur-3xl" />
      </div>

      <div className="relative flex w-full max-w-md flex-col items-center text-center">
        <div className="relative mb-9 flex items-center justify-center">
          <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
            <span
              aria-hidden
              className="block h-28 w-28 rounded-full bg-primary/25 blur-2xl"
              style={{ animation: "devsyncGlow 2.6s ease-in-out infinite" }}
            />
          </div>

          <div style={{ animation: "devsyncFloat 3s ease-in-out infinite" }}>
            <Logo size="lg" />
          </div>
        </div>

        {isLoading ? (
          <div
            role="status"
            aria-live="polite"
            className="flex flex-col items-center gap-5"
            style={{ animation: "devsyncFadeIn 0.4s ease-out" }}
          >
            <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin text-primary" />
              <span>Waking up the server…</span>
            </div>

            <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">
              {WAKING_MESSAGE}
            </p>

            <div aria-hidden className="flex items-center gap-1.5">
              {DOTS.map((delay) => (
                <span
                  key={delay}
                  className="h-1.5 w-1.5 rounded-full bg-primary"
                  style={{
                    animation: "devsyncDot 1.2s ease-in-out infinite",
                    animationDelay: `${delay}s`,
                  }}
                />
              ))}
            </div>
          </div>
        ) : (
          <div
            role="alert"
            className="flex w-full flex-col items-center gap-3"
            style={{ animation: "devsyncFadeIn 0.35s ease-out" }}
          >
            <h2 className="text-lg font-semibold tracking-tight text-foreground">
              Server is taking longer than expected.
            </h2>
            <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">
              Our server hasn&apos;t responded yet. Please try again in a moment.
            </p>
            <Button
              onClick={onRetry}
              size="lg"
              className="mt-2 h-11 w-full gap-2 rounded-md text-sm font-semibold sm:w-auto sm:px-6"
            >
              <RefreshCw className="h-4 w-4" />
              Retry Connection
            </Button>
          </div>
        )}
      </div>

      <style>{`
        @keyframes devsyncFloat {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-8px); }
        }
        @keyframes devsyncGlow {
          0%, 100% { opacity: 0.35; transform: scale(0.9); }
          50% { opacity: 0.75; transform: scale(1.12); }
        }
        @keyframes devsyncFadeIn {
          from { opacity: 0; transform: translateY(8px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes devsyncDot {
          0%, 100% { opacity: 0.3; transform: translateY(0); }
          50% { opacity: 1; transform: translateY(-3px); }
        }
      `}</style>
    </div>
  );
};

export default ServerLoading;

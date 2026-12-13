"use client";

import { Skeleton } from "antd";

interface PageSkeletonProps {
  rows?: number;
  fullScreen?: boolean;
}

const PageSkeleton = ({ rows = 5, fullScreen = false }: PageSkeletonProps) => {
  const body = (
    <Skeleton active title={{ width: "55%" }} paragraph={{ rows }} />
  );

  if (fullScreen) {
    return (
      <div className="fixed inset-0 z-40 flex min-h-screen w-full items-center justify-center overflow-hidden bg-background px-6">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 flex items-center justify-center"
        >
          <div className="h-[340px] w-[340px] rounded-full bg-primary/10 blur-3xl" />
        </div>

        <div className="relative w-full max-w-md">{body}</div>
      </div>
    );
  }

  return (
    <div className="flex min-h-[60vh] w-full items-center justify-center px-6">
      <div className="w-full max-w-md">{body}</div>
    </div>
  );
};

export default PageSkeleton;

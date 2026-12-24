export const Skeleton = ({ className = '' }) => (
  <div className={`animate-pulse rounded-lg bg-white/10 ${className}`} />
);

export const DashboardSkeleton = () => (
  <div className="max-w-7xl mx-auto px-4 py-6 space-y-6">
    {/* Header Banner Skeleton */}
    <div className="rounded-2xl bg-[#17142B] border border-white/10 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="space-y-2.5">
        <Skeleton className="h-5 w-32 rounded-full" />
        <Skeleton className="h-7 w-56" />
        <Skeleton className="h-4 w-72" />
      </div>
      <Skeleton className="h-10 w-36 rounded-xl" />
    </div>

    {/* KPI Cards Skeleton */}
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {[1, 2, 3, 4].map((n) => (
        <div
          key={n}
          className="bg-[#17142B] rounded-2xl border border-white/10 p-5 flex items-center justify-between"
        >
          <div className="space-y-2">
            <Skeleton className="h-3.5 w-24" />
            <Skeleton className="h-7 w-16" />
          </div>
          <Skeleton className="h-11 w-11 rounded-xl" />
        </div>
      ))}
    </div>

    {/* Form / Table Skeleton */}
    <div className="bg-[#17142B] rounded-2xl border border-white/10 p-6 space-y-4">
      <Skeleton className="h-6 w-48" />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {[1, 2, 3, 4].map((n) => (
          <Skeleton key={n} className="h-10 w-full rounded-xl" />
        ))}
      </div>
    </div>

    <div className="bg-[#17142B] rounded-2xl border border-white/10 p-6 space-y-3">
      <Skeleton className="h-6 w-52" />
      {[1, 2, 3, 4, 5].map((n) => (
        <Skeleton key={n} className="h-10 w-full" />
      ))}
    </div>
  </div>
);

export const PosSkeleton = () => (
  <div className="max-w-7xl mx-auto px-4 py-6 space-y-6">
    <div className="rounded-2xl bg-[#17142B] border border-white/10 p-5 flex items-center justify-between">
      <div className="space-y-2">
        <Skeleton className="h-6 w-56" />
        <Skeleton className="h-4 w-72" />
      </div>
      <Skeleton className="h-9 w-36 rounded-xl" />
    </div>

    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div className="lg:col-span-2 bg-[#17142B] rounded-2xl border border-white/10 p-5 space-y-4">
        <Skeleton className="h-10 w-full rounded-xl" />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <Skeleton key={n} className="h-20 w-full rounded-xl" />
          ))}
        </div>
      </div>
      <div className="bg-[#17142B] rounded-2xl border border-white/10 p-5 space-y-4">
        <Skeleton className="h-6 w-32" />
        <Skeleton className="h-9 w-full rounded-lg" />
        <Skeleton className="h-9 w-full rounded-lg" />
        <Skeleton className="h-32 w-full rounded-xl" />
        <Skeleton className="h-11 w-full rounded-xl" />
      </div>
    </div>
  </div>
);

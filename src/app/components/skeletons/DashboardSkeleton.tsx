// src/app/components/skeletons/DashboardSkeleton.tsx

export function CardSkeleton() {
  return (
    <div className="rounded-xl bg-gray-300 p-4 shadow-sm animate-pulse">
      <div className="h-6 w-3/4 rounded-md bg-gray-400"></div>
      <div className="mt-4 h-8 w-1/2 rounded-md bg-gray-400"></div>
    </div>
  );
}

export default function DashboardSkeleton() {
  return (
    <div>
      <h1 className="text-2xl font-bold mb-6">Dashboard</h1>
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        <CardSkeleton />
        <CardSkeleton />
        <CardSkeleton />
        <CardSkeleton />
      </div>
      <div className="mt-6 h-64 w-full rounded-xl bg-gray-300 animate-pulse"></div>
    </div>
  );
}
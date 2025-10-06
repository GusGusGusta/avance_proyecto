// src/app/dashboard/loading.tsx

import DashboardSkeleton from '../../components/skeletons/DashboardSkeleton';

export default function Loading() {
  // Simplemente retornas el componente de esqueleto.
  // Next.js lo mostrará automáticamente mientras page.tsx carga.
  return <DashboardSkeleton />;
}
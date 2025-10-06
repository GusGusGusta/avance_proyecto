// src/app/(app)/usuarios/loading.tsx

// Importamos el nuevo esqueleto específico para usuarios
import AdministracionSkeleton from '../../../components/skeletons/AdministracionSkeleton';

export default function Loading() {
  // Retornamos el esqueleto personalizado
  return <AdministracionSkeleton />;
}
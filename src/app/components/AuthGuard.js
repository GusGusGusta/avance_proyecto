// src/app/components/AuthGuard.js
'use client';

import { useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useAuth } from '../context/AuthContext';
import Swal from 'sweetalert2';

// ✅ Listas de permisos estandarizadas y exportadas para cada sección
export const ADMIN_PERMISSIONS = [
  'ADMINISTRACION_USUARIOS_ACCESS',
  'ADMINISTRACION_CARGOS_ACCESS',
  'ADMINISTRACION_PERMISOS_ACCESS',
  'ADMINISTRACION_PERFILES_ACCESO_ACCESS',
  'ADMINISTRACION_KAMS_ACCESS',
  'ADMINISTRACION_EQUIPOS_CE_ACCESS',
  'ADMINISTRACION_GRUPO_DIGI_ACCESS',
  'ADMINISTRACION_USER_ANDES_ACCESS',
  'ADMINISTRACION_CARGA_MASIVA_ACCESS',
  
  
];
export const CLIENTES_PERMISSIONS = [
  'CLIENTES_CLIENTES_ACCESS',
  'CLIENTES_COMERCIOS_ACCESS',
  'CLIENTES_CLIENTES_DELETE',
  'CLIENTES_COMERCIOS_DELETE',
];
export const EDIFICIOS_PERMISSIONS = [
    'EDIFICIOS_EDIFICIOS_ACCESS',
    'EDIFICIOS_TRABAJADORES_ACCESS'
];
export const SERVICIOS_PERMISSIONS = [
    'SERVICIOS_PAQUETES_ACCESS',
    'SERVICIOS_PLANES_ACCESS',
    'SERVICIOS_ESCANER_ACCESS',
    'SERVICIOS_CHIPS_ACCESS'
];
export const ECOMMERCE_PERMISSIONS = [
    'ECOMMERCE_CONTRATOS_ACCESS',
    'ECOMMERCE_CONSULTAS_ACCESS',
    'ECOMMERCE_MOVIL_ACCESS',
    'ECOMMERCE_HOGAR_ACCESS',
    'ECOMMERCE_CHIP_ACCESS',
    'ECOMMERCE_FREEL_ACCESS'
];

export const ADMIN_CLIENTES_PERMISSIONS = [
    'ADMINISTRACION_CLIENTES_REGIONES_COMUNAS_ACCESS'   
];






const PATH_PERMISSIONS = {
  // Dashboard - sin permiso requerido, acceso por defecto para usuarios autenticados
  // '/dashboard': 'DASHBOARD_DASHBOARD_ACCESS',

  // Clientes
  '/clientes/clientes': 'CLIENTES_CLIENTES_ACCESS',
  '/clientes/comercios': 'CLIENTES_COMERCIOS_ACCESS',

  // Edificios
  '/edificios/edificios': 'EDIFICIOS_EDIFICIOS_ACCESS',
  '/edificios/trabajadores': 'EDIFICIOS_TRABAJADORES_ACCESS',

  // Servicios
  '/servicios-planes/paquetes': 'SERVICIOS_PAQUETES_ACCESS',
  '/servicios-planes/planes': 'SERVICIOS_PLANES_ACCESS',
  '/servicios-planes/escaner_chips': 'SERVICIOS_ESCANER_ACCESS',
  '/servicios-planes/chips': 'SERVICIOS_CHIPS_ACCESS',
  '/servicios-planes/chips': 'SERVICIOS_CHIPS_ACCESS',


  // E-commerce
  '/e-commerce/info_contratos': 'ECOMMERCE_CONTRATOS_ACCESS',
  '/e-commerce/consultas': 'ECOMMERCE_CONSULTAS_ACCESS',
  '/e-commerce/movil': 'ECOMMERCE_MOVIL_ACCESS',
  '/e-commerce/hogar': 'ECOMMERCE_HOGAR_ACCESS',
  '/e-commerce/chip': 'ECOMMERCE_CHIP_ACCESS',
  '/e-commerce/freel': 'ECOMMERCE_FREEL_ACCESS',
  
  // Administración
  '/administracion/usuarios': 'ADMINISTRACION_USUARIOS_ACCESS',
  '/administracion/cargos': 'ADMINISTRACION_CARGOS_ACCESS',
  '/administracion/permisos': 'ADMINISTRACION_PERMISOS_ACCESS',
  '/administracion/perfiles-acceso': 'ADMINISTRACION_PERFILES_ACCESO_ACCESS',
  '/administracion/kams': 'ADMINISTRACION_KAMS_ACCESS',
  '/administracion/equipos-ce': 'ADMINISTRACION_EQUIPOS_CE_ACCESS',
  '/administracion/equipo-digi': 'ADMINISTRACION_GRUPO_DIGI_ACCESS',
  '/administracion/user-andes': 'ADMINISTRACION_USER_ANDES_ACCESS',
  '/administracion/carga-masiva': 'ADMINISTRACION_CARGA_MASIVA_ACCESS',


  // Administración_Clientes     
   '/administracion_clientes/regiones-comunas': 'ADMINISTRACION_CLIENTES_REGIONES_COMUNAS_ACCESS',

};

const AuthGuard = ({ children }) => {
  const { user, loading, hasPermission } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (loading || !user) return;

    const normalizedPathname = pathname.toLowerCase();
    const requiredPermissionCode = PATH_PERMISSIONS[normalizedPathname];

    if (requiredPermissionCode && !hasPermission(requiredPermissionCode)) {
      Swal.fire({
        icon: 'warning',
        title: 'Acceso Denegado',
        text: 'No tienes permiso para ver esta página.',
        timer: 2000,
        toast: true,
        position: 'top-end',
        showConfirmButton: false
      });
      
      // Evitar bucle de redirección: si no tiene permiso para dashboard, buscar una página alternativa
      if (normalizedPathname === '/dashboard') {
        // Buscar la primera página a la que tenga acceso
        const availablePage = Object.keys(PATH_PERMISSIONS).find(path => 
          path !== '/dashboard' && hasPermission(PATH_PERMISSIONS[path])
        );
        router.push(availablePage || '/login');
      } else {
        router.push('/dashboard'); 
      }
    }
  }, [loading, user, pathname, router, hasPermission]);

  if (loading || !user) {
    return <div className="flex items-center justify-center min-h-screen">Verificando...</div>;
  }
  
  const normalizedPathname = pathname.toLowerCase();
  const requiredPermissionCode = PATH_PERMISSIONS[normalizedPathname];
  if (requiredPermissionCode && !hasPermission(requiredPermissionCode)) {
    // Si es dashboard y no tiene permiso, mostrar mensaje diferente
    if (normalizedPathname === '/dashboard') {
      return <div className="flex items-center justify-center min-h-screen">Buscando página disponible...</div>;
    }
    return <div className="flex items-center justify-center min-h-screen">Redirigiendo...</div>;
  }

  return children;
};

export default AuthGuard;
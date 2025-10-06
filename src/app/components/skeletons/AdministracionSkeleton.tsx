// src/app/components/skeletons/AdministracionSkeleton.tsx

import React from 'react';
import AuthGuard from '../AuthGuard'; // Assuming AuthGuard is in this path

const AdministracionSkeleton = () => {
  return (
    <AuthGuard>
      <div className="flex-1 p-6 bg-gray-100 dark:bg-gray-200 min-h-screen">
        {/* Encabezado y barra de búsqueda/botón añadir */}
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100 animate-pulse bg-gray-300 dark:bg-gray-400 h-9 w-64 rounded"></h1>
          <div className="flex space-x-4">
            <div className="animate-pulse bg-gray-300 dark:bg-gray-400 h-10 w-64 rounded-md"></div>
            {/* Keeping original blue for button as it's a functional element, not a skeleton shade of gray */}
            <div className="animate-pulse bg-blue-600 h-10 w-48 rounded-md"></div>
          </div>
        </div>

        {/* Tabla de usuarios (esqueleto) */}
        {/* Se añade el estilo de altura para mantener el tamaño de la tabla */}
        <div 
          className="bg-white dark:bg-gray-300 p-6 rounded-lg shadow mb-6 overflow-y-auto" 
          style={{ height: 'calc(88vh - 10rem)' }}
        >
          <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-400">
            <thead>
              <tr>
                <th className="py-3 px-6 text-left text-xs font-medium text-gray-500 dark:text-gray-100 uppercase tracking-wider">
                  <div className="flex items-center space-x-2">
                    <div className="animate-pulse bg-gray-300 dark:bg-gray-400 h-4 w-24 rounded"></div>
                    <div className="animate-pulse bg-gray-300 dark:bg-gray-400 h-4 w-16 rounded"></div>
                  </div>
                </th>
                <th className="py-3 px-6 text-left text-xs font-medium text-gray-500 dark:text-gray-100 uppercase tracking-wider">
                  <div className="animate-pulse bg-gray-300 dark:bg-gray-400 h-4 w-20 rounded"></div>
                </th>
                <th className="py-3 px-6 text-left text-xs font-medium text-gray-500 dark:text-gray-100 uppercase tracking-wider">
                  <div className="animate-pulse bg-gray-300 dark:bg-gray-400 h-4 w-20 rounded"></div>
                </th>
                <th className="py-3 px-6 text-left text-xs font-medium text-gray-500 dark:text-gray-100 uppercase tracking-wider">
                  <div className="animate-pulse bg-gray-300 dark:bg-gray-400 h-4 w-20 rounded"></div>
                </th>
                <th className="py-3 px-6 text-left text-xs font-medium text-gray-500 dark:text-gray-100 uppercase tracking-wider">
                  <div className="animate-pulse bg-gray-300 dark:bg-gray-400 h-4 w-20 rounded"></div>
                </th>
                <th className="py-3 px-6 text-left text-xs font-medium text-gray-500 dark:text-gray-100 uppercase tracking-wider">
                  <div className="animate-pulse bg-gray-300 dark:bg-gray-400 h-4 w-20 rounded"></div>
                </th>
              </tr>
            </thead>
            <tbody className="bg-white dark:bg-gray-300 divide-y divide-gray-200 dark:divide-gray-400">
              {[...Array(5)].map((_, i) => ( // Muestra 5 filas de esqueleto
                <tr key={i}>
                  <td className="py-4 px-6 whitespace-nowrap">
                    <div className="animate-pulse bg-gray-200 dark:bg-gray-400 h-6 w-32 rounded"></div>
                  </td>
                  <td className="py-4 px-6 whitespace-nowrap">
                    <div className="animate-pulse bg-gray-200 dark:bg-gray-400 h-6 w-24 rounded"></div>
                  </td>
                  <td className="py-4 px-6 whitespace-nowrap">
                    <div className="animate-pulse bg-gray-200 dark:bg-gray-400 h-6 w-24 rounded"></div>
                  </td>
                  <td className="py-4 px-6 whitespace-nowrap">
                    <div className="animate-pulse bg-gray-200 dark:bg-gray-400 h-6 w-24 rounded"></div>
                  </td>
                  <td className="py-4 px-6 whitespace-nowrap">
                    <div className="animate-pulse bg-gray-200 dark:bg-gray-400 h-6 w-24 rounded"></div>
                  </td>
                  <td className="py-4 px-6 whitespace-nowrap flex space-x-2">
                    <div className="animate-pulse bg-gray-200 dark:bg-gray-400 h-8 w-8 rounded-full"></div>
                    <div className="animate-pulse bg-gray-200 dark:bg-gray-400 h-8 w-8 rounded-full"></div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {/* Mensaje de "No users found" (esqueleto) */}
          {/* <div className="mt-4 text-center text-gray-500 dark:text-gray-100 animate-pulse bg-gray-200 dark:bg-gray-400 h-6 w-48 mx-auto rounded"></div> */}
        </div>

        {/* Paginación (esqueleto) */}
        <div className="flex justify-between items-center bg-white dark:bg-gray-300 p-4 rounded-lg shadow">
          <div className="flex items-center space-x-2">
            <span className="text-gray-700 dark:text-gray-100 animate-pulse bg-gray-200 dark:bg-gray-400 h-5 w-32 rounded"></span>
            <div className="animate-pulse bg-gray-200 dark:bg-gray-400 h-9 w-24 rounded-md"></div>
          </div>
          <span className="text-gray-700 dark:text-gray-100 animate-pulse bg-gray-200 dark:bg-gray-400 h-5 w-48 rounded"></span>
          <div className="flex space-x-2">
            <div className="animate-pulse bg-gray-200 dark:bg-gray-400 h-9 w-9 rounded-md"></div>
            <div className="animate-pulse bg-gray-200 dark:bg-gray-400 h-9 w-9 rounded-md"></div>
            <span className="text-gray-700 dark:text-gray-100 animate-pulse bg-gray-200 dark:bg-gray-400 h-5 w-24 rounded self-center"></span>
            <div className="animate-pulse bg-gray-200 dark:bg-gray-400 h-9 w-9 rounded-md"></div>
            <div className="animate-pulse bg-gray-200 dark:bg-gray-400 h-9 w-9 rounded-md"></div>
          </div>
        </div>
      </div>
    </AuthGuard>
  );
};

export default AdministracionSkeleton;
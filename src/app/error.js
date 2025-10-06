// src/app/error.js
'use client'; // ¡Este archivo debe ser un Componente de Cliente!

import { useEffect } from 'react';

export default function Error({ error, reset }) {
  useEffect(() => {
    // Puedes usar esto para enviar el error a un servicio de monitoreo
    console.error(error);
  }, [error]);

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-gray-100 text-center px-4">
      <h2 className="text-3xl font-bold text-red-600">¡Ups! Algo salió mal</h2>
      <p className="text-gray-600 mt-2">
        Hemos encontrado un error inesperado. Por favor, intenta de nuevo.
      </p>
      <button
        onClick={
          // La función reset() intenta renderizar de nuevo la página
          () => reset()
        }
        className="mt-8 px-6 py-3 bg-red-600 text-white font-semibold rounded-md hover:bg-red-700 transition-colors"
      >
        Intentar de nuevo
      </button>
    </div>
  );
}
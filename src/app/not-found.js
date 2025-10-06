// src/app/not-found.js
import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-gray-100 text-center px-4">
      <h1 className="text-9xl font-extrabold text-indigo-600">404</h1>
      <h2 className="text-3xl font-bold text-gray-800 mt-4">Página No Encontrada</h2>
      <p className="text-gray-600 mt-2">
        Lo sentimos, la página que estás buscando no existe o fue movida.
      </p>
      <Link 
        href="/dashboard" 
        className="mt-8 px-6 py-3 bg-indigo-600 text-white font-semibold rounded-md hover:bg-indigo-700 transition-colors"
      >
        Volver al Dashboard
      </Link>
    </div>
  );
}
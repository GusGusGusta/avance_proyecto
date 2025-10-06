// src/app/layout.tsx

import './globals.css';
import React from 'react'; // Necesitas importar React para usar React.ReactNode

// Definimos la interfaz para las props de este componente
interface RootLayoutProps {
  children: React.ReactNode; // 'children' es de tipo React.ReactNode
}

export const metadata = {
  title: 'Intranet Digisales',
  description: 'Sistema de gestión interna de Digisales',
};

// Asignamos la interfaz a las props del componente
export default function RootLayout({ children }: RootLayoutProps) {
  return (
    <html lang="es">
      <body>
        {/* Aquí solo dejamos el 'children' para que el contenido de CADA RUTA se renderice aquí */}
        {children}
      </body>
    </html>
  );
}
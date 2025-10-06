// src/app/page.js o src/app/page.tsx

// Importa la función redirect de next/navigation (para el App Router)
import { redirect } from 'next/navigation';

export default function HomePage() {
  // Aquí puedes añadir lógica para verificar si el usuario está autenticado.
  // Por ahora, simplemente redirigimos siempre al login.
  
  redirect('/login'); // Esto redirigirá al navegador a /login

  // Este componente nunca se renderizará porque redirect detiene la ejecución
  // return (
  //   <div>
  //     <h1>Esta es la página de inicio original.</h1>
  //   </div>
  // );
}
// middleware.js
import { NextResponse } from 'next/server';
import { jwtVerify } from 'jose'; // Necesitarás instalar 'jose' si no lo tienes: npm install jose

// Define las rutas que NO requieren autenticación
const publicPaths = ['/login', '/api/auth/login', '/api/auth/register'];

export async function middleware(request) {
  const { pathname } = request.nextUrl;
  const authToken = request.cookies.get('authToken')?.value; // Obtener el token de la cookie

  // Si la ruta es pública, no hacemos nada (permitimos el acceso)
  if (publicPaths.includes(pathname) || pathname.startsWith('/_next') || pathname.startsWith('/favicon.ico')) {
    return NextResponse.next();
  }

  // Si no hay token, redirige al usuario al login
  if (!authToken) {
    return NextResponse.redirect(new URL('/login', request.url));
  }

  // Si hay un token, verifica que sea válido
  try {
    await jwtVerify(authToken, new TextEncoder().encode(process.env.JWT_SECRET));
    // Si el token es válido, permite el acceso a la ruta solicitada
    return NextResponse.next();
  } catch (error) {
    console.error('Token inválido o expirado:', error);
    // Si el token no es válido, redirige al usuario al login
    return NextResponse.redirect(new URL('/login', request.url));
  }
}

// Configuración para el middleware: especifica qué rutas debe aplicar el middleware
export const config = {
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico).*)'], // Aplica a todas las rutas excepto a API, estáticos y favicon
};
// src/app/context/AuthContext.js
'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import axios from 'axios'; // Importar axios
// import { jwtDecode } from 'jwt-decode'; // Todavía útil para decodificar el token si lo leemos de cookies para un fallback
import Cookies from 'js-cookie'; // Todavía útil para limpiar la cookie

// Crear el contexto de autenticación
const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null); // { userId, email, userName, userRole, permissions }
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchUser = async () => {
      try {
        // Llama a la API /api/auth/me para obtener los datos del usuario y sus permisos
        const response = await axios.get('/api/auth/me');
        //console.log("[AuthContext DEBUG] User data from /api/auth/me:", response.data); // DEBUG
        setUser(response.data); // Establece el usuario con los datos de la API
      } catch (error) {
        console.error('Error al obtener la sesión del usuario desde /api/auth/me:', error.response?.data?.message || error.message);
        // Si hay un error (ej. no autenticado, token inválido), limpiar la cookie y resetear el usuario
        Cookies.remove('authToken');
        setUser(null);
      } finally {
        setLoading(false); // Siempre establecer loading a false al finalizar
      }
    };

    fetchUser();
  }, []); // Se ejecuta una sola vez al montar el componente

  // Función para verificar si el usuario tiene un permiso específico
  const hasPermission = (permissionCode) => {
    if (!user || !user.permissions) {
      //console.log(`[AuthContext DEBUG] hasPermission('${permissionCode}'): User or permissions not available. Returning false.`); // DEBUG
      return false;
    }
    const has = user.permissions.includes(permissionCode);
    //console.log(`[AuthContext DEBUG] hasPermission('${permissionCode}'): User permissions: ${user.permissions}, Result: ${has}`); // DEBUG
    return has;
  };

  const value = {
    user,
    loading,
    hasPermission,
  };

  if (loading) {
    // Puedes mostrar un spinner o un estado de carga mientras se verifica la autenticación
    return <div className="flex items-center justify-center min-h-screen text-gray-700">Cargando autenticación...</div>;
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

// Hook personalizado para usar el contexto de autenticación
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

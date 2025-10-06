// src/app/components/Header.js
'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import axios from 'axios';
import { Canvas } from '@react-three/fiber';
import LanyardComponent from './Lanyard';
import Image from 'next/image';
import { Menu, Key, LogOut, X, UserCircle, Edit, ChevronDown } from 'lucide-react';
import { useRouter } from 'next/navigation';
import Swal from 'sweetalert2';
import * as THREE from 'three';

export default function Header({ onToggleSidebar, isSidebarOpen }) {
  const [userName, setUserName] = useState('Cargando...');
  const [userId, setUserId] = useState(null);
  const [imageUrl, setImageUrl] = useState(null);
  const [userRut, setUserRut] = useState(null);

  const [showProfileDropdown, setShowProfileDropdown] = useState(false);
  const [showPasswordFields, setShowPasswordFields] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const [profileData, setProfileData] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [imagePreview, setImagePreview] = useState(null);
  const [uploadedImageUrl, setUploadedImageUrl] = useState(null);

  const [activeProfileView, setActiveProfileView] = useState('lanyard');

  const router = useRouter();
  const dropdownRef = useRef(null);

  const [lanyardTop, setLanyardTop] = useState('0px');
  const [lanyardRight, setLanyardRight] = useState('0px');
  const [lanyardLeft, setLanyardLeft] = useState('0px');
  const [lanyardBottom, setLanyardBottom] = useState('0px');

  const fetchUser = useCallback(async () => {
    try {
      const response = await axios.get('/api/auth/me');
      setUserName(response.data.userName);
      setUserId(response.data.userId);
      setImageUrl(response.data.imageUrl || null);
      setUserRut(response.data.userRut || null);
    } catch (_error) {
      console.error('Error al obtener datos del usuario:', _error);
      router.push('/login');
    }
  }, [router]);

  useEffect(() => {
    fetchUser();
  }, [fetchUser]);

  useEffect(() => {
    const calculateLanyardPositionAndSize = () => {
      const headerHeight = 64;
      const margin = 20;

      setLanyardTop(`${headerHeight}px`);
      setLanyardRight(`${margin}px`);
      setLanyardBottom(`${margin}px`);

      // Changed: The left calculation for lanyard should reflect the sidebar's actual width
      const sidebarOpenWidth = 256; // w-64
      const sidebarClosedDesktopWidth = 80; // w-20
      
      let calculatedLeft;
      if (window.innerWidth >= 768) { // Assuming 'md' breakpoint is 768px
        calculatedLeft = isSidebarOpen ? `${sidebarOpenWidth + margin}px` : `${sidebarClosedDesktopWidth + margin}px`;
      } else {
        calculatedLeft = isSidebarOpen ? `${sidebarOpenWidth + margin}px` : `${margin}px`; // Sidebar hides on mobile when closed
      }
      setLanyardLeft(calculatedLeft);
    };

    calculateLanyardPositionAndSize();
    window.addEventListener('resize', calculateLanyardPositionAndSize);
    return () => window.removeEventListener('resize', calculateLanyardPositionAndSize);
  }, [isSidebarOpen]);

  const toggleProfileDropdown = () => {
    setShowProfileDropdown(!showProfileDropdown);
    if (!showProfileDropdown) {
      setActiveProfileView('lanyard');
    }
  };

  const handleProfileChange = (e) => {
    const { name, value } = e.target;
    setProfileData((prevData) => ({ ...prevData, [name]: value }));
  };

  const handleImageChange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setImagePreview(URL.createObjectURL(file));

    const formData = new FormData();
    formData.append('profileImage', file);

    try {
      const response = await axios.post('/api/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setUploadedImageUrl(response.data.filePath);
      Swal.fire('Éxito', 'Imagen subida. Haz clic en "Guardar Cambios" para confirmar.', 'success');
    } catch (error) {
      console.error('Error al subir la imagen:', error);
      Swal.fire('Error', 'No se pudo subir la imagen.', 'error');
      setImagePreview(null);
    }
  };

  const handleProfileUpdate = async (e) => {
    e.preventDefault();
    setIsSaving(true);

    let updateData = {
      context: 'self-service',
    };

    if (profileData.newPassword) {
      if (profileData.newPassword !== profileData.confirmPassword) {
        Swal.fire('Error', 'Las nuevas contraseñas no coinciden.', 'error');
        setIsSaving(false);
        return;
      }
      updateData.currentPassword = profileData.currentPassword;
      updateData.newPassword = profileData.newPassword;
    }

    if (uploadedImageUrl) {
      updateData.imagen_url = uploadedImageUrl;
    }

    try {
      const response = await axios.put(`/api/admin/users/${userId}`, updateData);

      if (response.status === 200) {
        Swal.fire('Éxito', 'Tu perfil ha sido actualizado.', 'success');
        fetchUser();
        
        setProfileData({ currentPassword: '', newPassword: '', confirmPassword: '' });
        setShowPasswordFields(false);
        setImagePreview(null);
        setUploadedImageUrl(null);
        setActiveProfileView('lanyard');
      }
    } catch (_error) {
      console.error('Error al actualizar perfil:', _error);
      Swal.fire('Error', _error.response?.data?.message || 'Error al actualizar perfil.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const hasChanges = profileData.newPassword || uploadedImageUrl;

  const handleLogout = async () => {
    try {
      await axios.post('/api/auth/logout');
      Swal.fire({position: "top-center",icon: "success",title: "Sesión Cerrada",showConfirmButton: false,timer: 1500
});
      router.push('/login');
    } catch (_error) {
      console.error('Error al cerrar sesión:', _error);
      Swal.fire('Error', 'No se pudo cerrar sesión. Intenta de nuevo.', 'error');
    }
  };

  const dropdownClasses = `z-30 overflow-hidden ${
    activeProfileView === 'lanyard'
      ? 'fixed bg-transparent'
      : 'absolute right-0 mt-2 w-80 bg-white border rounded-lg shadow-xl'
  }`;

  return (
    <header className={`fixed top-0 right-0 h-16 bg-gray-800 shadow-md z-20 flex items-center px-4 transition-all duration-0 ease-in-out ${isSidebarOpen ? 'left-64' : 'left-0 md:left-20'}`}>
      <div className="flex justify-between items-center w-full">
        {/* Removed md:hidden from the button so it's visible on desktop too */}
        <button onClick={onToggleSidebar} className="p-2 text-white"><Menu size={24} /></button>
        <h1 className="text-xl font-semibold text-white ml-4 md:ml-0">Intranet de Digisales</h1>
        <div className="flex items-center space-x-4">
          {/* Estos botones son ahora siempre visibles cuando el dropdown está abierto */}
          {showProfileDropdown && (
            <>
              <button
                type="button"
                onClick={() => setActiveProfileView('edit')}
                className="hidden sm:flex items-center space-x-2 p-2 rounded-md text-white hover:bg-gray-700 transition-colors"
              >
                <Edit size={20} className="text-white"/>
                <span className="font-semibold">Editar Perfil</span>
              </button>
              {/* RESTAURADO: Botón de Cerrar Sesión junto al avatar */}
              <button
                onClick={handleLogout}
                className="hidden sm:flex items-center space-x-2 text-white hover:bg-red-700 p-2 rounded-md transition-colors"
              >
                <LogOut size={20} className="text-white"/>
                <span className="font-semibold">Cerrar Sesión</span>
              </button>
            </>
          )}

          <div className="relative" ref={dropdownRef}>
            <button onClick={toggleProfileDropdown} className="flex items-center space-x-3 p-1 rounded-full hover:bg-gray-700 transition-colors">
              <div className="w-10 h-10 rounded-full overflow-hidden bg-gray-200 border-2 border-white shadow-sm">
                {imageUrl || imagePreview ? <Image
                  src={imagePreview || imageUrl}
                  alt="Perfil"
                  width={70}
                  height={70}
                  priority
                  className="w-full h-full object-cover"/> : <UserCircle size={40} className="text-white"/>}
              </div>
              <span className="hidden sm:block font-semibold text-white">{userName}</span>
              <ChevronDown size={16} className={`transition-transform text-white ${showProfileDropdown ? 'rotate-180' : 'rotate-0'}`} />
            </button>

            {showProfileDropdown && (
              <div
                className={`${dropdownClasses}`}
                style={activeProfileView === 'lanyard' ? {
                  top: lanyardTop,
                  right: lanyardRight,
                  left: lanyardLeft,
                  bottom: lanyardBottom,
                } : {}}
              >
                  <button onClick={toggleProfileDropdown} className="absolute top-2 right-2 text-gray-400 hover:text-gray-600 focus:outline-none z-40">
                      <X size={20} />
                  </button>

                  {activeProfileView === 'lanyard' ? (
                      <div style={{ width: '190%', height: '100%', padding: '0', margin: '0', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          <Canvas
                              camera={{ position: [0, 0, 4], fov: 75 }}
                              gl={{ alpha: true }}
                              onCreated={({ gl }) => gl.setClearColor(new THREE.Color(0x000000), 0)}
                          >
                              <LanyardComponent userRut={userRut} />
                          </Canvas>
                      </div>
                  ) : (
                      <form onSubmit={handleProfileUpdate} className="p-6 space-y-4 bg-white rounded-lg shadow-xl">
                          <h2 className="text-xl font-bold text-gray-800 mb-4 text-center">Editar Perfil</h2>

                          <div className="flex flex-col items-center mb-4">
                              <div className="w-24 h-24 rounded-full overflow-hidden bg-gray-200 border-2 border-white shadow-sm flex items-center justify-center cursor-pointer relative">
                                  {(imagePreview || imageUrl) ? <Image
                                      src={imagePreview || imageUrl}
                                      alt="Perfil"
                                      width={70}
                                      height={70}
                                      priority
                                      className="w-full h-full object-cover"/> : <UserCircle size={70} className="text-gray-400"/>}
                                  <label htmlFor="profile-image-upload" className="absolute inset-0 flex items-center justify-center bg-black bg-opacity-50 text-white opacity-0 hover:opacity-100 transition-opacity rounded-full cursor-pointer">
                                      <Edit size={24} />
                                  </label>
                                  <input
                                      id="profile-image-upload"
                                      type="file"
                                      accept="image/*"
                                      onChange={handleImageChange}
                                      className="hidden"
                                  />
                              </div>
                              <p className="text-xs text-gray-500 mt-2">Haz clic para cambiar la imagen</p>
                          </div>

                          <div className="mt-4">
                              <button
                                  type="button"
                                  onClick={() => setShowPasswordFields(!showPasswordFields)}
                                  className="w-full text-indigo-600 flex items-center justify-center hover:text-indigo-800 transition-colors duration-200 text-sm font-semibold"
                              >
                                  <Key size={16} className="mr-2" />
                                  {showPasswordFields ? 'Ocultar campos de contraseña' : 'Cambiar Contraseña'}
                              </button>

                              {showPasswordFields && (
                                  <div className="mt-4 space-y-2">
                                      <div>
                                          <label htmlFor="currentPassword" className="block text-sm font-medium text-gray-700">Contraseña Actual:</label>
                                          <input type="password" id="currentPassword" name="currentPassword" value={profileData.currentPassword} onChange={handleProfileChange} className="text-gray-900 mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500" />
                                      </div>
                                      <div>
                                          <label htmlFor="newPassword" className="block text-sm font-medium text-gray-700">Nueva Contraseña:</label>
                                          <input type="password" id="newPassword" name="newPassword" value={profileData.newPassword} onChange={handleProfileChange} className="text-gray-900 mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500" />
                                      </div>
                                      <div>
                                          <label htmlFor="confirmPassword" className="block text-sm font-medium text-gray-700">Confirmar Nueva Contraseña:</label>
                                          <input type="password" id="confirmPassword" name="confirmPassword" value={profileData.confirmPassword} onChange={handleProfileChange} className="text-gray-900 mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500" />
                                      </div>
                                  </div>
                              )}
                          </div>

                          {hasChanges && (
                              <div className="flex justify-end pt-2">
                                  <button
                                      type="submit"
                                      className="bg-indigo-600 text-white font-bold py-2 px-4 rounded-lg hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed"
                                      disabled={isSaving}
                                  >
                                      {isSaving ? 'Guardando...' : 'Guardar Cambios'}
                                  </button>
                              </div>
                          )}

                          <button
                              type="button"
                              onClick={() => setActiveProfileView('lanyard')}
                              className="w-full bg-gray-200 text-gray-800 font-bold py-2 px-4 rounded-lg hover:bg-gray-300 transition-colors duration-200 mt-4"
                          >
                              Ver Credencial 3D
                          </button>
                      </form>
                  )}
                  {/* Botón de Cerrar Sesión unificado: Siempre visible al final del contenido del dropdown */}
                  <button
                    onClick={handleLogout}
                    className="w-full text-left px-6 py-3 text-sm text-white hover:bg-red-700 flex items-center border-t border-gray-200 mt-2"
                    style={{ borderTopWidth: activeProfileView === 'lanyard' ? '0' : '1px' }} // Opcional: ajusta el borde para la vista lanyard si es necesario
                  >
                    <LogOut size={16} className="text-white"/>
                    Cerrar Sesión
                  </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
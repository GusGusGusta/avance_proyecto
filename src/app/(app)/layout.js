// src/app/(app)/layout.js

'use client';

import '../globals.css'; // This path assumes globals.css is in src/app/
import React, { useState } from 'react';
import Header from '../components/Header'; // Corrected path
import Sidebar from '../components/Sidebar'; // Corrected path
import { AuthProvider } from '../context/AuthContext'; // Adjust this path if needed for your AuthProvider location

export default function RootLayout({ children }) {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const toggleSidebar = () => {
    setIsSidebarOpen(!isSidebarOpen);
  };

  return (
    // ELIMINADAS las etiquetas <html> y <body> aquí
    <AuthProvider>
      <div className="flex min-h-screen bg-gray-100">
        {/* SIDEBAR COMPONENT */}
        <Sidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />

        {/* MAIN CONTENT WRAPPER: Adjusts margin-left based on sidebar state */}
        <div className={`flex-1 flex flex-col transition-all duration-300 ease-in-out ${isSidebarOpen ? 'ml-64' : 'ml-0 md:ml-18'}`}>
          {/* HEADER COMPONENT */}
          <Header onToggleSidebar={toggleSidebar} isSidebarOpen={isSidebarOpen} />

          {/* MAIN CONTENT AREA */}
          <main className={`flex-1 p-6 transition-all duration-300 ease-in-out pt-20 ${isSidebarOpen ? 'ml-0' : 'ml-0'}`}>
            {children}
          </main>
        </div>
      </div>
    </AuthProvider>
  );
}
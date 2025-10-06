// src/app/components/Sidebar.js
'use client'; 

import { useState, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '../context/AuthContext';
// ✅ Importamos todas las listas de permisos
import { 
    ADMIN_PERMISSIONS, 
    CLIENTES_PERMISSIONS, 
    EDIFICIOS_PERMISSIONS, 
    SERVICIOS_PERMISSIONS, 
    ECOMMERCE_PERMISSIONS,
    ADMIN_CLIENTES_PERMISSIONS 
} from './AuthGuard';

const Sidebar = ({ isOpen, onClose }) => {
    const pathname = usePathname();
    const [openSubmenus, setOpenSubmenus] = useState({});
    
    const { hasPermission, loading } = useAuth();
    
    // ✅ Lógica de visualización ESTANDARIZADA para todas las secciones
    const canViewAdminSection = ADMIN_PERMISSIONS.some(code => hasPermission(code));
    const canViewClientes = CLIENTES_PERMISSIONS.some(code => hasPermission(code));
    const canViewEdificios = EDIFICIOS_PERMISSIONS.some(code => hasPermission(code));
    const canViewServicios = SERVICIOS_PERMISSIONS.some(code => hasPermission(code));
    const canViewEcommerce = ECOMMERCE_PERMISSIONS.some(code => hasPermission(code));
    const canViewAdmin_clientes = ADMIN_CLIENTES_PERMISSIONS.some(code => hasPermission(code));


    const toggleSubmenu = (targetId) => {
        setOpenSubmenus(prevState => ({ ...prevState, [targetId]: !prevState[targetId] }));
    };

    useEffect(() => {
        const initialOpenState = {};
        const submenuToggles = document.querySelectorAll('.submenu-toggle');
        submenuToggles.forEach(toggle => {
            const targetId = toggle.dataset.target;
            const submenu = document.getElementById(targetId);
            if (submenu?.querySelector(`a[href="${pathname}"]`)) {
                initialOpenState[targetId] = true;
            }
        });
        setOpenSubmenus(initialOpenState);
    }, [pathname]);

    const isActiveLink = (href) => (pathname === href ? 'bg-gray-700' : '');

    if (loading) {
        return (
            <aside className="sidebar fixed top-0 left-0 h-full w-72 bg-gray-800 p-4 z-30"></aside>
        );
    }

    return (
        <>
            {isOpen && <div className="fixed inset-0 bg-black bg-opacity-50 z-20 md:hidden" onClick={onClose}></div>}
            <aside className={`sidebar fixed top-0 left-0 h-full ${isOpen ? 'w-64' : 'w-20'} bg-gray-800 text-white py-4 shadow-lg z-30 flex flex-col transform transition-transform duration-700 ease-in-out ${isOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}`}>
                 <div className="mb-6 text-center">
                    <Image
                        src={isOpen ? "/img/login/Digisales.png" : "/img/login/digi.png"}
                        alt="Logo"
                        width={isOpen ? 180 : 40}
                        height={isOpen ? 160 : 40}
                        priority
                        className="mx-auto"
                        />
                </div>
                <nav className="flex-1 space-y-1 overflow-y-auto">
                    <ul>
                        {hasPermission('DASHBOARD_DASHBOARD_ACCESS') && (
                            <li>
                                <Link href="/dashboard" className={`block py-2.5 ${isOpen ? 'px-4' : 'px-0 justify-center'} rounded-md hover:bg-gray-700 flex items-center ${isActiveLink('/dashboard')}`}>
                                    <svg className={`w-5 h-5 ${isOpen ? 'mr-3' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M2.25 12l8.954-8.955c.44-.439 1.152-.439 1.591 0L21.75 12M4.5 9.75v10.125c0 .621.504 1.125 1.125 1.125H9.75v-4.875c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21h4.125c.621 0 1.125-.504 1.125-1.125V9.75M8.25 21h7.5"></path></svg>
                                    {isOpen && 'Dashboard'}
                                </Link>
                            </li>
                        )}

                        {canViewClientes && (
                            <li>
                                <a href="#" onClick={() => toggleSubmenu('clientes-submenu')} className={`block w-full py-2.5 ${isOpen ? 'px-4 justify-between' : 'px-0 justify-center'} rounded-md hover:bg-gray-700 flex items-center submenu-toggle`} data-target="clientes-submenu">
                                    <span className="flex items-center">
                                        <svg className={`w-5 h-5 ${isOpen ? 'mr-3' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M18 18.72a9.094 9.094 0 003.741-.479 3 3 0 00-4.682-2.72m-7.5-2.962A3.375 3.375 0 0110.5 9.75m-5.354 5.354a3.375 3.375 0 015.354-5.354m-5.354 5.354l-2.146-2.147a3.375 3.375 0 015.354-5.354m-5.354 5.354a9.094 9.094 0 01-3.742-.479 3 3 0 014.682-2.72M10.5 17.25a3.375 3.375 0 01-3.375-3.375m3.375 3.375a3.375 3.375 0 013.375-3.375m-3.375 3.375a3.375 3.375 0 01-3.375 3.375m6.75-3.375a3.375 3.375 0 01-3.375 3.375m-3.375-3.375a3.375 3.375 0 013.375 3.375m-3.375-3.375L6.75 12.75" /></svg>
                                        {isOpen && 'Clientes'}
                                    </span>
                                    {isOpen && <svg className={`w-4 h-4 transform transition-transform ${openSubmenus['clientes-submenu'] ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"></path></svg>}
                                </a>
                                <ul id="clientes-submenu" className={`pl-6 mt-1 overflow-hidden transition-all duration-300 ${openSubmenus['clientes-submenu'] ? 'max-h-screen' : 'max-h-0'}`}>
                                    {hasPermission('CLIENTES_CLIENTES_ACCESS') && <li><Link href="/clientes/clientes" className={`block py-2 ${isOpen ? 'px-4 justify-end' : 'px-0 justify-center'} rounded-md hover:bg-gray-600 flex items-center ${isActiveLink('/clientes/clientes')}`}>
                                        {isOpen && <span className="mr-2">Ver Clientes</span>}
                                        <svg className={`w-4 h-4 ${isOpen ? '' : 'mx-auto'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-2.305c.393-.429.69-.945.832-1.497M15 19.128v-2.875M15 19.128l-2.685-2.685M6 12a9.022 9.022 0 0111.48-8.232c.553.16.994.595 1.258 1.129M6 12v7.5M6 12H2.25M15 19.128a9.337 9.337 0 01-4.121-2.305 9.337 9.337 0 01-2.305-4.121c-.16-.553-.595-.994-1.129-1.258M15 19.128L12.75 15m-4.5-4.5v2.875m0-2.875a3.375 3.375 0 013.375-3.375H12m-1.5 3.375L12 7.5m0 0l-2.25-2.25M12 7.5V5.25m0 0l-2.25 2.25m2.25-2.25L14.25 7.5"/></svg>
                                    </Link></li>}
                                    {hasPermission('CLIENTES_COMERCIOS_ACCESS') && <li><Link href="/clientes/comercios" className={`block py-2 ${isOpen ? 'px-4 justify-end' : 'px-0 justify-center'} rounded-md hover:bg-gray-600 flex items-center ${isActiveLink('/clientes/comercios')}`}>
                                        {isOpen && <span className="mr-2">Comercios</span>}
                                        <svg className={`w-4 h-4 ${isOpen ? '' : 'mx-auto'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M13.5 21v-7.5a.75.75 0 01.75-.75h3a.75.75 0 01.75.75V21m-4.5 0H2.36m16.28 0h-1.28m-14.28 0L2.36 18.26m16.28 0L19.64 18.26M12 21v-2.24m0 0a3.75 3.75 0 01-3.75-3.75v-2.5c0-2.071 1.679-3.75 3.75-3.75s3.75 1.679 3.75 3.75v2.5a3.75 3.75 0 01-3.75 3.75M12 21v-2.24m0 0l-2.36-2.36m2.36 2.36l2.36-2.36"/></svg>
                                    </Link></li>}
                                </ul>
                            </li>
                        )}

                        {canViewEdificios && (
                            <li>
                                <a href="#" onClick={() => toggleSubmenu('edificios-submenu')} className={`block w-full py-2.5 ${isOpen ? 'px-4 justify-between' : 'px-0 justify-center'} rounded-md hover:bg-gray-700 flex items-center submenu-toggle`} data-target="edificios-submenu">
                                    <span className="flex items-center">
                                        <svg className={`w-5 h-5 ${isOpen ? 'mr-3' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M2.25 21h19.5m-18-18v18m10.5-18v18m6-13.5V21M6.75 6.75h.75m-.75 3h.75m-.75 3h.75m3-6h.75m-.75 3h.75m-.75 3h.75M6.75 21v-3.375c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21M3 3h18M3 3v18"/></svg>
                                        {isOpen && 'Edificios'}
                                    </span>
                                    {isOpen && <svg className={`w-4 h-4 transform transition-transform ${openSubmenus['edificios-submenu'] ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M19 9l-7 7-7-7"></path></svg>}
                                </a>
                                <ul id="edificios-submenu" className={`pl-6 mt-1 overflow-hidden transition-all duration-300 ${openSubmenus['edificios-submenu'] ? 'max-h-screen' : 'max-h-0'}`}>
                                    {hasPermission('EDIFICIOS_EDIFICIOS_ACCESS') && <li><Link href="/edificios/edificios" className={`block py-2 ${isOpen ? 'px-4 justify-end' : 'px-0 justify-center'} rounded-md hover:bg-gray-600 flex items-center ${isActiveLink('/edificios/edificios')}`}>
                                        {isOpen && <span className="mr-2">Edificios</span>}
                                        <svg className={`w-4 h-4 ${isOpen ? '' : 'mx-auto'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M3.75 21h16.5M4.5 3h15M5.25 3v18m13.5-18v18M9 6.75h1.5m-1.5 3h1.5m-1.5 3h1.5m3-6h1.5m-1.5 3h1.5m-1.5 3h1.5M6.75 21v-3.375c0-.621.504-1.125 1.125-1.125h3.75c.621 0 1.125.504 1.125 1.125V21"/></svg>
                                    </Link></li>}
                                    {hasPermission('EDIFICIOS_TRABAJADORES_ACCESS') && <li><Link href="/edificios/trabajadores" className={`block py-2 ${isOpen ? 'px-4 justify-end' : 'px-0 justify-center'} rounded-md hover:bg-gray-600 flex items-center ${isActiveLink('/edificios/trabajadores')}`}>
                                        {isOpen && <span className="mr-2">Trabajadores</span>}
                                        <svg className={`w-4 h-4 ${isOpen ? '' : 'mx-auto'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751A11.959 11.959 0 0112 2.736z"/></svg>
                                    </Link></li>}
                                </ul>
                            </li>
                        )}

                        {canViewServicios && (
                             <li>
                                <a href="#" onClick={() => toggleSubmenu('servicios-planes-submenu')} className={`block w-full py-2.5 ${isOpen ? 'px-4 justify-between' : 'px-0 justify-center'} rounded-md hover:bg-gray-700 flex items-center submenu-toggle`} data-target="servicios-planes-submenu">
                                    <span className="flex items-center">
                                        <svg className={`w-5 h-5 ${isOpen ? 'mr-3' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M3.75 6A2.25 2.25 0 016 3.75h2.25A2.25 2.25 0 0110.5 6v2.25a2.25 2.25 0 01-2.25 2.25H6a2.25 2.25 0 01-2.25-2.25V6zM3.75 15.75A2.25 2.25 0 016 13.5h2.25a2.25 2.25 0 012.25 2.25V18a2.25 2.25 0 01-2.25 2.25H6a2.25 2.25 0 01-2.25-2.25v-2.25zM13.5 6a2.25 2.25 0 012.25-2.25H18A2.25 2.25 0 0120.25 6v2.25A2.25 2.25 0 0118 10.5h-2.25a2.25 2.25 0 01-2.25-2.25V6zM13.5 15.75a2.25 2.25 0 012.25-2.25H18a2.25 2.25 0 012.25 2.25V18A2.25 2.25 0 0118 20.25h-2.25A2.25 2.25 0 0113.5 18v-2.25z"/></svg>
                                        {isOpen && 'Servicios'}
                                    </span>
                                    {isOpen && <svg className={`w-4 h-4 transform transition-transform ${openSubmenus['servicios-planes-submenu'] ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M19 9l-7 7-7-7"></path></svg>}
                                </a>
                                <ul id="servicios-planes-submenu" className={`pl-6 mt-1 overflow-hidden transition-all duration-300 ${openSubmenus['servicios-planes-submenu'] ? 'max-h-screen' : 'max-h-0'}`}>
                                    {hasPermission('SERVICIOS_PAQUETES_ACCESS') && <li><Link href="/servicios-planes/paquetes" className={`block py-2 ${isOpen ? 'px-4 justify-end' : 'px-0 justify-center'} rounded-md hover:bg-gray-600 flex items-center ${isActiveLink('/servicios-planes/paquetes')}`}>
                                        {isOpen && <span className="mr-2">Paquetes</span>}
                                        <svg className={`w-4 h-4 ${isOpen ? '' : 'mx-auto'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M20.25 7.5l-.625 10.632a2.25 2.25 0 01-2.247 2.118H6.622a2.25 2.25 0 01-2.247-2.118L3.75 7.5M10 11.25h4M3.375 7.5h17.25c.621 0 1.125-.504 1.125-1.125v-1.5c0-.621-.504-1.125-1.125-1.125H3.375c-.621 0-1.125.504-1.125 1.125v1.5c0 .621.504 1.125 1.125 1.125z"/></svg>
                                    </Link></li>}
                                    {hasPermission('SERVICIOS_PLANES_ACCESS') && <li><Link href="/servicios-planes/planes" className={`block py-2 ${isOpen ? 'px-4 justify-end' : 'px-0 justify-center'} rounded-md hover:bg-gray-600 flex items-center ${isActiveLink('/servicios-planes/planes')}`}>
                                        {isOpen && <span className="mr-2">Planes</span>}
                                        <svg className={`w-4 h-4 ${isOpen ? '' : 'mx-auto'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M9 12h3.75M9 15h3.75M9 18h3.75m3 .75H18a2.25 2.25 0 002.25-2.25V6.108c0-1.135-.845-2.098-1.976-2.192a48.424 48.424 0 00-1.123-.08m-5.801 0c-.065.21-.1.433-.1.664 0 .414.336.75.75.75h4.5a.75.75 0 00.75-.75c0-.231-.035-.454-.1-.664M6.75 7.5H18a2.25 2.25 0 012.25 2.25v9a2.25 2.25 0 01-2.25 2.25H6.75A2.25 2.25 0 014.5 18.75v-9A2.25 2.25 0 016.75 7.5z"/></svg>
                                    </Link></li>}
                                    {hasPermission('SERVICIOS_ESCANER_CHIPS_ACCESS') && <li><Link href="/servicios-planes/scanner" className={`block py-2 ${isOpen ? 'px-4 justify-end' : 'px-0 justify-center'} rounded-md hover:bg-gray-600 flex items-center ${isActiveLink('/servicios-planes/escaner_chips')}`}>
                                        {isOpen && <span className="mr-2">Scanner</span>}
                                        <svg className={`w-4 h-4 ${isOpen ? '' : 'mx-auto'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M3.75 4.5v15a2.25 2.25 0 002.25 2.25h13.5a2.25 2.25 0 002.25-2.25v-15a2.25 2.25 0 00-2.25-2.25H6.25A2.25 2.25 0 003.75 4.5zM12 18.75h.008v.008H12v-.008zM12 9.75h.008v.008H12v-.008zM12 6.75h.008v.008H12v-.008zM9 9.75h.008v.008H9v-.008zM15 9.75h.008v.008H15v-.008zM9 12.75h.008v.008H9v-.008zM15 12.75h.008v.008H15v-.008zM9 15.75h.008v.008H9v-.008z"/></svg>
                                    </Link></li>}
                                    {hasPermission('SERVICIOS_CHIPS_ACCESS') && <li><Link href="/servicios-planes/chips" className={`block py-2 ${isOpen ? 'px-4 justify-end' : 'px-0 justify-center'} rounded-md hover:bg-gray-600 flex items-center ${isActiveLink('/servicios-planes/chips')}`}>
                                        {isOpen && <span className="mr-2">Chips</span>}
                                        <svg className={`w-4 h-4 ${isOpen ? '' : 'mx-auto'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M4.098 19.902a3.75 3.75 0 005.304 0l6.401-6.402a3.75 3.75 0 00-5.304-5.304L4.098 14.6zM19.902 4.098a3.75 3.75 0 00-5.304 0l-1.5 1.5a3.75 3.75 0 005.304 5.304l1.5-1.5a3.75 3.75 0 000-5.304zM14.602 4.098l5.304 5.304"/></svg>
                                    </Link></li>}
                                </ul>
                            </li>
                        )}

                        {canViewAdminSection && (
                            <li>
                                <a href="#" onClick={() => toggleSubmenu('admin-submenu')} className={`block w-full py-2.5 ${isOpen ? 'px-4 justify-between' : 'px-0 justify-center'} rounded-md hover:bg-gray-700 flex items-center submenu-toggle`} data-target="admin-submenu">
                                    <span className="flex items-center">
                                        <svg className={`w-5 h-5 ${isOpen ? 'mr-3' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10.343 3.94c.09-.542.56-1.025 1.11-1.226l.052-.022c.563-.24 1.259-.24 1.822 0l.052.022c.55.201 1.02.684 1.11 1.226l.044.269c.094.567.433 1.07.914 1.412l.206.15c.531.385 1.18.502 1.79.29l.254-.088c.61-.21.928-.21 1.538 0l.254.088c.61.21 1.259.097 1.79-.29l.206-.15c.481-.342.82-.845.914-1.412l.044-.269c.09-.542.56-1.025 1.11-1.226l.052-.022c.563-.24 1.259-.24 1.822 0l.052.022c.55.201 1.02.684 1.11 1.226l.044.269a1.875 1.875 0 01-2.305 2.148l-.206-.15c-.531-.385-1.18-.502-1.79-.29l-.254.088c-.61.21-.928.21-1.538 0l-.254.088c-.61-.212-1.259-.097-1.79.29l-.206.15a1.875 1.875 0 01-2.305-2.148l.044-.269zM12 15.75a3.75 3.75 0 100-7.5 3.75 3.75 0 000 7.5z" /></svg>
                                        {isOpen && 'Administración'}
                                    </span>
                                    {isOpen && <svg className={`w-4 h-4 transform transition-transform ${openSubmenus['admin-submenu'] ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M19 9l-7 7-7-7"></path></svg>}
                                </a>
                                <ul id="admin-submenu" className={`pl-6 mt-1 overflow-hidden transition-all duration-300 ${openSubmenus['admin-submenu'] ? 'max-h-screen' : 'max-h-0'}`}>
                                    {hasPermission('ADMINISTRACION_PERFILES_ACCESO_ACCESS') && <li><Link href="/administracion/perfiles-acceso" className={`block py-2 ${isOpen ? 'px-4 justify-end' : 'px-0 justify-center'} rounded-md hover:bg-gray-600 flex items-center ${isActiveLink('/administracion/perfiles-acceso')}`}>
                                        {isOpen && <span className="mr-2">Accesos</span>}
                                        <svg className={`w-4 h-4 ${isOpen ? '' : 'mx-auto'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M15 9h3.75M15 12h3.75M15 15h3.75M4.5 19.5h15a2.25 2.25 0 002.25-2.25V6.75A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25v10.5A2.25 2.25 0 004.5 19.5z"/></svg>
                                    </Link></li>}
                                    {hasPermission('ADMINISTRACION_PERMISOS_ACCESS') && <li><Link href="/administracion/permisos" className={`block py-2 ${isOpen ? 'px-4 justify-end' : 'px-0 justify-center'} rounded-md hover:bg-gray-600 flex items-center ${isActiveLink('/administracion/permisos')}`}>
                                        {isOpen && <span className="mr-2">Permisos</span>}
                                        <svg className={`w-4 h-4 ${isOpen ? '' : 'mx-auto'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M15.75 5.25a3 3 0 013 3m3 0a6 6 0 01-7.029 5.912c-.563-.097-1.159.026-1.563.43L10.5 17.25H8.25v2.25H6v2.25H2.25v-2.818c0-.597.237-1.17.659-1.591l6.499-6.499c.404-.404.527-1 .43-1.563A6 6 0 1121.75 8.25z"/></svg>
                                    </Link></li>}
                                    {hasPermission('ADMINISTRACION_USUARIOS_ACCESS') && <li><Link href="/administracion/usuarios" className={`block py-2 ${isOpen ? 'px-4 justify-end' : 'px-0 justify-center'} rounded-md hover:bg-gray-600 flex items-center ${isActiveLink('/administracion/usuarios')}`}>
                                        {isOpen && <span className="mr-2">Usuarios</span>}
                                        <svg className={`w-4 h-4 ${isOpen ? '' : 'mx-auto'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-2.305c.393-.429.69-.945.832-1.497M15 19.128v-2.875M15 19.128l-2.685-2.685M6 12a9.022 9.022 0 0111.48-8.232c.553.16.994.595 1.258 1.129M6 12v7.5M6 12H2.25"/></svg>
                                    </Link></li>}
                                    {hasPermission('ADMINISTRACION_CARGOS_ACCESS') && <li><Link href="/administracion/cargos" className={`block py-2 ${isOpen ? 'px-4 justify-end' : 'px-0 justify-center'} rounded-md hover:bg-gray-600 flex items-center ${isActiveLink('/administracion/cargos')}`}>
                                        {isOpen && <span className="mr-2">Cargos</span>}
                                        <svg className={`w-4 h-4 ${isOpen ? '' : 'mx-auto'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M20.25 14.15v4.07a2.25 2.25 0 01-2.25 2.25H5.97a2.25 2.25 0 01-2.17-2.09l-.24-5.495A2.25 2.25 0 015.74 6h12.52a2.25 2.25 0 012.24 2.09l-.24 5.495z"/><path d="M2.25 10.5a2.25 2.25 0 012.25-2.25h15a2.25 2.25 0 012.25 2.25v.75A2.25 2.25 0 0119.5 13.5h-15a2.25 2.25 0 01-2.25-2.25v-.75zM9 13.5v-3h6v3"/></svg>
                                    </Link></li>}
                                    {hasPermission('ADMINISTRACION_KAMS_ACCESS') && <li><Link href="/administracion/kams" className={`block py-2 ${isOpen ? 'px-4 justify-end' : 'px-0 justify-center'} rounded-md hover:bg-gray-600 flex items-center ${isActiveLink('/administracion/kams')}`}>
                                        {isOpen && <span className="mr-2">KAMs</span>}
                                        <svg className={`w-4 h-4 ${isOpen ? '' : 'mx-auto'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M17.982 18.725A7.488 7.488 0 0012 15.75a7.488 7.488 0 00-5.982 2.975m11.963 0a9 9 0 10-11.963 0m11.963 0A8.966 8.966 0 0112 21a8.966 8.966 0 01-5.982-2.275M15 9.75a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                                    </Link></li>}
                                    {hasPermission('ADMINISTRACION_EQUIPOS_CE_ACCESS') && <li><Link href="/administracion/equipos-ce" className={`block py-2 ${isOpen ? 'px-4 justify-end' : 'px-0 justify-center'} rounded-md hover:bg-gray-600 flex items-center ${isActiveLink('/administracion/equipos-ce')}`}>
                                        {isOpen && <span className="mr-2">Equipos-CE</span>}
                                        <svg className={`w-4 h-4 ${isOpen ? '' : 'mx-auto'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M17.982 18.725A7.488 7.488 0 0012 15.75a7.488 7.488 0 00-5.982 2.975m11.963 0a9 9 0 10-11.963 0m11.963 0A8.966 8.966 0 0112 21a8.966 8.966 0 01-5.982-2.275M15 9.75a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                                    </Link></li>}
                                    {hasPermission('ADMINISTRACION_COMUNAS_ACCESS') && <li><Link href="/administracion/comunas" className={`block py-2 ${isOpen ? 'px-4 justify-end' : 'px-0 justify-center'} rounded-md hover:bg-gray-600 flex items-center ${isActiveLink('/administracion/comunas')}`}>
                                        {isOpen && <span className="mr-2">Comunas</span>}
                                        <svg className={`w-4 h-4 ${isOpen ? '' : 'mx-auto'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M15 9h3.75M15 12h3.75M15 15h3.75M4.5 19.5h15a2.25 2.25 0 002.25-2.25V6.75A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25v10.5A2.25 2.25 0 004.5 19.5z"/></svg>
                                    </Link></li>}
                                    {hasPermission('ADMINISTRACION_GRUPO_DIGI_ACCESS') && <li><Link href="/administracion/grupo-digi" className={`block py-2 ${isOpen ? 'px-4 justify-end' : 'px-0 justify-center'} rounded-md hover:bg-gray-600 flex items-center ${isActiveLink('/administracion/grupo-digi')}`}>
                                        {isOpen && <span className="mr-2">Grupos-Digi</span>}
                                        <svg className={`w-4 h-4 ${isOpen ? '' : 'mx-auto'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M17.982 18.725A7.488 7.488 0 0012 15.75a7.488 7.488 0 00-5.982 2.975m11.963 0a9 9 0 10-11.963 0m11.963 0A8.966 8.966 0 0112 21a8.966 8.966 0 01-5.982-2.275M15 9.75a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                                    </Link></li>}
                                    {hasPermission('ADMINISTRACION_USER_ANDES_ACCESS') && <li><Link href="/administracion/user-andes" className={`block py-2 ${isOpen ? 'px-4 justify-end' : 'px-0 justify-center'} rounded-md hover:bg-gray-600 flex items-center ${isActiveLink('/administracion/user-andes')}`}>
                                        {isOpen && <span className="mr-2">User-Andes</span>}
                                        <svg className={`w-4 h-4 ${isOpen ? '' : 'mx-auto'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M17.982 18.725A7.488 7.488 0 0012 15.75a7.488 7.488 0 00-5.982 2.975m11.963 0a9 9 0 10-11.963 0m11.963 0A8.966 8.966 0 0112 21a8.966 8.966 0 01-5.982-2.275M15 9.75a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                                    </Link></li>}
                                    <li><Link href="/administracion/mapa-puntos-interes" className={`block py-2 ${isOpen ? 'px-4 justify-end' : 'px-0 justify-center'} rounded-md hover:bg-gray-600 flex items-center ${isActiveLink('/administracion/mapa-puntos-interes')}`}>
                                        {isOpen && <span className="mr-2">Puntos de Interés</span>}
                                        <svg className={`w-4 h-4 ${isOpen ? '' : 'mx-auto'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z" /><path d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z" /></svg>
                                    </Link></li>
                                    <li><Link href="/administracion/mapa-comunas-coordenadas" className={`block py-2 ${isOpen ? 'px-4 justify-end' : 'px-0 justify-center'} rounded-md hover:bg-gray-600 flex items-center ${isActiveLink('/administracion/mapa-comunas-coordenadas')}`}>
                                        {isOpen && <span className="mr-2">Zonas Mapa</span>}
                                        <svg className={`w-4 h-4 ${isOpen ? '' : 'mx-auto'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M9 6.75V15m6-6v8.25m.503 3.498l4.875-2.437c.381-.19.622-.58.622-1.006V4.82c0-.836-.88-1.38-1.628-1.006l-3.869 1.934c-.317.159-.69.159-1.006 0L9.503 3.252a1.125 1.125 0 00-1.006 0L3.622 5.689C3.24 5.88 3 6.27 3 6.695V19.18c0 .836.88 1.38 1.628 1.006l3.869-1.934c.317-.159.69-.159 1.006 0l4.994 2.497c.317.158.69.158 1.006 0z" /></svg>
                                    </Link></li>
                                    {hasPermission('ADMINISTRACION_CARGA_MASIVA_ACCESS') && <li><Link href="/administracion/carga-masiva" className={`block py-2 ${isOpen ? 'px-4 justify-end' : 'px-0 justify-center'} rounded-md hover:bg-gray-600 flex items-center ${isActiveLink('/administracion/carga-masiva')}`}>
                                        {isOpen && <span className="mr-2">Carga Masiva</span>}
                                        <svg className={`w-4 h-4 ${isOpen ? '' : 'mx-auto'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5" /></svg>
                                    </Link></li>}
                                </ul>
                            </li>
                        )}



                        {canViewAdmin_clientes && (
                            <li>
                                <a href="#" onClick={() => toggleSubmenu('admin_clientes-submenu')} className={`block w-full py-2.5 ${isOpen ? 'px-4 justify-between' : 'px-0 justify-center'} rounded-md hover:bg-gray-700 flex items-center submenu-toggle`} data-target="admin_clientes-submenu">
                                    <span className="flex items-center">
                                        <svg className={`w-5 h-5 ${isOpen ? 'mr-3' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10.343 3.94c.09-.542.56-1.025 1.11-1.226l.052-.022c.563-.24 1.259-.24 1.822 0l.052.022c.55.201 1.02.684 1.11 1.226l.044.269c.094.567.433 1.07.914 1.412l.206.15c.531.385 1.18.502 1.79.29l.254-.088c.61-.21.928-.21 1.538 0l.254.088c.61.21 1.259.097 1.79-.29l.206-.15c.481-.342.82-.845.914-1.412l.044-.269c.09-.542.56-1.025 1.11-1.226l.052-.022c.563-.24 1.259-.24 1.822 0l.052.022c.55.201 1.02.684 1.11 1.226l.044.269a1.875 1.875 0 01-2.305 2.148l-.206-.15c-.531-.385-1.18-.502-1.79-.29l-.254.088c-.61.21-.928.21-1.538 0l-.254.088c-.61-.212-1.259-.097-1.79.29l-.206.15a1.875 1.875 0 01-2.305-2.148l.044-.269zM12 15.75a3.75 3.75 0 100-7.5 3.75 3.75 0 000 7.5z" /></svg>
                                        {isOpen && 'Admin Extras'}
                                    </span>
                                    {isOpen && <svg className={`w-4 h-4 transform transition-transform ${openSubmenus['admin_clientes-submenu'] ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M19 9l-7 7-7-7"></path></svg>}
                                </a>
                                <ul id="admin_clientes-submenu" className={`pl-6 mt-1 overflow-hidden transition-all duration-300 ${openSubmenus['admin_clientes-submenu'] ? 'max-h-screen' : 'max-h-0'}`}>
                            </ul>
                            </li>
                        )}
                        
                        {canViewEcommerce && (
                            <li>
                                <a href="#" onClick={() => toggleSubmenu('ecommerce-submenu')} className={`block w-full py-2.5 ${isOpen ? 'px-4 justify-between' : 'px-0 justify-center'} rounded-md hover:bg-gray-700 flex items-center submenu-toggle`} data-target="ecommerce-submenu">
                                    <span className="flex items-center">
                                        <svg className={`w-5 h-5 ${isOpen ? 'mr-3' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M2.25 3h1.386c.51 0 .955.343 1.087.835l.383 1.437M7.5 14.25a3 3 0 00-3 3h15.75m-12.75-3h11.218c.51 0 .962-.343 1.087-.835l1.838-5.513a1.875 1.875 0 00-1.087-2.336H6.61a1.875 1.875 0 00-1.746 1.588L4.5 14.25M7.5 14.25L5.106 5.165A2.25 2.25 0 002.856 3H2.25m9.75 15.75a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m-3.75 0H7.5m9 0h3.375c.621 0 1.125-.504 1.125-1.125V15m-1.125 0L14.25 9h-3.375m-3.75 0L7.5 15m3-15V4.5"/></svg>
                                        {isOpen && 'E-commerce'}
                                    </span>
                                    {isOpen && <svg className={`w-4 h-4 transform transition-transform ${openSubmenus['ecommerce-submenu'] ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M19 9l-7 7-7-7"></path></svg>}
                                </a>
                                <ul id="ecommerce-submenu" className={`pl-6 mt-1 overflow-hidden transition-all duration-300 ${openSubmenus['ecommerce-submenu'] ? 'max-h-screen' : 'max-h-0'}`}>
                                    {hasPermission('ECOMMERCE_CONTRATOS_ACCESS') && <li><Link href="/e-commerce/info_contratos" className={`block py-2 ${isOpen ? 'px-4 justify-end' : 'px-0 justify-center'} rounded-md hover:bg-gray-600 flex items-center ${isActiveLink('/e-commerce/info_contratos')}`}>
                                        {isOpen && <span className="mr-2">Info Contratos</span>}
                                        <svg className={`w-4 h-4 ${isOpen ? '' : 'mx-auto'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m2.25 0H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z"/></svg>
                                    </Link></li>}
                                    {hasPermission('ECOMMERCE_CONSULTAS_ACCESS') && <li><Link href="/e-commerce/consultas" className={`block py-2 ${isOpen ? 'px-4 justify-end' : 'px-0 justify-center'} rounded-md hover:bg-gray-600 flex items-center ${isActiveLink('/e-commerce/consultas')}`}>
                                        {isOpen && <span className="mr-2">Consultas</span>}
                                        <svg className={`w-4 h-4 ${isOpen ? '' : 'mx-auto'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M21.75 6.75v10.5a2.25 2.25 0 01-2.25 2.25h-15a2.25 2.25 0 01-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25m19.5 0v.243a2.25 2.25 0 01-1.07 1.916l-7.5 4.615a2.25 2.25 0 01-2.36 0L3.32 8.91a2.25 2.25 0 01-1.07-1.916V6.75"/></svg>
                                    </Link></li>} 
                                    {hasPermission('ECOMMERCE_MOVIL_ACCESS') && <li><Link href="/e-commerce/movil" className={`block py-2 ${isOpen ? 'px-4 justify-end' : 'px-0 justify-center'} rounded-md hover:bg-gray-600 flex items-center ${isActiveLink('/e-commerce/movil')}`}>
                                        {isOpen && <span className="mr-2">Móviles</span>}
                                        <svg className={`w-4 h-4 ${isOpen ? '' : 'mx-auto'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M10.5 1.5H8.25A2.25 2.25 0 006 3.75v16.5a2.25 2.25 0 002.25 2.25h7.5A2.25 2.25 0 0018 20.25V3.75a2.25 2.25 0 00-2.25-2.25H13.5m-3 0V3h3V1.5m-3 0h3m-3 18.75h3"/></svg>
                                    </Link></li>}
                                    {hasPermission('ECOMMERCE_HOGAR_ACCESS') && <li><Link href="/e-commerce/solicitud" className={`block py-2 ${isOpen ? 'px-4 justify-end' : 'px-0 justify-center'} rounded-md hover:bg-gray-600 flex items-center ${isActiveLink('/e-commerce/solicitud')}`}>
                                        {isOpen && <span className="mr-2">Hogar</span>}
                                        <svg className={`w-4 h-4 ${isOpen ? '' : 'mx-auto'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M8.25 21v-4.875c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21m0 0h4.5V3.545M12.75 21H3.75M21 21v-4.07a2.25 2.25 0 00-2.25-2.25h-5.25a2.25 2.25 0 00-2.25 2.25v4.07M4.125 4.5h5.625M4.125 4.5L2.25 6.375M4.125 4.5l1.875 1.875m0 0L8.25 8.25m0 0l2.25-2.25m-2.25 2.25l-1.875-1.875m3.75 7.5l-1.5-1.5m1.5 1.5l1.5-1.5"/></svg>
                                    </Link></li>}
                                    {hasPermission('ECOMMERCE_CHIP_ACCESS') && <li><Link href="/e-commerce/chip" className={`block py-2 ${isOpen ? 'px-4 justify-end' : 'px-0 justify-center'} rounded-md hover:bg-gray-600 flex items-center ${isActiveLink('/e-commerce/chip')}`}>
                                        {isOpen && <span className="mr-2">Chip</span>}
                                        <svg className={`w-4 h-4 ${isOpen ? '' : 'mx-auto'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M4.098 19.902a3.75 3.75 0 005.304 0l6.401-6.402a3.75 3.75 0 00-5.304-5.304L4.098 14.6zM19.902 4.098a3.75 3.75 0 00-5.304 0l-1.5 1.5a3.75 3.75 0 005.304 5.304l1.5-1.5a3.75 3.75 0 000-5.304zM14.602 4.098l5.304 5.304"/></svg>
                                    </Link></li>}
                                    {hasPermission('ECOMMERCE_FREEL_ACCESS') && <li><Link href="/e-commerce/freel" className={`block py-2 ${isOpen ? 'px-4 justify-end' : 'px-0 justify-center'} rounded-md hover:bg-gray-600 flex items-center ${isActiveLink('/e-commerce/freel')}`}>
                                        {isOpen && <span className="mr-2">FreeL</span>}
                                        <svg className={`w-4 h-4 ${isOpen ? '' : 'mx-auto'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M12 7.5h1.5m-1.5 3h1.5m-7.5 3h7.5m-7.5 3h7.5m3-9h3.375c.621 0 1.125-.504 1.125-1.125V10.5a1.125 1.125 0 00-1.125-1.125H18.375m-7.5 9.75h.008v.008H10.875v-.008zM10.875 15h.008v.008H10.875v-.008zM10.875 12h.008v.008H10.875v-.008z"/></svg>
                                    </Link></li>}
                                </ul>
                            </li>
                        )}
                    </ul>
                </nav>
            </aside>
        </>
    );
};

export default Sidebar;
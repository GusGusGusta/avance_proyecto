// src/app/login/page.js

'use client';

import { useState, useEffect } from 'react';
import axios from 'axios';
import Image from 'next/image'; 
import { useRouter } from 'next/navigation';
import Ballpit from '../components/Ballpit'; // ¡Importante: asegúrate de que este path sea correcto y que Ballpit.js exista!
import digisalesLogo from '../../../public/img/login/Digisales.png';

export default function LoginPage() {
    const [correo, setCorreo] = useState('');
    const [pass, setPass] = useState('');
    const [statusMessage, setStatusMessage] = useState({ type: '', text: '' });
    const router = useRouter();
    const [isMounted, setIsMounted] = useState(false);

    useEffect(() => {
        setIsMounted(true);
    }, []);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setStatusMessage({ type: '', text: '' });

        try {
            const response = await axios.post('/api/auth/login', { correo, pass });

            if (response.status === 200) {
                setStatusMessage({ type: 'success', text: response.data.message });
                router.push(response.data.redirectUrl || '/dashboard');
            }
        } catch (error) {
            console.error('Error en el login:', error.response ? error.response.data : error.message);
            setStatusMessage({
                type: 'error',
                text: error.response?.data?.message || 'Error al iniciar sesión. Intenta de nuevo.'
            });
        }
    };

    const containerClasses = isMounted ? 'animate-fade-in' : 'opacity-0';
    const imagePanelClasses = isMounted ? 'animate-slide-in-left' : '-translate-x-full opacity-0';
    const formPanelClasses = isMounted ? 'animate-slide-in-right' : 'translate-x-full opacity-0';
    const buttonClasses = 'w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-2 px-4 rounded focus:outline-none focus:shadow-outline transition duration-300 transform hover:scale-105';
    // Mantiene un fondo semi-transparente para los inputs, y asegura color de texto para legibilidad
    const inputClasses = 'shadow appearance-none border rounded w-full py-2 px-3 leading-tight focus:outline-none focus:shadow-outline focus:border-indigo-500 bg-white/80 text-gray-800';
    const messageClasses = (type) => `w-full p-3 text-center rounded-md mb-4 ${type === 'error' ? 'bg-red-100 text-red-700 animate-shake' : 'bg-green-100 text-green-700 animate-pulse'}`;

    return (
        // Contenedor principal: sin color de fondo aquí para que Ballpit lo cubra todo
        <div className="relative flex items-center justify-center min-h-screen w-screen text-gray-800 p-6 overflow-hidden">
            {/* Componente Ballpit como fondo */}
            <div className="absolute inset-0 z-0 w-full h-full">
                <Ballpit
                    count={100} // Configuración solicitada
                    gravity={0} // Configuración solicitada (gravedad cero para que floten)
                    friction={0.978} // Configuración solicitada
                    wallBounce={0.95} // Configuración solicitada
                    followCursor={true} // Configuración solicitada
                    //colors={[197, 197, 197]} // ¡Aquí se pasa el color verde [80, 240, 93] en hexadecimal!
                    // colors: [0, 197, 0]
                     colors= {[0x00C500]}
                />
            </div>

            {/* Contenido del Login Panel, con transparencia total y sin recuadro de fondo */}
            {/* Se quitó 'bg-white' y 'shadow-2xl' de este div */}
            <div className={`relative flex flex-col md:flex-row w-full max-w-4xl rounded-xl overflow-hidden z-10 ${containerClasses}`}>

                {/* Panel Izquierdo con imagen - SIN FONDO NI SOMBRA (se quitó el gradiente) */}
                <div className={`w-full md:w-1/2 flex items-center justify-center p-8 ${imagePanelClasses}`}>
                   <Image
                        src={digisalesLogo} // 
                        alt="Digisales Logo"
                        width={500} // Asigna un ancho razonable
                        height={150} // y un alto para la imagen
                        priority // Ayuda a que la imagen principal cargue más rápido
                        className="max-w-[80%] h-auto opacity-90 animate-pulse"
                    />
                </div>

                {/* Panel Derecho con formulario - COMPLETAMENTE TRANSPARENTE (solo texto e inputs visibles) */}
               <div className={`w-full md:w-1/2 p-8 flex flex-col items-center justify-center text-center bg-transparent ${formPanelClasses}`}>
                    <h2 className="text-4xl font-bold mb-4 text-indigo-400 animate-bounce">Digisales</h2>
                    <h3 className="text-2xl font-semibold mb-3 text-white">¡Acceso Exclusivo!</h3>
                    <p className="text-gray-300 mb-6">
                        Introduce tus credenciales y sumérgete en la experiencia Digisales.
                    </p>

                    {/* Mensaje de estado con animación */}
                    {statusMessage.text && (
                        <div className={messageClasses(statusMessage.type)}>
                            {statusMessage.text}
                        </div>
                    )}

                    {/* Formulario de Login */}
                    <form onSubmit={handleSubmit} className="w-full max-w-sm">
                        <div className="mb-4 text-left">
                            <label htmlFor="login-correo" className="block text-white text-sm font-bold mb-2">
                                Correo Electrónico:
                            </label>
                            <input
                                type="email"
                                id="login-correo"
                                name="correo"
                                placeholder="tu.correo@digisales.cl"
                                className={`${inputClasses}`}
                                value={correo}
                                onChange={(e) => setCorreo(e.target.value)}
                                required
                            />
                        </div>
                        <div className="mb-6 text-left">
                            <label htmlFor="login-pass" className="block text-white text-sm font-bold mb-2">
                                Contraseña:
                            </label>
                            <input
                                type="password"
                                id="login-pass"
                                name="pass"
                                placeholder="Tu contraseña"
                                className={`${inputClasses}`}
                                value={pass}
                                onChange={(e) => setPass(e.target.value)}
                                required
                            />
                        </div>

                        <button
                            type="submit"
                            className={`${buttonClasses}`}
                        >
                            Iniciar Sesión con Energía
                        </button>

                        <a href="#" className="inline-block align-baseline font-bold text-sm text-indigo-300 hover:text-indigo-400 mt-4 transition duration-200">
                            ¿Olvidaste tu clave? ¡Recupérala ahora!
                        </a>
                    </form>
                </div>
            </div>
        </div>
    );
}
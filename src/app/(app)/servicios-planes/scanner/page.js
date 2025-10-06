'use client';

import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import Swal from 'sweetalert2';
import { Camera, RefreshCw, Plus, X } from 'lucide-react';
import AuthGuard from '../../../components/AuthGuard';
import QRCode from 'qrcode'; // Se mantiene esta importación.

// Componente QR Code Generator
function QRCodeGenerator({ text, size = 128 }) {
    const [qrDataURL, setQrDataURL] = useState('');

    useEffect(() => {
        if (text) {
            const qrOptions = {
                width: size,
                margin: 2,
                color: {
                    dark: '#000000',
                    light: '#FFFFFF'
                },
                errorCorrectionLevel: 'H'
            };
            // Usa la librería 'qrcode' para generar la URL del QR
            QRCode.toDataURL(text, qrOptions)
                .then(url => {
                    setQrDataURL(url);
                })
                .catch(err => {
                    console.error('Error generating QR code:', err);
                    setQrDataURL(''); // Limpiar en caso de error
                });
        }
    }, [text, size]);

    // Renderiza el QR como una imagen utilizando la URL generada
    return qrDataURL ? (
        <img src={qrDataURL} alt={`QR Code for ${text}`} width={size} height={size} className="border" />
    ) : (
        <div className="w-full h-full flex items-center justify-center bg-gray-100 text-black">Cargando QR...</div>
    );
}

// Componente Scanner de Cámara (kept as is, no changes requested)
function CameraScanner({ onScan, isActive }) {
    const videoRef = useRef(null);
    const canvasRef = useRef(null);
    const streamRef = useRef(null);
    
    useEffect(() => {
        if (isActive) {
            startCamera();
        } else {
            stopCamera();
        }
        
        return () => stopCamera();
    }, [isActive]);
    
    const startCamera = async () => {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({
                video: { facingMode: 'environment' }
            });
            
            if (videoRef.current) {
                videoRef.current.srcObject = stream;
                streamRef.current = stream;
            }
        } catch (error) {
            console.error('Error al acceder a la cámara:', error);
            Swal.fire('Error', 'No se pudo acceder a la cámara. Asegúrate de dar permisos.', 'error');
        }
    };
    
    const stopCamera = () => {
        if (streamRef.current) {
            streamRef.current.getTracks().forEach(track => track.stop());
            streamRef.current = null;
        }
    };
    
    // Simulación de escaneo (en una implementación real usarías una librería de QR)
    const simulateScan = () => {
        const mockCode = `CHIP_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
        onScan(mockCode);
    };
    
    return (
        <div className="relative">
            <video
                ref={videoRef}
                autoPlay
                playsInline
                className="w-full h-48 object-cover border-2 border-dashed border-gray-300 rounded"
            />
            <canvas ref={canvasRef} className="hidden" />
            {isActive && (
                <div className="absolute inset-0 flex items-center justify-center">
                    <div className="w-32 h-20 border-2 border-blue-500 rounded opacity-50"></div>
                </div>
            )}
            {/* Botón temporal para simular escaneo */}
            <button
                onClick={simulateScan}
                className="absolute bottom-2 right-2 bg-blue-500 text-white p-2 rounded-full hover:bg-blue-600 transition-colors"
                title="Simular escaneo (desarrollo)"
            >
                <Camera size={16} />
            </button>
        </div>
    );
}

export default function ScanerPage() {
    const [scannedCodes, setScannedCodes] = useState([]);
    const [packageCounter, setPackageCounter] = useState(1);
    const [manualInput, setManualInput] = useState('');
    const [isScanning, setIsScanning] = useState(true);
    const [currentPackageName, setCurrentPackageName] = useState('');
    const [showQR, setShowQR] = useState(false);
    const [loading, setLoading] = useState(true);
    
    const CODES_PER_PACKAGE = 10;
    const QR_PREFIX = 'digisales_pkg_';
    
    useEffect(() => {
        initialize();
    }, []);
    
    useEffect(() => {
        updatePackageInfo();
    }, [packageCounter]);
    
    const initialize = async () => {
        try {
            setLoading(true);
            const response = await axios.get('/api/servicios/chips/scanner');
            if (response.data.success) {
                setPackageCounter(response.data.nextPackageNumber);
            } else {
                throw new Error(response.data.message);
            }
        } catch (error) {
            console.error('Error al inicializar:', error);
            Swal.fire('Error', 'Error al inicializar el escáner', 'error');
            setPackageCounter(1); // Fallback
        } finally {
            setLoading(false);
        }
    };
    
    const updatePackageInfo = () => {
        setCurrentPackageName(`${QR_PREFIX}${packageCounter}`);
    };
    
    const addCode = async (code) => {
        // Validar si el código ya fue escaneado en este paquete
        if (scannedCodes.includes(code)) {
            Swal.fire('Advertencia', `El chip ${code} ya ha sido escaneado en este paquete.`, 'warning');
            return;
        }
        
        // Validar si el paquete está completo
        if (scannedCodes.length >= CODES_PER_PACKAGE) {
            Swal.fire('Advertencia', `El paquete ya tiene ${CODES_PER_PACKAGE} chips. Procesa el paquete actual.`, 'warning');
            return;
        }
        
        // Verificar si el chip ya existe en la base de datos
        try {
            const response = await axios.get(`/api/servicios/chips/check-duplicate?serie=${encodeURIComponent(code)}`);
            if (response.data.exists) {
                const packageInfo = response.data.packageName ? ` en el paquete "${response.data.packageName}"` : '';
                Swal.fire({
                    icon: 'warning',
                    title: 'Chip Duplicado',
                    text: `El chip ${code} ya está registrado${packageInfo}.`,
                    confirmButtonText: 'Entendido'
                });
                return;
            }
        } catch (error) {
            console.error('Error al verificar chip duplicado:', error);
            // Continuar con el proceso si hay error en la verificación
        }
        
        // Agregar código
        setScannedCodes(prev => [...prev, code]);
        
        // Feedback visual y sonoro
        showScanFeedback();
        
        // Si el paquete está completo, procesarlo
        if (scannedCodes.length + 1 === CODES_PER_PACKAGE) {
            setIsScanning(false);
            setTimeout(() => {
                processPackage([...scannedCodes, code]);
            }, 500);
        }
    };
    
    const showScanFeedback = () => {
        // Crear elemento de feedback visual
        const feedback = document.createElement('div');
        feedback.className = 'fixed inset-0 bg-green-500 bg-opacity-20 pointer-events-none z-50';
        feedback.style.animation = 'fadeOut 0.5s forwards';
        document.body.appendChild(feedback);
        
        setTimeout(() => {
            if (feedback.parentNode) {
                feedback.parentNode.removeChild(feedback);
            }
        }, 500);
        
        // Intentar reproducir sonido (opcional)
        try {
            const audio = new Audio('data:audio/wav;base64,UklGRnoGAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQoGAACBhYqFbF1fdJivrJBhNjVgodDbq2EcBj+a2/LDciUFLIHO8tiJNwgZaLvt559NEAxQp+PwtmMcBjiR1/LMeSwFJHfH8N2QQAoUXrTp66hVFApGn+DyvmwhBSuBzvLZiTYIG2m98OScTgwOUarm7blmGgU7k9n1unEiBC13yO/eizEIHWq+8+OWT');
            audio.play().catch(() => {});
        } catch {
            // Silenciar errores de audio
        }
    };
    
    const processPackage = async (codes) => {
        try {
            const packageName = currentPackageName;
            
            const response = await axios.post('/api/servicios/chips/scanner', {
                action: 'createPackage',
                package: {
                    packageName,
                    chips: codes
                }
            });
            
            if (response.data.success) {
                Swal.fire('Éxito', `Paquete ${packageName} guardado exitosamente.`, 'success');
                setShowQR(true);
                
                // Descargar QR después de un momento
                setTimeout(() => {
                    downloadQR(packageName);
                }, 1000);
                
            } else {
                throw new Error(response.data.message);
            }
        } catch (error) {
            console.error('Error al procesar paquete:', error);
            Swal.fire('Error', `Error al guardar el paquete: ${error.response?.data?.message || error.message}`, 'error');
            setIsScanning(true); // Reactivar escáner en caso de error
        }
    };
    
    const downloadQR = async (packageName) => {
        try {
            const qrData = packageName; // Assuming packageName is the actual data for the QR code
            const qrDataURL = await QRCode.toDataURL(qrData, {
                width: 512, // Increased size for better quality download
                margin: 2,
                color: {
                    dark: '#000000',
                    light: '#FFFFFF'
                },
                errorCorrectionLevel: 'H'
            });

            const link = document.createElement('a');
            link.href = qrDataURL;
            link.download = `${packageName}.png`; // Consistent with original download name
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);

            Swal.fire({
                icon: 'success',
                title: 'QR Descargado',
                text: `El código QR del paquete ${packageName} se ha descargado exitosamente.`,
                timer: 2000,
                showConfirmButton: false
            });
        } catch (error) {
            console.error('Error al descargar QR:', error);
            Swal.fire({
                icon: 'error',
                title: 'Error',
                text: 'No se pudo descargar el código QR. Inténtalo de nuevo.',
            });
        }
    };
    
    const resetForNextPackage = async () => {
        try {
            // Consultar el último número de paquete desde la base de datos
            const response = await axios.get('/api/servicios/chips/scanner');
            const nextPackageNumber = response.data.nextPackageNumber;
            
            setScannedCodes([]);
            setShowQR(false);
            setPackageCounter(nextPackageNumber);
            setIsScanning(true);
        } catch (error) {
            console.error('Error al obtener el siguiente número de paquete:', error);
            // Fallback: incrementar el contador local
            setPackageCounter(prev => prev + 1);
            setScannedCodes([]);
            setShowQR(false);
            setIsScanning(true);
        }
    };
    
    const handleManualInput = () => {
        const code = manualInput.trim();
        if (code) {
            addCode(code);
            setManualInput('');
        }
    };
    
    const removeCode = (index) => {
        setScannedCodes(prev => prev.filter((_, i) => i !== index));
        if (!isScanning && scannedCodes.length <= CODES_PER_PACKAGE) {
            setIsScanning(true);
        }
    };
    
    const handleRefresh = () => {
        window.location.reload();
    };
    
    if (loading) {
        return (
            <AuthGuard requiredPermissions={['servicios']}>
                <div className="p-6 flex items-center justify-center min-h-screen">
                    <div className="text-center">
                        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
                        <p className="text-black">Inicializando escáner...</p>
                    </div>
                </div>
            </AuthGuard>
        );
    }
    
    return (
        <AuthGuard requiredPermissions={['servicios']}>
            <div className="p-6">
                <div className="mb-6">
                    <div className="flex justify-between items-center mb-4">
                        <div>
                            <h1 className="text-3xl font-bold text-black mb-2">Escáner de Chips</h1>
                            <p className="text-black">Escanea códigos de chips para crear paquetes</p>
                        </div>
                        <button
                            onClick={handleRefresh}
                            className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 transition-colors"
                        >
                            <RefreshCw size={20} />
                            Reiniciar Escáner
                        </button>
                    </div>
                </div>
                
                <div className="bg-white rounded-lg shadow-md p-6 mb-6">
                    <h2 className="text-xl font-semibold text-black mb-4">Escanear Nuevo Paquete de Chips</h2>
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {/* Panel de entrada de códigos */}
                        <div className="bg-gray-50 rounded-lg p-4">
                            <h3 className="text-lg font-medium text-black mb-4">Entrada de Códigos</h3>
                            <p className="text-black mb-4">Apunte la cámara a un código de chip o use la entrada manual.</p>
                            
                            {/* Scanner de cámara */}
                            <div className="mb-4">
                                <CameraScanner onScan={addCode} isActive={isScanning} />
                            </div>
                            
                            {/* Entrada manual */}
                            <div className="flex gap-2">
                                <input
                                    type="text"
                                    value={manualInput}
                                    onChange={(e) => setManualInput(e.target.value)}
                                    onKeyPress={(e) => e.key === 'Enter' && handleManualInput()}
                                    placeholder="Ingresa código manual..."
                                    className="flex-1 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500"
                                    disabled={!isScanning}
                                />
                                <button
                                    onClick={handleManualInput}
                                    disabled={!isScanning || !manualInput.trim()}
                                    className="bg-gray-600 hover:bg-gray-700 text-white px-4 py-2 rounded-md flex items-center gap-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    <Plus size={16} />
                                    Ingresar
                                </button>
                            </div>
                        </div>
                        
                        {/* Panel de chips escaneados */}
                        <div className="bg-gray-50 rounded-lg p-4">
                            <h3 className="text-lg font-medium text-black mb-4">
                                Chips ({scannedCodes.length}/{CODES_PER_PACKAGE})
                            </h3>
                            
                            {/* Lista de códigos escaneados */}
                            <div className="max-h-64 overflow-y-auto mb-4">
                                {scannedCodes.length === 0 ? (
                                    <p className="text-black text-center py-4">No hay chips escaneados</p>
                                ) : (
                                    <ul className="space-y-2">
                                        {scannedCodes.map((code, index) => (
                                            <li key={index} className="flex justify-between items-center bg-white p-2 rounded border">
                                                <span className="text-sm font-mono">{code}</span>
                                                <button
                                                    onClick={() => removeCode(index)}
                                                    className="text-red-600 hover:text-red-800 p-1 transition-colors"
                                                    title="Eliminar"
                                                >
                                                    <X size={16} />
                                                </button>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </div>
                            
                            {/* Información del paquete y QR */}
                            <div className="text-center">
                                <h4 className="text-md font-semibold text-black mb-2">
                                    Próximo Paquete: {currentPackageName}
                                </h4>
                                
                                {showQR && (
                                    <div className="mt-4">
                                        <div className="flex justify-center mb-2">
                                            {/* QRCodeGenerator ahora usa la librería qrcode directamente */}
                                            <QRCodeGenerator text={currentPackageName} size={128} />
                                        </div>
                                        <div className="flex justify-center gap-2 mt-2">
                                            <button
                                                onClick={() => downloadQR(currentPackageName)}
                                                className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-md transition-colors text-sm"
                                            >
                                                Descargar QR
                                            </button>
                                            <button
                                                onClick={resetForNextPackage}
                                                className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-md transition-colors"
                                            >
                                                Siguiente Paquete
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                    
                    {/* Barra de progreso */}
                    <div className="mt-6">
                        <div className="flex justify-between text-sm text-black mb-1">
                            <span>Progreso del paquete</span>
                            <span>{scannedCodes.length}/{CODES_PER_PACKAGE}</span>
                        </div>
                        <div className="w-full bg-gray-200 rounded-full h-2">
                            <div 
                                className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                                style={{ width: `${(scannedCodes.length / CODES_PER_PACKAGE) * 100}%` }}
                            ></div>
                        </div>
                    </div>
                </div>
            </div>
            
            <style jsx>{`
                @keyframes fadeOut {
                    from { opacity: 1; }
                    to { opacity: 0; }
                }
            `}</style>
        </AuthGuard>
    );
}
'use client';

import { useState } from 'react';
import { Upload, Download, FileText, AlertCircle, CheckCircle } from 'lucide-react';
import Swal from 'sweetalert2';
import axios from 'axios';

export default function CargaMasivaPage() {
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [selectedFile, setSelectedFile] = useState(null);
    const [isUploading, setIsUploading] = useState(false);
    const [uploadProgress, setUploadProgress] = useState(0);
    const [uploadResults, setUploadResults] = useState(null);

    const handleOpenModal = () => {
        setIsModalOpen(true);
        setSelectedFile(null);
        setUploadResults(null);
        setUploadProgress(0);
    };

    const handleCloseModal = () => {
        setIsModalOpen(false);
        setSelectedFile(null);
        setUploadResults(null);
        setUploadProgress(0);
    };

    const handleFileChange = (event) => {
        const file = event.target.files[0];
        if (file) {
            if (file.type !== 'text/csv' && !file.name.endsWith('.csv')) {
                Swal.fire({
                    icon: 'error',
                    title: 'Archivo inválido',
                    text: 'Por favor, selecciona solo archivos CSV (.csv)',
                });
                event.target.value = '';
                return;
            }
            setSelectedFile(file);
        }
    };

    const handleDownloadTemplate = async () => {
        try {
            const response = await axios.get('/api/admin/carga-masiva/planes/template', {
                responseType: 'blob'
            });
            
            const url = window.URL.createObjectURL(new Blob([response.data]));
            const link = document.createElement('a');
            link.href = url;
            link.setAttribute('download', 'plantilla_planes.csv');
            document.body.appendChild(link);
            link.click();
            link.remove();
            window.URL.revokeObjectURL(url);
            
            Swal.fire({
                icon: 'success',
                title: 'Descarga exitosa',
                text: 'La plantilla CSV ha sido descargada correctamente.',
                timer: 2000,
                showConfirmButton: false
            });
        } catch (error) {
            console.error('Error al descargar plantilla:', error);
            Swal.fire({
                icon: 'error',
                title: 'Error',
                text: 'No se pudo descargar la plantilla CSV.'
            });
        }
    };

    const handleUploadFile = async () => {
        if (!selectedFile) {
            Swal.fire({
                icon: 'warning',
                title: 'Archivo requerido',
                text: 'Por favor, selecciona un archivo CSV para subir.'
            });
            return;
        }

        setIsUploading(true);
        setUploadProgress(0);

        const formData = new FormData();
        formData.append('file', selectedFile);

        try {
            const response = await axios.post('/api/admin/carga-masiva/planes', formData, {
                headers: {
                    'Content-Type': 'multipart/form-data'
                },
                onUploadProgress: (progressEvent) => {
                    const progress = Math.round((progressEvent.loaded * 100) / progressEvent.total);
                    setUploadProgress(progress);
                }
            });

            setUploadResults(response.data);
            
            if (response.data.success) {
                const { inserted = 0, updated = 0, failed = 0, total = 0 } = response.data.results;
                Swal.fire({
                    icon: 'success',
                    title: 'Carga exitosa',
                    text: `Se procesaron ${total} registros correctamente. ${inserted} insertados, ${updated} actualizados, ${failed} fallidos.`,
                    timer: 3000,
                    showConfirmButton: false
                });
            } else {
                const { inserted = 0, updated = 0, failed = 0 } = response.data.results || {};
                Swal.fire({
                    icon: 'warning',
                    title: 'Carga con errores',
                    text: `Se procesaron ${inserted + updated} registros exitosos (${inserted} insertados, ${updated} actualizados). ${failed} registros tuvieron errores.`
                });
            }
        } catch (error) {
            console.error('Error al subir archivo:', error);
            Swal.fire({
                icon: 'error',
                title: 'Error de carga',
                text: error.response?.data?.message || 'Error al procesar el archivo CSV.'
            });
        } finally {
            setIsUploading(false);
        }
    };

    return (
        <div className="p-6">
            <div className="mb-6">
                <h1 className="text-3xl font-bold text-gray-900 mb-2">Carga Masiva de Datos</h1>
                <p className="text-gray-600">Sube información masivamente utilizando archivos CSV</p>
            </div>

            {/* Tarjetas de opciones */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {/* Tarjeta de Planes */}
                <div className="bg-white rounded-lg shadow-md hover:shadow-lg transition-shadow duration-300">
                    <div className="p-6">
                        <div className="flex items-center mb-4">
                            <div className="bg-blue-100 p-3 rounded-full mr-4">
                                <FileText className="w-6 h-6 text-blue-600" />
                            </div>
                            <h3 className="text-xl font-semibold text-gray-900">Planes</h3>
                        </div>
                        <p className="text-gray-600 mb-4">
                            Carga masiva de planes de servicios con información completa de precios y configuraciones.
                        </p>
                        <button
                            onClick={handleOpenModal}
                            className="w-full bg-blue-600 text-white py-2 px-4 rounded-md hover:bg-blue-700 transition-colors duration-200 flex items-center justify-center"
                        >
                            <Upload className="w-4 h-4 mr-2" />
                            Cargar Planes
                        </button>
                    </div>
                </div>

                {/* Placeholder para futuras opciones */}
                <div className="bg-gray-50 rounded-lg shadow-md border-2 border-dashed border-gray-300">
                    <div className="p-6 text-center">
                        <div className="bg-gray-200 p-3 rounded-full mx-auto mb-4 w-12 h-12 flex items-center justify-center">
                            <FileText className="w-6 h-6 text-gray-400" />
                        </div>
                        <h3 className="text-xl font-semibold text-gray-400 mb-2">Próximamente</h3>
                        <p className="text-gray-400">
                            Más opciones de carga masiva estarán disponibles pronto.
                        </p>
                    </div>
                </div>
            </div>

            {/* Modal de carga de planes */}
            {isModalOpen && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
                    <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto">
                        <div className="p-6">
                            <div className="flex justify-between items-center mb-6">
                                <h2 className="text-2xl font-bold text-gray-900">Carga Masiva de Planes</h2>
                                <button
                                    onClick={handleCloseModal}
                                    className="text-gray-400 hover:text-gray-600 text-2xl"
                                >
                                    ×
                                </button>
                            </div>

                            {/* Sección de descarga de plantilla */}
                            <div className="mb-8">
                                <h3 className="text-lg font-semibold text-gray-900 mb-3 flex items-center">
                                    <Download className="w-5 h-5 mr-2 text-green-600" />
                                    1. Descargar Plantilla CSV
                                </h3>
                                <p className="text-gray-600 mb-4">
                                    Descarga la plantilla CSV con el formato correcto para cargar los planes.
                                </p>
                                <button
                                    onClick={handleDownloadTemplate}
                                    className="bg-green-600 text-white py-2 px-4 rounded-md hover:bg-green-700 transition-colors duration-200 flex items-center"
                                >
                                    <Download className="w-4 h-4 mr-2" />
                                    Descargar Plantilla
                                </button>
                            </div>

                            {/* Sección de subida de archivo */}
                            <div className="mb-6">
                                <h3 className="text-lg font-semibold text-gray-900 mb-3 flex items-center">
                                    <Upload className="w-5 h-5 mr-2 text-blue-600" />
                                    2. Subir Archivo CSV
                                </h3>
                                <p className="text-gray-600 mb-4">
                                    Selecciona el archivo CSV completado con los datos de los planes.
                                </p>
                                
                                <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center">
                                    <input
                                        type="file"
                                        accept=".csv"
                                        onChange={handleFileChange}
                                        className="hidden"
                                        id="csvFile"
                                        disabled={isUploading}
                                    />
                                    <label
                                        htmlFor="csvFile"
                                        className="cursor-pointer flex flex-col items-center"
                                    >
                                        <Upload className="w-12 h-12 text-gray-400 mb-2" />
                                        <span className="text-gray-600">
                                            {selectedFile ? selectedFile.name : 'Haz clic para seleccionar archivo CSV'}
                                        </span>
                                    </label>
                                </div>

                                {selectedFile && (
                                    <div className="mt-4 p-3 bg-green-50 border border-green-200 rounded-md">
                                        <div className="flex items-center">
                                            <CheckCircle className="w-5 h-5 text-green-600 mr-2" />
                                            <span className="text-green-800">Archivo seleccionado: {selectedFile.name}</span>
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* Barra de progreso */}
                            {isUploading && (
                                <div className="mb-6">
                                    <div className="flex justify-between items-center mb-2">
                                        <span className="text-sm text-gray-600">Procesando archivo...</span>
                                        <span className="text-sm text-gray-600">{uploadProgress}%</span>
                                    </div>
                                    <div className="w-full bg-gray-200 rounded-full h-2">
                                        <div
                                            className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                                            style={{ width: `${uploadProgress}%` }}
                                        ></div>
                                    </div>
                                </div>
                            )}

                            {/* Resultados de la carga */}
                            {uploadResults && (
                                <div className="mb-6">
                                    <h3 className="text-lg font-semibold text-gray-900 mb-3">Resultados de la Carga</h3>
                                    <div className={`p-4 rounded-md ${
                                        uploadResults.success ? 'bg-green-50 border border-green-200' : 'bg-yellow-50 border border-yellow-200'
                                    }`}>
                                        <div className="flex items-start">
                                            {uploadResults.success ? (
                                                <CheckCircle className="w-5 h-5 text-green-600 mr-2 mt-0.5" />
                                            ) : (
                                                <AlertCircle className="w-5 h-5 text-yellow-600 mr-2 mt-0.5" />
                                            )}
                                            <div>
                                                <p className={`font-medium ${
                                                    uploadResults.success ? 'text-green-800' : 'text-yellow-800'
                                                }`}>
                                                    {uploadResults.success ? 'Carga completada exitosamente' : 'Carga completada con advertencias'}
                                                </p>
                                                <p className={`text-sm mt-1 ${
                                                    uploadResults.success ? 'text-green-700' : 'text-yellow-700'
                                                }`}>
                                                    Total procesados: {uploadResults.results?.total || 0}<br/>
                                                    Insertados: {uploadResults.results?.inserted || 0}<br/>
                                                    Actualizados: {uploadResults.results?.updated || 0}<br/>
                                                    Con errores: {uploadResults.results?.failed || 0}
                                                </p>
                                                {uploadResults.results?.errors && uploadResults.results.errors.length > 0 && (
                                                    <div className="mt-2">
                                                        <p className="text-sm font-medium text-red-800">Errores encontrados:</p>
                                                        <ul className="text-sm text-red-700 mt-1 list-disc list-inside">
                                                            {uploadResults.results.errors.slice(0, 5).map((error, index) => (
                                                                <li key={index}>{error}</li>
                                                            ))}
                                                            {uploadResults.results.errors.length > 5 && (
                                                                <li>... y {uploadResults.results.errors.length - 5} errores más</li>
                                                            )}
                                                        </ul>
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* Botones de acción */}
                            <div className="flex justify-end space-x-3">
                                <button
                                    onClick={handleCloseModal}
                                    className="px-4 py-2 text-gray-600 border border-gray-300 rounded-md hover:bg-gray-50 transition-colors duration-200"
                                    disabled={isUploading}
                                >
                                    Cerrar
                                </button>
                                <button
                                    onClick={handleUploadFile}
                                    disabled={!selectedFile || isUploading}
                                    className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors duration-200 flex items-center"
                                >
                                    {isUploading ? (
                                        <>
                                            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                                            Procesando...
                                        </>
                                    ) : (
                                        <>
                                            <Upload className="w-4 h-4 mr-2" />
                                            Subir Archivo
                                        </>
                                    )}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
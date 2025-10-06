// src/app/(app)/admin/usuarios/page.js
'use client';

import React, { useState, useEffect, useMemo,  useRef } from 'react';
import axios from 'axios';
import { Key, History, Edit, X, UserCircle, Briefcase, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Ban, CheckCircle } from 'lucide-react'; // Changed Trash2 to Ban and CheckCircle
import Swal from 'sweetalert2';
import Image from 'next/image';
import AuthGuard from '../../../components/AuthGuard';
import AdministracionSkeleton from '../../../components/skeletons/AdministracionSkeleton';
import { formatRut, validateRut } from '../../../../../lib/rutUtils';
import { useAuth } from '../../../context/AuthContext'; // Import useAuth

// TanStack Table imports
import {
    useReactTable,
    getCoreRowModel,
    getSortedRowModel,
    getFilteredRowModel,
    getPaginationRowModel,
    flexRender,
} from '@tanstack/react-table';

const getTodayDate = () => {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0'); // Months are 0-indexed
    const day = String(today.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
};

// const getSevenDaysAgoDate = () => {
//     const date = new Date();
//     date.setDate(date.getDate() - 7);
//     return date.toISOString().split('T')[0];
// };

const initialFormData = {
    userId: null, rut: '', correo: '', password: '', nombres: '', apellidos: '', // Password is now part of initialFormData
    fecha_nacimiento: '', fecha_ingreso: '', cargo_id: '', equipo_ce_id: '',
    grupo_digi_id: '', kam_id: '', perfil_acceso_id: '',
    supervisor_directo_id: '', jefe_zona_id: '', user_estado: true,
    region: '', comuna: '', imagen_url: ''
};

// Custom Hook para Debounce
function useDebounce(value, delay) {
    const [debouncedValue, setDebouncedValue] = useState(value);
    useEffect(() => {
        const handler = setTimeout(() => {
            setDebouncedValue(value);
        }, delay);
        return () => {
            clearTimeout(handler);
        };
    }, [value, delay]);
    return debouncedValue;
}

// Helper component for column filters
const Filter = React.memo(function Filter({ column }) {
    const columnFilterValue = column.getFilterValue();
    const [inputValue, setInputValue] = useState(columnFilterValue ?? '');
    const debouncedInputValue = useDebounce(inputValue, 500);
    const inputRef = useRef(null);
    const isInputFocusedRef = useRef(false);

    useEffect(() => {
        if ((columnFilterValue ?? '') !== (inputValue ?? '')) {
            setInputValue(columnFilterValue ?? '');
        }
    }, [columnFilterValue]);

    useEffect(() => {
        if ((columnFilterValue ?? '') !== (debouncedInputValue ?? '')) {
            column.setFilterValue(debouncedInputValue);
            if (isInputFocusedRef.current && inputRef.current) {
                requestAnimationFrame(() => {
                    if (inputRef.current) {
                        inputRef.current.focus();
                        const val = inputRef.current.value;
                        inputRef.current.setSelectionRange(val.length, val.length);
                    }
                });
            }
        }
    }, [debouncedInputValue, column, columnFilterValue]);

    // const columnHeader = typeof column.columnDef.header === 'string' ? column.columnDef.header : column.id;

    return (
        <div className="relative w-full mt-1">
            <input
                ref={inputRef}
                type="text"
                value={inputValue}
                onChange={e => setInputValue(e.target.value)}
                onFocus={() => { isInputFocusedRef.current = true; }}
                onBlur={() => { isInputFocusedRef.current = false; }}
                placeholder={`Buscar...`}
                className="w-full pr-7 px-2 py-1 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-indigo-500 text-gray-900"
                onClick={e => e.stopPropagation()}
            />
            {inputValue && (
                <button
                    onClick={(e) => {
                        e.stopPropagation();
                        setInputValue('');
                        column.setFilterValue('');
                        if (inputRef.current) {
                            inputRef.current.focus();
                        }
                    }}
                    className="absolute inset-y-0 right-0 pr-2 flex items-center text-gray-500 hover:text-gray-700"
                    title="Limpiar filtro"
                >
                    <X size={14} />
                </button>
            )}
        </div>
    );
});


export default function UsuariosPage() {
    const { hasPermission } = useAuth(); // Use the hasPermission hook
    const [users, setUsers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);
    const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(false);
    const [formData, setFormData] = useState(initialFormData);
    const [passwordFormData, setPasswordFormData] = useState({ userId: null, newPassword: '', confirmPassword: '' });
    const [formMode, setFormMode] = useState('create');
    const [rutError, setRutError] = useState('');
    const [selectedUserIdForHistory, setSelectedUserIdForHistory] = useState(null);
    const [selectedUserNameForHistory, setSelectedUserNameForHistory] = useState('');
    const [userLogs, setUserLogs] = useState([]);
    const [historyLoading, setHistoryLoading] = useState(false);
    const [historyError, setHistoryError] = useState(null);
    const [historyStartDate, setHistoryStartDate] = useState('');
    const [historyEndDate, setHistoryEndDate] = useState('');
    const [cargos, setCargos] = useState([]);
    const [equiposCe, setEquiposCe] = useState([]);
    const [gruposDigi, setGruposDigi] = useState([]);
    const [kams, setKams] = useState([]);
    const [perfilAccesos, setPerfilAccesos] = useState([]);
    const [allPerfiles, setAllPerfiles] = useState([]); // Esto parece ser una lista de usuarios con cargo, no perfiles de acceso
    const [regionesComunas, setRegionesComunas] = useState([]);
    const [supervisoresFiltrados, setSupervisoresFiltrados] = useState([]);
    const [jefesZonaFiltrados, setJefesZonaFiltrados] = useState([]);
    const [selectedImage, setSelectedImage] = useState(null);
    const [imagePreview, setImagePreview] = useState(null);

    // TanStack Table states
    const [columnFilters, setColumnFilters] = useState([]);
    const [sorting, setSorting] = useState([]);
    const [globalFilter, setGlobalFilter] = useState(''); // Para la barra de búsqueda global
    const [pagination, setPagination] = useState({
        pageIndex: 0,
        pageSize: 10,
    });

    useEffect(() => {
        fetchUsersAndCatalogs();
    }, []);

    useEffect(() => {
        if (cargos.length > 0 && allPerfiles.length > 0) {
            const supervisorCargo = cargos.find(c => c.nombre.toLowerCase().includes('supervisor'));
            const jefeZonaCargo = cargos.find(c => c.nombre.toLowerCase().includes('jefe de zona'));
            // Filtrar allPerfiles (que son usuarios) por cargo_id para obtener supervisores y jefes de zona
            setSupervisoresFiltrados(supervisorCargo ? allPerfiles.filter(p => p.cargo_ID === supervisorCargo.id) : []);
            setJefesZonaFiltrados(jefeZonaCargo ? allPerfiles.filter(p => p.cargo_ID === jefeZonaCargo.id) : []);
        }
    }, [cargos, allPerfiles]);

    // Effect to handle body scroll lock when modal is open
    useEffect(() => {
        if (isModalOpen || isPasswordModalOpen || isHistoryModalOpen) {
            document.body.style.overflow = 'hidden';
        } else {
            document.body.style.overflow = 'unset';
        }
        return () => {
            document.body.style.overflow = 'unset';
        };
    }, [isModalOpen, isPasswordModalOpen, isHistoryModalOpen]);


    const fetchUsersAndCatalogs = async () => {
        setLoading(true);
        try {
            const [usersRes, cargosRes, equiposCeRes, gruposDigiRes, kamsRes, perfilAccesosRes, allPerfilesRes, regionesRes] = await Promise.all([
                axios.get('/api/admin/users'),
                axios.get('/api/catalogos/cargos'),
                axios.get('/api/catalogos/equipo_ce'),
                axios.get('/api/catalogos/grupo_digi'),
                axios.get('/api/catalogos/kam'),
                axios.get('/api/catalogos/perfil_acceso'),
                axios.get('/api/admin/perfiles_simples'), // Esto devuelve todos los usuarios con su cargo, etc.
                axios.get('/api/admin_clientes/regiones-comunas')
            ]);
            setUsers(usersRes.data);
            setCargos(cargosRes.data);
            setEquiposCe(equiposCeRes.data);
            setGruposDigi(gruposDigiRes.data);
            setKams(kamsRes.data);
            setPerfilAccesos(perfilAccesosRes.data);
            setAllPerfiles(allPerfilesRes.data); // Mantener para supervisores/jefes de zona
            setRegionesComunas(regionesRes.data);
        } catch (err) {
            console.error('Error al cargar datos:', err);
            Swal.fire('Error', 'No se pudieron cargar los datos de usuarios o catálogos.', 'error');
        } finally {
            setLoading(false);
        }
    };

    const uniqueRegions = useMemo(() => Array.from(new Set(regionesComunas.map(rc => rc.region))).sort(), [regionesComunas]);
    const availableComunas = useMemo(() => !formData.region ? [] : regionesComunas.filter(rc => rc.region === formData.region).map(rc => rc.comuna).sort(), [formData.region, regionesComunas]);
    const filteredEquiposCe = useMemo(() => !Array.isArray(equiposCe) ? [] : equiposCe.filter(e => e.tipo === 'PUBLICA' || (e.tipo === 'PRIVADA' && e.rut === formData.rut)), [equiposCe, formData.rut]);

    const handleChange = (e) => {
        const { name, value, type, checked } = e.target;
        let finalValue = type === 'checkbox' ? checked : value;

        if (name === 'rut') {
            finalValue = formatRut(value);
            setRutError(finalValue.length >= 8 && !validateRut(finalValue) ? 'RUT inválido.' : '');
        }
        setFormData(prev => ({ ...prev, [name]: finalValue }));
    };

    const handlePasswordChange = (e) => {
        const { name, value } = e.target;
        setPasswordFormData(prev => ({ ...prev, [name]: value }));
    };

    const handleOpenModal = (mode, user = null) => {
        setFormMode(mode);
        setRutError('');
        if (mode === 'edit' && user) {
            const safeUser = {};
            for(const key in user) { safeUser[key] = user[key] === null ? '' : user[key]; }
            setFormData({
                userId: safeUser.user_id, rut: safeUser.user_rut, correo: safeUser.correo, password: '', // Set password to empty string for edit mode
                nombres: safeUser.nombres, apellidos: safeUser.apellidos,
                fecha_nacimiento: safeUser.fecha_nacimiento ? new Date(safeUser.fecha_nacimiento).toISOString().split('T')[0] : '',
                fecha_ingreso: safeUser.fecha_ingreso ? new Date(safeUser.fecha_ingreso).toISOString().split('T')[0] : '',
                region: safeUser.region, comuna: safeUser.comuna, imagen_url: safeUser.imagen_url,
                cargo_id: safeUser.cargo_ID, equipo_ce_id: safeUser.equipo_ce_id || '',
                grupo_digi_id: safeUser.grupo_digi_id || '', kam_id: safeUser.kam_id || '',
                perfil_acceso_id: safeUser.perfil_acceso_id || '',
                supervisor_directo_id: safeUser.supervisor_directo_id || '',
                jefe_zona_id: safeUser.jefe_zona_id || '',
                user_estado: safeUser.user_estado
            });
            setImagePreview(safeUser.imagen_url || null);
        } else { // create mode
            setFormData(initialFormData);
            setImagePreview(null);
        }
        setSelectedImage(null);
        setIsModalOpen(true);
    };

    const handleCloseModal = () => setIsModalOpen(false);
    const handleOpenPasswordModal = (userId) => { setPasswordFormData({ userId, newPassword: '', confirmPassword: '' }); setIsPasswordModalOpen(true); };
    const handleClosePasswordModal = () => setIsPasswordModalOpen(false);

    const handleOpenHistoryModal = async (userId, user) => { // Modified to pass full user object
        const userName = user && (user.nombres || user.apellidos) ? `${user.nombres || ''} ${user.apellidos || ''}`.trim() : `Usuario ID: ${userId}`;
        setSelectedUserIdForHistory(userId);
        setSelectedUserNameForHistory(userName);
        
        const today = getTodayDate();
        // Set both start and end date to today's date
        setHistoryStartDate(today); 
        setHistoryEndDate(today); 

        await fetchUserLogs(userId, today, today); // Fetch logs with today's date
        setIsHistoryModalOpen(true);
    };

    const handleCloseHistoryModal = () => {
        setIsHistoryModalOpen(false);
        setUserLogs([]);
        setSelectedUserIdForHistory(null);
        setSelectedUserNameForHistory('');
        setHistoryStartDate('');
        setHistoryEndDate('');
        setHistoryError(null);
    };

    const fetchUserLogs = async (userId, startDate, endDate) => {
        setHistoryLoading(true);
        setHistoryError(null); // Clear previous errors
        setUserLogs([]); // Clear previous logs
        console.log(`[DEBUG] Fetching logs for user ID: ${userId} from ${startDate} to ${endDate}`);
        try {
            const params = { startDate, endDate: endDate + ' 23:59:59' };
            const response = await axios.get(`/api/admin/logs/${userId}`, { params });
            console.log('[DEBUG] API Response Data:', response.data);
            if (response.data && Array.isArray(response.data)) {
                setUserLogs(response.data);
            } else {
                console.warn('[DEBUG] API response is not an array:', response.data);
                setHistoryError('Formato de datos de historial inesperado.');
            }
        } catch (err) {
            console.error('[DEBUG] Error fetching user logs:', err.response?.data || err.message);
            setHistoryError(err.response?.data?.message || 'Error al cargar historial. Verifique la consola para más detalles.');
        } finally {
            setHistoryLoading(false);
        }
    };

    const applyHistoryDateFilter = () => fetchUserLogs(selectedUserIdForHistory, historyStartDate, historyEndDate);
    const handleImageChange = (e) => {
        const file = e.target.files[0];
        if (file) { setSelectedImage(file); setImagePreview(URL.createObjectURL(file)); }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!validateRut(formData.rut)) {
            return Swal.fire('Error', 'RUT inválido.', 'error');
        }

        let dataToSend = { ...formData };
        dataToSend.context = 'admin-edit';

        if (formMode === 'create') {
            if (!dataToSend.password || dataToSend.password.length < 6) {
                return Swal.fire('Error', 'La contraseña es obligatoria y debe tener al menos 6 caracteres para un nuevo usuario.', 'error');
            }
        } else { // formMode === 'edit'
            // If in edit mode and password field is empty, do not send it to the API
            if (dataToSend.password === '') {
                delete dataToSend.password; 
            }
        }

        if (selectedImage) {
            const imageFormData = new FormData();
            imageFormData.append('profileImage', selectedImage);
            try {
                const response = await axios.post('/api/upload', imageFormData, { headers: { 'Content-Type': 'multipart/form-data' } });
                dataToSend.imagen_url = response.data.filePath;
            } catch (error) {
                console.error('Error -->', error);
                return Swal.fire('Error', 'No se pudo subir la imagen.', 'error');
            }
        }
        try {
            if (formMode === 'create') {
                await axios.post('/api/admin/users', dataToSend);
                Swal.fire('¡Éxito!', 'Usuario creado.', 'success');
            } else {
                await axios.put(`/api/admin/users/${dataToSend.userId}`, dataToSend);
                Swal.fire('¡Éxito!', 'Usuario actualizado.', 'success');
            }
            fetchUsersAndCatalogs();
            handleCloseModal();
        } catch (err) {
            Swal.fire('Error', err.response?.data?.message || 'Error al guardar.', 'error');
        }
    };

    const handlePasswordUpdate = async (e) => {
        e.preventDefault();
        const { userId, newPassword, confirmPassword } = passwordFormData;
        if (!newPassword || newPassword !== confirmPassword || newPassword.length < 6) {
            return Swal.fire('Error', 'Las contraseñas no coinciden o son muy cortas.', 'error');
        }
        try {
            await axios.put(`/api/admin/users/${userId}`, { password: newPassword, context: 'admin-edit' });
            Swal.fire('¡Éxito!', 'Contraseña actualizada.', 'success');
            handleClosePasswordModal();
        } catch (err) {
            Swal.fire('Error', err.response?.data?.message || 'Error al actualizar.', 'error');
        }
    };

    // New function to toggle user status (replaces direct delete)
    const handleToggleEstado = async (user) => {
        const nuevoEstado = !user.user_estado;
        const accion = nuevoEstado ? 'habilitar' : 'deshabilitar';
        const result = await Swal.fire({
            title: `¿Estás seguro de ${accion} este usuario?`,
            text: `Esta acción cambiará el estado del usuario a "${nuevoEstado ? 'Activo' : 'Inactivo'}".`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: nuevoEstado ? '#22c55e' : '#dc2626', // Green for enable, red for disable
            cancelButtonColor: '#6b7280',
            confirmButtonText: `Sí, ${accion}`,
            cancelButtonText: 'Cancelar'
        });

        if (result.isConfirmed) {
            try {
                // Send PUT request with only the necessary data for status update
                await axios.put(`/api/admin/users/${user.user_id}`, { user_estado: nuevoEstado, context: 'admin-edit' });
                Swal.fire('¡Éxito!', `El usuario ha sido ${accion === 'habilitar' ? 'habilitado' : 'deshabilitado'} correctamente.`, 'success');
                fetchUsersAndCatalogs(); // Refresh data
            } catch (error) {
                console.error('Error -->', error);
                Swal.fire('Error', error.response?.data?.message || 'No se pudo cambiar el estado del usuario.', 'error');
            }
        }
    };


    // Definición de columnas para TanStack Table
    const columns = useMemo(() => [
        {
            accessorKey: 'user_rut',
            header: ({ column }) => (
                <div className="flex flex-col">
                    <div onClick={column.getToggleSortingHandler()} className={column.getCanSort() ? "flex items-center gap-1 cursor-pointer select-none" : "flex items-center gap-1"}>
                        RUT
                        {{
                            asc: ' 🔼',
                            desc: ' 🔽',
                        }[column.getIsSorted() ?? null]}
                    </div>
                    {/* El filtro de texto se renderizará aquí si la columna lo permite */}
                </div>
            ),
            cell: info => (
                <p className="font-medium text-gray-900">{info.getValue()}</p>
            ),
            size: 120,
            enableSorting: true,
            enableColumnFilter: true,
            filterFn: 'includesString',
        },
        {
            accessorKey: 'correo',
            header: ({ column }) => (
                <div className="flex flex-col">
                    <div onClick={column.getToggleSortingHandler()} className={column.getCanSort() ? "flex items-center gap-1 cursor-pointer select-none" : "flex items-center gap-1"}>
                        Correo
                        {{
                            asc: ' 🔼',
                            desc: ' 🔽',
                        }[column.getIsSorted() ?? null]}
                    </div>
                    {/* El filtro de texto se renderizará aquí si la columna lo permite */}
                </div>
            ),
            cell: info => (
                <p className="text-sm text-gray-700">{info.getValue()}</p>
            ),
            size: 200,
            enableSorting: true,
            enableColumnFilter: true,
            filterFn: 'includesString',
        },
        {
            accessorKey: 'nombre_completo', // Nueva accessorKey para nombre completo
            header: ({ column }) => (
                <div className="flex flex-col">
                    <div onClick={column.getToggleSortingHandler()} className={column.getCanSort() ? "flex items-center gap-1 cursor-pointer select-none" : "flex items-center gap-1"}>
                        Nombre
                        {{
                            asc: ' 🔼',
                            desc: ' 🔽',
                        }[column.getIsSorted() ?? null]}
                    </div>
                    {/* El filtro de texto se renderizará aquí si la columna lo permite */}
                </div>
            ),
            // Custom cell para combinar nombres y apellidos
            cell: ({ row }) => (
                <p className="text-sm text-gray-900">{row.original.nombres} {row.original.apellidos}</p>
            ),
            // Custom filterFn para buscar en nombres y apellidos
            filterFn: (row, columnId, filterValue) => {
                const fullName = `${row.original.nombres} ${row.original.apellidos}`.toLowerCase();
                return fullName.includes(filterValue.toLowerCase());
            },
            size: 180,
            enableSorting: true,
            enableColumnFilter: true,
        },
        {
            accessorKey: 'cargo_nombre',
            header: ({ column }) => (
                <div className="flex flex-col">
                    <div onClick={column.getToggleSortingHandler()} className={column.getCanSort() ? "flex items-center gap-1 cursor-pointer select-none" : "flex items-center gap-1"}>
                        Cargo
                        {{
                            asc: ' �',
                            desc: ' 🔽',
                        }[column.getIsSorted() ?? null]}
                    </div>
                    {/* El filtro de texto se renderizará aquí si la columna lo permite */}
                </div>
            ),
            cell: info => (
                <p className="text-sm text-gray-900">{info.getValue()}</p>
            ),
            size: 150,
            enableSorting: true,
            enableColumnFilter: true,
            filterFn: 'includesString',
        },
        {
            accessorKey: 'perfil_acceso_nombre',
            header: ({ column }) => (
                <div className="flex flex-col">
                    <div onClick={column.getToggleSortingHandler()} className={column.getCanSort() ? "flex items-center gap-1 cursor-pointer select-none" : "flex items-center gap-1"}>
                        Perfil
                        {{
                            asc: ' 🔼',
                            desc: ' 🔽',
                        }[column.getIsSorted() ?? null]}
                    </div>
                    {/* El filtro de texto se renderizará aquí si la columna lo permite */}
                </div>
            ),
            cell: info => (
                <p className="text-sm text-gray-900">{info.getValue()}</p>
            ),
            size: 150,
            enableSorting: true,
            enableColumnFilter: true,
            filterFn: 'includesString',
        },
        {
            accessorKey: 'user_estado',
            header: ({ column }) => (
                <div className="flex flex-col">
                    <div onClick={column.getToggleSortingHandler()} className={column.getCanSort() ? "flex items-center gap-1 cursor-pointer select-none" : "flex items-center gap-1"}>
                        Estado
                        {{
                            asc: ' 🔼',
                            desc: ' 🔽',
                        }[column.getIsSorted() ?? null]}
                    </div>
                </div>
            ),
            cell: info => (
                <div className="flex justify-center">
                    <span className={`px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full ${info.getValue() ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                        {info.getValue() ? 'Activo' : 'Inactivo'}
                    </span>
                </div>
            ),
            size: 100,
            enableSorting: true,
            enableColumnFilter: true,
            filterFn: (row, columnId, filterValue) => {
                if (filterValue === 'Todos') return true;
                const statusText = row.original.user_estado ? 'Activo' : 'Inactivo';
                return statusText === filterValue;
            },
        },
        {
            id: 'actions',
            header: 'Acciones',
            cell: ({ row }) => (
                <div className="flex justify-center space-x-2">
                    {hasPermission('ADMINISTRACION_USUARIOS_EDIT') && (
                        <>
                            <button onClick={() => handleOpenModal('edit', row.original)} className="p-2 bg-yellow-500 text-white rounded-lg hover:bg-yellow-600" title="Editar Usuario">
                                <Edit size={16} />
                            </button>
                            <button onClick={() => handleOpenPasswordModal(row.original.user_id)} className="p-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700" title="Cambiar Contraseña">
                                <Key size={16} />
                            </button>
                        </>
                    )}
                    <button onClick={() => handleOpenHistoryModal(row.original.user_id, row.original)} className="p-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700" title="Ver Historial">
                        <History size={16} />
                    </button>
                    {/* Botones Habilitar/Deshabilitar con validación de permiso */}
                    {hasPermission('ADMINISTRACION_USUARIOS_EDIT') && (
                        row.original.user_estado ? (
                            <button onClick={() => handleToggleEstado(row.original)} className="p-2 bg-red-600 text-white rounded-lg hover:bg-red-700" title="Deshabilitar Usuario">
                                <Ban size={16} />
                            </button>
                        ) : (
                            <button onClick={() => handleToggleEstado(row.original)} className="p-2 bg-green-600 text-white rounded-lg hover:bg-green-700" title="Habilitar Usuario">
                                <CheckCircle size={16} />
                            </button>
                        )
                    )}
                </div>
            ),
            size: 150,
            enableSorting: false,
            enableColumnFilter: false,
        },
    ], [handleOpenModal, handleOpenPasswordModal, handleOpenHistoryModal, handleToggleEstado, hasPermission]); // Changed handleDeleteUser to handleToggleEstado

    const table = useReactTable({
        data: users, // Los datos de los usuarios
        columns,
        state: {
            columnFilters,
            sorting,
            globalFilter,
            pagination,
        },
        onColumnFiltersChange: setColumnFilters,
        onSortingChange: setSorting,
        onGlobalFilterChange: setGlobalFilter,
        onPaginationChange: setPagination,
        getCoreRowModel: getCoreRowModel(),
        getFilteredRowModel: getFilteredRowModel(),
        getSortedRowModel: getSortedRowModel(),
        getPaginationRowModel: getPaginationRowModel(),
        // No se usan manualPagination, manualFiltering, manualSorting a menos que la API implemente paginación/filtrado/ordenado en el servidor
        manualPagination: false,
        manualFiltering: false,
        manualSorting: false,
        initialState: {
            columnVisibility: {
                // Puedes ocultar columnas aquí si es necesario
            }
        },
    });

    if (loading) return <AdministracionSkeleton />;

    return (
        <AuthGuard>
            {/* <div className="container mx-auto p-6 bg-gray-50 rounded-xl shadow-lg my-8 flex flex-col" style={{ height: 'calc(101vh - 10rem)' }}> */}
                <div className="flex flex-col md:flex-row justify-between items-center mb-4 gap-4">
                    <h1 className="text-4xl font-extrabold text-gray-900 self-start md:self-center">Gestión de Usuarios</h1>
                    <div className="flex items-center gap-4 self-end md:self-center">
                        <input
                            type="text"
                            placeholder="Buscar en todos los campos..." // Placeholder para búsqueda global
                            value={globalFilter ?? ''}
                            onChange={(e) => setGlobalFilter(e.target.value)}
                            className="w-full md:w-72 px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-gray-900"
                        />
                        {hasPermission('ADMINISTRACION_USUARIOS_CREATE') && (
                            <button onClick={() => handleOpenModal('create')} className="bg-blue-700 hover:bg-blue-800 text-white font-bold py-2 px-5 rounded-lg shadow-md transition duration-300 whitespace-nowrap">
                                Añadir Nuevo Usuario
                            </button>
                        )}
                    </div>
                </div>

                <div className="flex-grow overflow-x-auto bg-white rounded-xl shadow-md mt-2"style={{ height: 'calc(90vh - 10rem)' }}>
                    <table className="min-w-full divide-y divide-gray-200 table-fixed" style={{ width: table.getTotalSize() }}>
                        <thead className="bg-gray-100">
                            {table.getHeaderGroups().map(headerGroup => (
                                <tr key={headerGroup.id}>
                                    {headerGroup.headers.map(header => (
                                        <th key={header.id} colSpan={header.colSpan} className="py-3 px-4 text-left text-xs font-semibold text-gray-600 uppercase" style={{ width: header.getSize() }}>
                                            {header.isPlaceholder ? null : (
                                                <div className="flex flex-col">
                                                    <div onClick={header.column.getToggleSortingHandler()} className={header.column.getCanSort() ? "flex items-center gap-1 cursor-pointer select-none" : "flex items-center gap-1"}>
                                                        {flexRender(header.column.columnDef.header, header.getContext())}
                                                        {{ asc: '🔼', desc: '🔽' }[header.column.getIsSorted() ?? null]}
                                                    </div>
                                                    {/* Condicional para renderizar el filtro de texto o el select de estado */}
                                                    {header.column.getCanFilter() && (
                                                        header.id === 'user_estado' ? ( // Usar 'user_estado' como ID para la columna de estado
                                                            <select
                                                                onChange={e => header.column.setFilterValue(e.target.value || undefined)}
                                                                value={(header.column.getFilterValue() ?? 'Todos')}
                                                                className="w-full mt-1 px-2 py-1 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-indigo-500 text-gray-900"
                                                                onClick={e => e.stopPropagation()}
                                                            >
                                                                <option value="Todos">Todos</option>
                                                                <option value="Activo">Activo</option>
                                                                <option value="Inactivo">Inactivo</option>
                                                            </select>
                                                        ) : (
                                                            // Renderiza el componente Filter para las demás columnas
                                                            <Filter column={header.column} />
                                                        )
                                                    )}
                                                </div>
                                            )}
                                        </th>
                                    ))}
                                </tr>
                            ))}
                        </thead>
                        <tbody className="bg-white divide-y divide-gray-200">
                            {table.getRowModel().rows.map(row => (
                                <tr key={row.id} className="hover:bg-gray-50">
                                    {row.getVisibleCells().map(cell => (
                                        <td key={cell.id} className="py-2 px-4 text-sm text-gray-900 font-medium truncate" style={{ width: cell.column.getSize() }}>
                                            {flexRender(cell.column.columnDef.cell, cell.getContext())}
                                        </td>
                                    ))}
                                </tr>
                            ))}
                            {table.getRowModel().rows.length === 0 && (
                                <tr>
                                    <td colSpan={columns.length} className="text-center py-4 text-gray-500">
                                        No se encontraron usuarios.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>

                <div className="flex flex-col sm:flex-row justify-between items-center mt-4 p-3 border-t border-gray-200 bg-gray-50 rounded-b-2xl">
                    <div className="flex items-center gap-2 mb-2 sm:mb-0">
                        <span className="text-sm text-gray-700">Registros por página:</span>
                        <select
                            value={table.getState().pagination.pageSize}
                            onChange={e => { table.setPageSize(Number(e.target.value)); }}
                            className="px-2 py-1 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-indigo-500 text-gray-900"
                        >
                            {[10, 15, 20, 25, 50].map(pageSize => (
                                <option key={pageSize} value={pageSize}>{pageSize}</option>
                            ))}
                        </select>
                    </div>
                    <span className="text-sm text-gray-700 mb-2 sm:mb-0">
                        Mostrando {table.getRowModel().rows.length > 0 ? table.getState().pagination.pageIndex * table.getState().pagination.pageSize + 1 : 0} a {Math.min((table.getState().pagination.pageIndex + 1) * table.getState().pagination.pageSize, table.getFilteredRowModel().rows.length)} de {table.getFilteredRowModel().rows.length} registros
                    </span>
                    <div className="flex space-x-2">
                        <button onClick={() => table.setPageIndex(0)} disabled={!table.getCanPreviousPage()} className="p-2 rounded-md bg-gray-800 text-white hover:bg-gray-700 disabled:bg-gray-500 disabled:cursor-not-allowed" title="Primera Página">
                            <ChevronsLeft size={16} />
                        </button>
                        <button onClick={() => table.previousPage()} disabled={!table.getCanPreviousPage()} className="p-2 rounded-md bg-gray-800 text-white hover:bg-gray-700 disabled:bg-gray-500 disabled:cursor-not-allowed" title="Página Anterior">
                            <ChevronLeft size={16} />
                        </button>
                        <span className="px-3 py-1 text-sm text-gray-700 self-center">
                            Página {table.getState().pagination.pageIndex + 1} de {table.getPageCount() > 0 ? table.getPageCount() : 1}
                        </span>
                        <button onClick={() => table.nextPage()} disabled={!table.getCanNextPage()} className="p-2 rounded-md bg-gray-800 text-white hover:bg-gray-700 disabled:bg-gray-500 disabled:cursor-not-allowed" title="Siguiente Página">
                            <ChevronRight size={16} />
                        </button>
                        <button onClick={() => table.setPageIndex(table.getPageCount() - 1)} disabled={!table.getCanNextPage()} className="p-2 rounded-md bg-gray-800 text-white hover:bg-gray-700 disabled:bg-gray-500 disabled:cursor-not-allowed" title="Última Página">
                            <ChevronsRight size={16} />
                        </button>
                    </div>
                </div>

                {isModalOpen && (
                    <div className="fixed inset-0 bg-black/75 flex justify-center items-center z-50 p-4">
                        <div className="bg-gray-50 p-8 rounded-2xl shadow-2xl max-w-5xl w-full max-h-[90vh] flex flex-col">
                            <div className="flex justify-between items-center mb-2 border-b pb-2">
                                <h2 className="text-3xl font-bold text-gray-900">{formMode === 'create' ? 'Añadir Nuevo Usuario' : 'Editar Usuario'}</h2>
                                <button onClick={handleCloseModal} className="text-gray-400 hover:text-gray-600"><X size={28} /></button></div>
                            <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto pr-4 -mr-4">

                                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-2">
                                    <div className="lg:col-span-1 p-6 bg-white rounded-xl shadow-md border h-[320px]">
                                        <div className="flex flex-col items-center mb-2 h-[280px]">
                                            <div className=" bg-gray-200 rounded-full flex items-center justify-center mb-2 overflow-hidden shadow-inner h-[280px]">
                                                {imagePreview ? <Image  
                                                src={imagePreview} 
                                                alt="Vista previa" 
                                                width={50}  // <-- **¡Añade el ancho deseado en píxeles!**  
                                                height={50} // <-- **¡Añade el alto deseado en píxeles!**
                                                className="w-full h-full object-cover" /> : <UserCircle size={80} className="text-gray-400" />}
                                            </div>
                                            <label htmlFor="profileImageInput" className="cursor-pointer bg-indigo-50 text-indigo-700 font-semibold py-2 px-4 border border-indigo-200 rounded-lg hover:bg-indigo-100 text-sm">Cambiar Imagen</label>
                                            <input id="profileImageInput" type="file" accept="image/*" onChange={handleImageChange} className="hidden" />
                                        </div>
                                    </div>
                                    <div className="lg:col-span-2 p-6 border rounded-xl bg-white shadow-sm">
                                        <h3 className="text-lg font-semibold text-gray-900 flex items-center mb-4"><UserCircle size={20} className="mr-2 text-indigo-600"/>Datos Personales</h3>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                            <div><label htmlFor="nombres" className="block text-sm font-medium text-gray-900">Nombres</label><input id="nombres" name="nombres" value={formData.nombres || ''} onChange={handleChange} required className="text-gray-900 mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md"/></div>
                                            <div><label htmlFor="apellidos" className="block text-sm font-medium text-gray-900">Apellidos</label><input id="apellidos" name="apellidos" value={formData.apellidos || ''} onChange={handleChange} required className="text-gray-900 mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md"/></div>
                                            <div><label htmlFor="rut" className="block text-sm font-medium text-gray-900">RUT</label><input id="rut" name="rut" value={formData.rut || ''} onChange={handleChange} required className={`text-gray-900 mt-1 block w-full px-3 py-2 border rounded-md ${rutError ? 'border-red-500' : 'border-gray-300'}`}/>{rutError && <p className="text-red-500 text-xs mt-1">{rutError}</p>}</div>
                                            <div><label htmlFor="fecha_nacimiento" className="block text-sm font-medium text-gray-900">Fecha Nacimiento</label><input id="fecha_nacimiento" type="date" name="fecha_nacimiento" value={formData.fecha_nacimiento || ''} onChange={handleChange} className="text-gray-900 mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md"/></div>
                                            <div><label htmlFor="region" className="block text-sm font-medium text-gray-900">Región</label><select id="region" name="region" value={formData.region || ''} onChange={handleChange} className="text-gray-900 mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md"><option value="">Seleccione</option>{uniqueRegions.map(r => <option key={r} value={r}>{r}</option>)}</select></div>
                                            <div><label htmlFor="comuna" className="block text-sm font-medium text-gray-900">Comuna</label><select id="comuna" name="comuna" value={formData.comuna || ''} onChange={handleChange} disabled={!formData.region} className="text-gray-900 mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md disabled:bg-gray-200"><option value="">Seleccione</option>{availableComunas.map(c => <option key={c} value={c}>{c}</option>)}</select></div>
                                        </div>
                                    </div>
                                </div>
                                <hr className="my-6 border-gray-200 mt-2.5 mb-2.5" />
                                <div className="p-6 border rounded-xl bg-white shadow-sm">
                                    <h3 className="text-lg font-semibold text-gray-900 flex items-center mb-4"><Briefcase size={20} className="mr-3 text-indigo-600"/>Datos Digi</h3>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                                        <div><label htmlFor="correo" className="block text-sm font-medium text-gray-900">Correo</label><input id="correo" type="email" name="correo" value={formData.correo || ''} onChange={handleChange} required className="text-gray-900 mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md"/></div>
                                        <div>
                                            <label htmlFor="password" className="block text-sm font-medium text-gray-900">Contraseña {formMode === 'edit' && '(no cambiar)'}</label>
                                            <input
                                                type="password"
                                                id="password"
                                                name="password"
                                                value={formData.password} // Controlled by formData.password
                                                onChange={handleChange}
                                                required={formMode === 'create'} // Required only for create mode
                                                autoComplete="new-password" // Hint to browser not to autofill
                                                className="text-gray-900 mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md"
                                            />
                                        </div>
                                        <div><label htmlFor="fecha_ingreso" className="block text-sm font-medium text-gray-900">Fecha Ingreso</label><input type="date" id="fecha_ingreso" name="fecha_ingreso" value={formData.fecha_ingreso || ''} onChange={handleChange} className="text-gray-900 mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md"/></div>
                                        <div><label htmlFor="cargo_id" className="block text-sm font-medium text-gray-900">Cargo</label><select id="cargo_id" name="cargo_id" value={formData.cargo_id || ''} onChange={handleChange} required className="text-gray-900 mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md"><option value="">Seleccione</option>{cargos.map(item => <option key={item.id} value={item.id}>{item.nombre}</option>)}</select></div>
                                        <div><label htmlFor="perfil_acceso_id" className="block text-sm font-medium text-gray-900">Perfil Acceso</label><select id="perfil_acceso_id" name="perfil_acceso_id" value={formData.perfil_acceso_id || ''} onChange={handleChange} required className="text-gray-900 mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md"><option value="">Seleccione</option>{perfilAccesos.map(item => <option key={item.id} value={item.id}>{item.nombre}</option>)}</select></div>
                                        <div><label htmlFor="equipo_ce_id" className="block text-sm font-medium text-gray-900">Equipo CE</label><select id="equipo_ce_id" name="equipo_ce_id" value={formData.equipo_ce_id || ''} onChange={handleChange} className="text-gray-900 mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md"><option value="">No aplica</option>{filteredEquiposCe.map(item => <option key={item.id} value={item.id}>{item.nombre}</option>)}</select></div>
                                        <div><label htmlFor="grupo_digi_id" className="block text-sm font-medium text-gray-900">Grupo Digi</label><select id="grupo_digi_id" name="grupo_digi_id" value={formData.grupo_digi_id || ''} onChange={handleChange} className="text-gray-900 mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md"><option value="">No aplica</option>{gruposDigi.map(item => <option key={item.id} value={item.id}>{item.nombre}</option>)}</select></div>
                                        <div><label htmlFor="kam_id" className="block text-sm font-medium text-gray-900">KAM</label><select id="kam_id" name="kam_id" value={formData.kam_id || ''} onChange={handleChange} className="text-gray-900 mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md"><option value="">No aplica</option>{kams.map(item => <option key={item.id} value={item.id}>{item.nombre}</option>)}</select></div>
                                        <div><label htmlFor="supervisor_directo_id" className="block text-sm font-medium text-gray-900">Supervisor</label><select id="supervisor_directo_id" name="supervisor_directo_id" value={formData.supervisor_directo_id || ''} onChange={handleChange} className="text-gray-900 mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md"><option value="">No aplica</option>{supervisoresFiltrados.filter(s => s.user_id !== formData.userId).map(item => <option key={item.user_id} value={item.user_id}>{item.nombres} {item.apellidos}</option>)}</select></div>
                                        <div><label htmlFor="jefe_zona_id" className="block text-sm font-medium text-gray-900">Jefe de Zona</label><select id="jefe_zona_id" name="jefe_zona_id" value={formData.jefe_zona_id || ''} onChange={handleChange} className="text-gray-900 mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md"><option value="">No aplica</option>{jefesZonaFiltrados.filter(s => s.user_id !== formData.userId).map(item => <option key={item.user_id} value={item.user_id}>{item.nombres} {item.apellidos}</option>)}</select></div>
                                    </div>
                                </div>
                                <div className="flex justify-between items-center mt-4 pt-4 border-t">
                                    <label className="flex items-center"><input type="checkbox" name="user_estado" checked={formData.user_estado} onChange={handleChange} id="user_estado" className="h-5 w-5 text-indigo-600 rounded focus:ring-indigo-500"/><span className="ml-3 text-sm font-medium text-gray-900">Usuario Activo</span></label>
                                    <div className="flex space-x-4"><button type="button" onClick={handleCloseModal} className="bg-gray-200 text-gray-800 font-bold py-2 px-5 rounded-lg hover:bg-gray-300">Cancelar</button><button type="submit" className="bg-indigo-600 text-white font-bold py-2 px-5 rounded-lg hover:bg-indigo-700">Guardar Cambios</button></div>
                                </div>
                            </form>
                        </div>
                    </div>
                )}

                {isPasswordModalOpen && (
                    <div className="fixed inset-0 bg-black/75 flex justify-center items-center z-50 p-4">
                        <div className="bg-white p-8 rounded-xl shadow-2xl max-w-md w-full relative">
                            <button onClick={handleClosePasswordModal} className="absolute top-4 right-4 text-gray-400 hover:text-gray-600"><X size={24} /></button>
                            <h2 className="text-2xl font-bold mb-6 text-gray-900 text-center">Actualizar Contraseña</h2>
                            <form onSubmit={handlePasswordUpdate} className="grid grid-cols-1 gap-4">
                                <div><label htmlFor="newPassword" className="block text-gray-900 text-sm font-semibold mb-2">Nueva Contraseña:</label><input type="password" id="newPassword" name="newPassword" value={passwordFormData.newPassword} onChange={handlePasswordChange} required className="text-gray-900 shadow-sm border rounded-lg w-full py-2.5 px-4"/></div>
                                <div><label htmlFor="confirmPassword" className="block text-gray-900 text-sm font-semibold mb-2">Confirmar Contraseña:</label><input type="password" id="confirmPassword" name="confirmPassword" value={passwordFormData.confirmPassword} onChange={handlePasswordChange} required className="text-gray-900 shadow-sm border rounded-lg w-full py-2.5 px-4"/></div>
                                <div className="flex justify-end space-x-4 mt-6"><button type="button" onClick={handleClosePasswordModal} className="bg-gray-300 text-gray-800 font-bold py-2.5 px-5 rounded-lg">Cancelar</button><button type="submit" className="bg-purple-600 hover:bg-purple-700 text-white font-bold py-2.5 px-5 rounded-lg">Actualizar</button></div>
                            </form>
                        </div>
                    </div>
                )}

                {isHistoryModalOpen && (
                    <div className="fixed inset-0 bg-black/75 flex justify-center items-center z-50 p-4">
                        <div className="bg-white p-8 rounded-xl shadow-2xl max-w-3xl w-full max-h-[90vh] flex flex-col relative">
                            <button onClick={handleCloseHistoryModal} className="absolute top-4 right-4 text-gray-500 hover:text-gray-800"><X size={24} /></button>
                            <h2 className="text-2xl font-bold mb-6 text-gray-900 text-center">Historial de {selectedUserNameForHistory}</h2>
                            <div className="flex flex-col sm:flex-row gap-4 mb-6">
                                <div className="flex-1"><label htmlFor="historyStartDate" className="block text-gray-900 text-sm font-semibold mb-2">Desde:</label><input type="date" id="historyStartDate" value={historyStartDate} onChange={(e) => setHistoryStartDate(e.target.value)} className="text-gray-900 shadow-sm border rounded-lg w-full py-2.5 px-4"/></div>
                                <div className="flex-1"><label htmlFor="historyEndDate" className="block text-gray-900 text-sm font-semibold mb-2">Hasta:</label><input type="date" id="historyEndDate" value={historyEndDate} onChange={(e) => setHistoryEndDate(e.target.value)} className="text-gray-900 shadow-sm border rounded-lg w-full py-2.5 px-4"/></div>
                                <button onClick={applyHistoryDateFilter} className="mt-auto bg-blue-600 hover:bg-blue-700 text-white font-bold py-2.5 px-5 rounded-lg">Buscar</button>
                            </div>
                            {historyLoading ? (<div className="text-center text-gray-700">Cargando...</div>) : historyError ? (<div className="bg-red-100 p-3 rounded-lg text-red-700">{historyError}</div>) : userLogs.length === 0 ? (<div className="text-center text-gray-700">No hay registros para este período.</div>) : (
                                <div className="overflow-y-auto flex-1 border border-gray-200 rounded-lg p-4 bg-gray-50">
                                    {userLogs.map((log) => {
                                        // Limpiar la descripción para que sea más legible
                                        let cleanedDescription = log.description || '';
                                        // Eliminar "(ID: X)" si existe
                                        cleanedDescription = cleanedDescription.replace(/\s*\(ID:\s*\d+\)/g, '');
                                        // Reemplazar "para correo [correo]" con "." si es un LOGIN_SUCCESS
                                        if (log.action_type === 'LOGIN_SUCCESS') {
                                            cleanedDescription = cleanedDescription.replace(/ para correo [^\s]+\.?$/, '.');
                                        }
                                        // Reemplazar "para usuario ID [id]" con "." si es un LOGOUT_SUCCESS
                                        if (log.action_type === 'LOGOUT_SUCCESS') {
                                            cleanedDescription = cleanedDescription.replace(/ para usuario ID \d+\.?$/, '.');
                                        }
                                        // Si el nombre del usuario que realizó la acción es el mismo que el usuario del historial,
                                        // eliminar "por [nombre_usuario]"
                                        if (log.user_name && log.user_name !== selectedUserNameForHistory) {
                                            const escapedUserName = log.user_name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                                            const byActorRegex = new RegExp(` por ${escapedUserName}\\.?$`);
                                            cleanedDescription = cleanedDescription.replace(byActorRegex, '.');
                                        }
                                        cleanedDescription = cleanedDescription.trim();
                                        // Asegurarse de que termine con un punto y no tenga puntos dobles
                                        if (cleanedDescription.endsWith('..')) cleanedDescription = cleanedDescription.slice(0, -1);
                                        if (cleanedDescription.length > 0 && !cleanedDescription.endsWith('.')) cleanedDescription += '.';

                                        return (
                                            <div key={log.id} className="mb-4 p-3 border rounded-lg bg-white shadow-sm">
                                                <p className="text-sm text-gray-700"><span className="font-semibold text-gray-800">Fecha:</span> {new Date(log.timestamp).toLocaleString()}</p>
                                                <p className="text-sm text-gray-700"><span className="font-semibold text-gray-800">Tipo:</span> {log.action_type}</p>
                                                <p className="text-sm text-gray-700"><span className="font-semibold text-gray-800">Módulo:</span> {log.module}</p>
                                                <p className="text-sm text-gray-800"><span className="font-semibold text-gray-800">Descripción:</span> {cleanedDescription}</p>
                                                {log.user_name && log.user_name !== selectedUserNameForHistory && (
                                                    <p className="text-xs text-gray-600 mt-1"><span className="font-semibold">Realizado por:</span> {log.user_name}</p>
                                                )}
                                                {log.ip_address && (
                                                    <p className="text-xs text-gray-600 mt-1"><span className="font-semibold">IP:</span> {log.ip_address}</p>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                            <div className="flex justify-end mt-6"><button type="button" onClick={handleCloseHistoryModal} className="bg-gray-300 hover:bg-gray-400 text-gray-800 font-bold py-2.5 px-5 rounded-lg">Cerrar</button></div>
                        </div>
                    </div>
                )}
            {/* </div> */}
        </AuthGuard>
    );
}

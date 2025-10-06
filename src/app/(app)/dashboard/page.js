'use client';
import { useState, useEffect } from 'react';
import axios from 'axios';
import { useRouter } from 'next/navigation';
import AuthGuard from '../../components/AuthGuard';
import { BarChart, Bar, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { Map } from 'lucide-react';

const SummaryCard = ({ title, value, description }) => (
  <div className="bg-white p-4 rounded-lg shadow-md">
    <h3 className="text-lg font-semibold text-gray-700">{title}</h3>
    <p className="text-3xl font-bold text-indigo-600">{value}</p>
    <p className="text-sm text-gray-500">{description}</p>
  </div>
);

// Componente de ejemplo para un gráfico de barras
const BasicBarChart = ({ data, xDataKey, barDataKey, title }) => {
  if (!data || data.length === 0) return <p>No hay datos para {title}.</p>;
  return (
    <div className="bg-white p-4 rounded-lg shadow-md h-96">
      <h3 className="text-lg font-semibold text-gray-700 mb-4">{title}</h3>
      <ResponsiveContainer width="100%" height="80%">
        <BarChart data={data} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
          <XAxis dataKey={xDataKey} />
          <YAxis />
          <Tooltip />
          <Legend />
          <Bar dataKey={barDataKey} fill="#8884d8" />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};

export default function DashboardPage() {
  const router = useRouter();
  const [data, setData] = useState({
    totalComercios: 0,
    comerciosActivos: 0,
    totalTrabajadores: 0,
    trabajadoresActivos: 0,
    totalUsuarios: 0,
    totalClientes: 0, // Nuevo
    totalPerfilesAcceso: 0, // Nuevo
    perfilesAccesoActivos: 0, // Nuevo
    totalCargos: 0, // Nuevo
    totalEquiposCE: 0, // Nuevo
    actividadesRecientes: [], // Para el log de actividades
    cargosDataForChart: [], // Para gráfico de cargos
    perfilesAccesoDataForChart: [], // Para gráfico de perfiles de acceso
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        const [
          comerciosRes,
          trabajadoresRes,
          usuariosRes,
          clientesRes, // Nueva API
          perfilesAccesoRes, // Nueva API
          equiposCERes, // Nueva API
          actividadRes, // Nueva API
          cargosRes // Nueva API
        ] = await Promise.all([
          axios.get('/api/clientes/comercios'),
          axios.get('/api/edificios/trabajadores'),
          axios.get('/api/admin/usuarios'),
          axios.get('/api/clientes/clientes'), // Nueva
          axios.get('/api/admin/perfiles-acceso'), // Nueva
          axios.get('/api/admin/equipos-ce'), // Nueva
          axios.get('/api/admin/actividad'), // Nueva
          axios.get('/api/admin/cargos') // Nueva
        ]);

        // Procesamiento de datos para Summary Cards
        const totalComercios = comerciosRes.data.length;
        const comerciosActivos = comerciosRes.data.filter(c => c.estado).length;
        const totalTrabajadores = trabajadoresRes.data.length;
        const trabajadoresActivos = trabajadoresRes.data.filter(c => c.estado).length;
        const totalUsuarios = usuariosRes.data.length;
        const totalClientes = clientesRes.data.length;
        const totalPerfilesAcceso = perfilesAccesoRes.data.length;
        const perfilesAccesoActivos = perfilesAccesoRes.data.filter(p => p.estado).length;
        const totalCargos = cargosRes.data.length;
        const totalEquiposCE = equiposCERes.data.length;

        // Preparar datos para gráficos
        const cargosChartData = cargosRes.data.map(cargo => ({
          name: cargo.nombre,
          'Usuarios Asignados': cargo.user_count
        }));

        const perfilesAccesoChartData = perfilesAccesoRes.data.map(perfil => ({
          name: perfil.nombre,
          'Permisos Asignados': perfil.assigned_permissions_count
        }));

        setData({
          totalComercios,
          comerciosActivos,
          totalTrabajadores,
          trabajadoresActivos,
          totalUsuarios,
          totalClientes,
          totalPerfilesAcceso,
          perfilesAccesoActivos,
          totalCargos,
          totalEquiposCE,
          actividadesRecientes: actividadRes.data, // Las 100 actividades más recientes
          cargosDataForChart: cargosChartData,
          perfilesAccesoDataForChart: perfilesAccesoChartData,
        });

      } catch (error) {
        console.error('Error fetching dashboard data:', error);
        // Puedes mostrar un mensaje al usuario aquí
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  if (loading) return <p>Cargando dashboard...</p>;

  return (
    <AuthGuard requiredPermissionCode="DASHBOARD_ACCESS">
      <div className="p-6">
        <h1 className="text-2xl font-bold mb-6 text-gray-700">Resumen del Sistema</h1>

        {/* Botón de Acceso al Mapa Inteligente */}
        <div className="mb-6">
          <button
            onClick={() => router.push('/dashboard/mapa')}
            className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 px-6 rounded-lg shadow-lg transition duration-300 flex items-center gap-3"
          >
            <Map size={24} />
            Acceder al Mapa Inteligente
          </button>
        </div>

        {/* Sección de Tarjetas de Resumen */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 mb-8">
          <SummaryCard title="Total Comercios" value={data.totalComercios} description="Registrados en el sistema" />
          <SummaryCard title="Comercios Activos" value={data.comerciosActivos} description="Comercios con estado 'Activo'" />
          <SummaryCard title="Total Trabajadores" value={data.totalTrabajadores} description="Registrados en el sistema" />
            <SummaryCard title="Trabajadores Activos" value={data.trabajadoresActivos} description="Trabajadores con estado 'Activo'" />
          <SummaryCard title="Total Clientes" value={data.totalClientes} description="Clientes registrados" />
          <SummaryCard title="Total Usuarios" value={data.totalUsuarios} description="Usuarios con acceso al sistema" />
          <SummaryCard title="Perfiles de Acceso" value={data.totalPerfilesAcceso} description="Perfiles de acceso definidos" />
          <SummaryCard title="Cargos Definidos" value={data.totalCargos} description="Cargos en la organización" />
          <SummaryCard title="Equipos CE" value={data.totalEquiposCE} description="Equipos Centrales definidos" />
        </div>

        {/* Sección de Gráficos */}
        <h2 className="text-xl font-bold mb-4 mt-8">Estadísticas Clave</h2>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
          <BasicBarChart
            data={data.cargosDataForChart}
            xDataKey="name"
            barDataKey="Usuarios Asignados"
            title="Usuarios por Cargo"
          />
          <BasicBarChart
            data={data.perfilesAccesoDataForChart}
            xDataKey="name"
            barDataKey="Permisos Asignados"
            title="Permisos por Perfil de Acceso"
          />
          {/* Aquí podrías añadir más gráficos, por ejemplo:
          * `Clientes por Región` (necesitarías una API que agrupe clientes por región)
          * `Actividad por Tipo` (agregando RegistroActividades por tipo de acción)
          */}
        </div>

        {/* Sección de Actividad Reciente */}
        <h2 className="text-xl font-bold mb-4 mt-8">Actividad Reciente del Sistema</h2>
        <div className="bg-white p-4 rounded-lg shadow-md">
          <ul className="divide-y divide-gray-200">
            {data.actividadesRecientes.length > 0 ? (
              data.actividadesRecientes.slice(0, 10).map((activity, index) => ( // Muestra solo las últimas 10
                <li key={index} className="py-2 text-sm text-gray-700">
                  <span className="font-semibold">{activity.timestamp ? new Date(activity.timestamp).toLocaleString() : 'N/A'}</span> -{' '}
                  <span className="font-medium text-indigo-600">{activity.user_name || 'Sistema'}</span>:{' '}
                  {activity.description} ({activity.module} - {activity.action_type})
                </li>
              ))
            ) : (
              <li className="py-2 text-sm text-gray-500">No hay actividades recientes.</li>
            )}
          </ul>
          {data.actividadesRecientes.length > 10 && (
            <p className="mt-4 text-right text-sm">
              <a href="/admin/actividad" className="text-indigo-600 hover:underline">Ver todas las actividades...</a>
            </p>
          )}
        </div>
      </div>
    </AuthGuard>
  );
}
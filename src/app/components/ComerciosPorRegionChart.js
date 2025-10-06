// src/components/ComerciosPorRegionChart.js (ejemplo)
import { BarChart, Bar, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer } from 'recharts';

const ComerciosPorRegionChart = ({ data }) => {
  // Data debería ser un array como: [{ name: 'Región Metropolitana', count: 120 }, { name: 'Valparaíso', count: 50 }]
  return (
    <ResponsiveContainer width="100%" height={300}>
      <BarChart data={data}>
        <XAxis dataKey="name" />
        <YAxis />
        <Tooltip />
        <Legend />
        <Bar dataKey="count" fill="#8884d8" name="Número de Comercios" />
      </BarChart>
    </ResponsiveContainer>
  );
};

export default ComerciosPorRegionChart;
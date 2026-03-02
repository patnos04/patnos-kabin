
import React from 'react';
import { LineChart, Line, XAxis, YAxis, ResponsiveContainer, Tooltip } from 'recharts';
import { PPGDataPoint } from '../types';

interface PulseChartProps {
  data: PPGDataPoint[];
}

const PulseChart: React.FC<PulseChartProps> = ({ data }) => {
  // Keep only the last 100 points for better real-time performance
  const displayData = data.slice(-100);

  return (
    <div className="w-full h-32 md:h-48 bg-slate-900/50 rounded-xl border border-white/5 p-2 md:p-4">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={displayData}>
          <XAxis dataKey="time" hide />
          <YAxis hide domain={['auto', 'auto']} />
          <Tooltip 
            contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #1e293b', borderRadius: '8px', fontSize: '10px' }}
            itemStyle={{ color: '#f43f5e' }}
            labelStyle={{ display: 'none' }}
          />
          <Line 
            type="monotone" 
            dataKey="intensity" 
            stroke="#f43f5e" 
            strokeWidth={2} 
            dot={false}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
};

export default PulseChart;

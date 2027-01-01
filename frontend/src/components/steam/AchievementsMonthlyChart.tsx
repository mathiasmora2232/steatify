'use client';

import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

function fmtMonth(ym: string): string {
  const [y, m] = ym.split('-').map(Number);
  return new Date(y, m - 1).toLocaleDateString('es', { month: 'short', year: '2-digit' });
}

export default function AchievementsMonthlyChart({ data }: { data: { month: string; count: number }[] }) {
  return (
    <div className="h-52 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data.slice(-24)}>
          <XAxis
            dataKey="month"
            tickFormatter={fmtMonth}
            tick={{ fill: '#8b8f9c', fontSize: 10 }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis tick={{ fill: '#8b8f9c', fontSize: 10 }} axisLine={false} tickLine={false} width={32} />
          <Tooltip
            cursor={{ fill: 'rgba(255,255,255,0.04)' }}
            contentStyle={{
              background: '#141720',
              border: '1px solid #262b38',
              borderRadius: 12,
              fontSize: 12,
            }}
            labelFormatter={(label) => fmtMonth(String(label))}
            formatter={(value: unknown) => [`${String(value)} logros`, 'Desbloqueados']}
          />
          <Bar dataKey="count" fill="#f59e0b" radius={[6, 6, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

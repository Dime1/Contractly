'use client';

import { BarChart3, TrendingUp, DollarSign, FileText, Clock, Download } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';

const contractsByCategory = [
  { name: 'Commercial', value: 8 },
  { name: 'Conf. & IP', value: 4 },
  { name: 'Employment', value: 3 },
  { name: 'Property', value: 2 },
  { name: 'Corporate', value: 2 },
  { name: 'Finance', value: 1 },
  { name: 'Dispute', value: 0 },
];

const contractsByStatus = [
  { name: 'Active', value: 10, color: '#10b981' },
  { name: 'Expiring', value: 2, color: '#f59e0b' },
  { name: 'Pending', value: 2, color: '#3b82f6' },
  { name: 'Draft', value: 2, color: '#9ca3af' },
  { name: 'Renewed', value: 1, color: '#14b8a6' },
  { name: 'Expired', value: 1, color: '#ef4444' },
];

const monthlyData = [
  { month: 'Jan', created: 3, expired: 1, renewed: 2 },
  { month: 'Feb', created: 2, expired: 0, renewed: 1 },
  { month: 'Mar', created: 4, expired: 2, renewed: 3 },
  { month: 'Apr', created: 1, expired: 1, renewed: 0 },
  { month: 'May', created: 5, expired: 0, renewed: 2 },
  { month: 'Jun', created: 2, expired: 1, renewed: 1 },
];

const valueByOwner = [
  { name: 'Sarah Chen', value: 768000 },
  { name: 'James Morrison', value: 525000 },
  { name: 'Emily Rodriguez', value: 145000 },
  { name: 'Michael Thompson', value: 162000 },
  { name: 'Lisa Park', value: 42000 },
];

export function Reports() {
  const summaryStats = [
    { label: 'Total Contracts', value: '18', sub: 'All time', icon: FileText, color: 'text-indigo-600', bg: 'bg-indigo-50' },
    { label: 'Total Value Managed', value: '£1.64M', sub: 'Annualised', icon: DollarSign, color: 'text-emerald-600', bg: 'bg-emerald-50' },
    { label: 'Avg Contract Value', value: '£91k', sub: 'Per contract', icon: TrendingUp, color: 'text-blue-600', bg: 'bg-blue-50' },
    { label: 'Avg Contract Duration', value: '2.3 yrs', sub: 'Active contracts', icon: Clock, color: 'text-amber-600', bg: 'bg-amber-50' },
  ];

  return (
    <div className="p-6 space-y-6 max-w-5xl">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-gray-900" style={{ fontSize: '20px', fontWeight: 700 }}>Reports & Analytics</h2>
          <p className="text-gray-500 mt-0.5" style={{ fontSize: '13.5px' }}>Contract portfolio insights and performance metrics.</p>
        </div>
        <button className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 transition-colors" style={{ fontSize: '13px', fontWeight: 500 }}>
          <Download className="w-4 h-4" />
          Export Report
        </button>
      </div>

      {/* Summary stats */}
      <div className="grid grid-cols-4 gap-4">
        {summaryStats.map(stat => {
          const Icon = stat.icon;
          return (
            <div key={stat.label} className="bg-white rounded-xl border border-gray-200 p-4" style={{ boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
              <div className={`w-9 h-9 rounded-lg ${stat.bg} flex items-center justify-center mb-3`}>
                <Icon className={`w-4.5 h-4.5 ${stat.color}`} style={{ width: '18px', height: '18px' }} />
              </div>
              <div className="text-gray-900" style={{ fontSize: '24px', fontWeight: 700 }}>{stat.value}</div>
              <div className="text-gray-500" style={{ fontSize: '12.5px', fontWeight: 500 }}>{stat.label}</div>
              <div className="text-gray-400" style={{ fontSize: '11.5px' }}>{stat.sub}</div>
            </div>
          );
        })}
      </div>

      {/* Charts row */}
      <div className="grid grid-cols-2 gap-4">
        {/* Monthly activity chart */}
        <div className="bg-white rounded-xl border border-gray-200 p-5" style={{ boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
          <h3 className="text-gray-900 mb-4" style={{ fontSize: '14px', fontWeight: 600 }}>Monthly Contract Activity</h3>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart id="monthly-activity-chart" data={monthlyData} barCategoryGap="20%">
              <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
              <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#9ca3af' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: '#9ca3af' }} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={{ fontSize: '12px', borderRadius: '8px', border: '1px solid #e5e7eb', boxShadow: '0 4px 12px rgba(0,0,0,0.06)' }} />
              <Bar key="bar-created" dataKey="created" fill="#6366f1" radius={[3, 3, 0, 0]} name="Created" />
              <Bar key="bar-renewed" dataKey="renewed" fill="#10b981" radius={[3, 3, 0, 0]} name="Renewed" />
              <Bar key="bar-expired" dataKey="expired" fill="#f59e0b" radius={[3, 3, 0, 0]} name="Expired" />
            </BarChart>
          </ResponsiveContainer>
          <div className="flex items-center gap-4 mt-2 justify-center">
            {[{color: '#6366f1', label: 'Created'}, {color: '#10b981', label: 'Renewed'}, {color: '#f59e0b', label: 'Expired'}].map(item => (
              <div key={item.label} className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: item.color }}></span>
                <span className="text-gray-500" style={{ fontSize: '11.5px' }}>{item.label}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Status distribution pie */}
        <div className="bg-white rounded-xl border border-gray-200 p-5" style={{ boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
          <h3 className="text-gray-900 mb-4" style={{ fontSize: '14px', fontWeight: 600 }}>Contract Status Distribution</h3>
          <div className="flex items-center gap-4">
            <PieChart width={160} height={160}>
              <Pie data={contractsByStatus} cx="50%" cy="50%" innerRadius={45} outerRadius={70} dataKey="value" strokeWidth={0}>
                {contractsByStatus.map((entry) => (
                  <Cell key={entry.name} fill={entry.color} />
                ))}
              </Pie>
            </PieChart>
            <div className="flex-1 space-y-2">
              {contractsByStatus.map(item => (
                <div key={item.name} className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: item.color }}></span>
                    <span className="text-gray-600" style={{ fontSize: '12.5px' }}>{item.name}</span>
                  </div>
                  <span className="text-gray-800" style={{ fontSize: '12.5px', fontWeight: 600 }}>{item.value}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Category and owner breakdown */}
      <div className="grid grid-cols-2 gap-4">
        <div className="bg-white rounded-xl border border-gray-200 p-5" style={{ boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
          <h3 className="text-gray-900 mb-4" style={{ fontSize: '14px', fontWeight: 600 }}>Contracts by Category</h3>
          <div className="space-y-2.5">
            {contractsByCategory.map(item => (
              <div key={item.name}>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-gray-600" style={{ fontSize: '12.5px' }}>{item.name}</span>
                  <span className="text-gray-800" style={{ fontSize: '12.5px', fontWeight: 600 }}>{item.value}</span>
                </div>
                <div className="w-full h-1.5 bg-gray-100 rounded-full overflow-hidden">
                  <div className="h-full bg-indigo-500 rounded-full" style={{ width: `${(item.value / 8) * 100}%` }}></div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 p-5" style={{ boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
          <h3 className="text-gray-900 mb-4" style={{ fontSize: '14px', fontWeight: 600 }}>Contract Value by Owner</h3>
          <div className="space-y-2.5">
            {valueByOwner.map(item => {
              const maxVal = Math.max(...valueByOwner.map(v => v.value));
              return (
                <div key={item.name}>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-gray-600" style={{ fontSize: '12.5px' }}>{item.name}</span>
                    <span className="text-gray-800" style={{ fontSize: '12.5px', fontWeight: 600 }}>£{(item.value / 1000).toFixed(0)}k</span>
                  </div>
                  <div className="w-full h-1.5 bg-gray-100 rounded-full overflow-hidden">
                    <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${(item.value / maxVal) * 100}%` }}></div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

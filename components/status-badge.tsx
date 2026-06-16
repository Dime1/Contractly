import { ContractStatus, statusConfig } from '@/lib/mock-data';

interface StatusBadgeProps {
  status: ContractStatus;
  size?: 'sm' | 'md';
}

export function StatusBadge({ status, size = 'md' }: StatusBadgeProps) {
  const config = statusConfig[status];
  const sizeClasses = size === 'sm' ? 'px-1.5 py-0.5' : 'px-2 py-0.5';
  const fontSize = size === 'sm' ? '10.5px' : '11.5px';

  return (
    <span
      className={`inline-flex items-center rounded-md border ${config.bg} ${config.text} ${config.border} ${sizeClasses} font-medium whitespace-nowrap`}
      style={{ fontSize }}
    >
      <span className={`w-1.5 h-1.5 rounded-full mr-1.5 flex-shrink-0 ${
        status === 'active'            ? 'bg-emerald-500' :
        status === 'expiring_soon'     ? 'bg-amber-500' :
        status === 'pending_signature' ? 'bg-blue-500' :
        status === 'draft'             ? 'bg-gray-400' :
        status === 'expired' || status === 'terminated' ? 'bg-red-400' :
        status === 'renewed'           ? 'bg-teal-500' :
        status === 'superseded'        ? 'bg-slate-400' :
        'bg-slate-400'
      }`} />
      {config.label}
    </span>
  );
}

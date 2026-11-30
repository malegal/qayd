import React from 'react';
import { AlertTriangle, AlertCircle, CheckCircle2, Clock, Info } from 'lucide-react';

export type BadgeVariant = 'warning' | 'danger' | 'success' | 'info' | 'neutral';

interface BadgeProps {
  variant: BadgeVariant;
  children: React.ReactNode;
  icon?: boolean;
  filled?: boolean;
  className?: string;
}

export const Badge: React.FC<BadgeProps> = ({
  variant,
  children,
  icon = true,
  filled = false,
  className = '',
}) => {
  // Styles compliant with Qayd Design System rules:
  // Warning: --warning-text: #C2410C, --warning-bg: #FFF7ED, --warning-fill: #9A3412
  // Danger: --danger-text: #A6403A, --danger-bg: #FEF2F2, --danger-fill: #A6403A
  // Success: --success: #17734E, #F0FDF4
  // Info: --info: #2C5C8F, #F0F7FF

  let baseClasses = 'inline-flex items-center gap-1.5 px-2 py-0.5 text-xs font-medium rounded transition-colors whitespace-nowrap';
  let colorClasses = '';

  switch (variant) {
    case 'warning':
      colorClasses = filled
        ? 'bg-[#9A3412] text-white'
        : 'bg-[#FFF7ED] text-[#C2410C] border border-[#FFEDD5]';
      break;
    case 'danger':
      colorClasses = filled
        ? 'bg-[#A6403A] text-white'
        : 'bg-[#FEF2F2] text-[#A6403A] border border-[#FEE2E2]';
      break;
    case 'success':
      colorClasses = filled
        ? 'bg-[#17734E] text-white'
        : 'bg-[#F0FDF4] text-[#17734E] border border-[#DCFCE7]';
      break;
    case 'info':
      colorClasses = filled
        ? 'bg-[#2C5C8F] text-white'
        : 'bg-[#F0F7FF] text-[#2C5C8F] border border-[#E0F2FE]';
      break;
    case 'neutral':
    default:
      colorClasses = 'bg-[#F3EFE6] text-[#5A6472] border border-[#E5E1D8]';
      break;
  }

  const renderIcon = () => {
    if (!icon) return null;
    const iconSize = 13;
    switch (variant) {
      case 'warning':
        // Mandatory ⚠ icon per design rule 3
        return <AlertTriangle size={iconSize} className="shrink-0 text-current" aria-hidden="true" />;
      case 'danger':
        return <AlertCircle size={iconSize} className="shrink-0 text-current" aria-hidden="true" />;
      case 'success':
        return <CheckCircle2 size={iconSize} className="shrink-0 text-current" aria-hidden="true" />;
      case 'info':
        return <Info size={iconSize} className="shrink-0 text-current" aria-hidden="true" />;
      case 'neutral':
        return <Clock size={iconSize} className="shrink-0 text-current" aria-hidden="true" />;
    }
  };

  return (
    <span className={`${baseClasses} ${colorClasses} ${className}`}>
      {renderIcon()}
      <span>{children}</span>
    </span>
  );
};

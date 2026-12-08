import React from 'react';
import { tokens } from './tokens';

export interface ChildButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'warm' | 'calm';
  size?: 'normal' | 'large' | 'icon';
  fullWidth?: boolean;
  children: React.ReactNode;
  'aria-label': string; // 强制提供 aria-label，保障可访问性
}

export const ChildButton: React.FC<ChildButtonProps> = ({
  variant = 'primary',
  size = 'normal',
  fullWidth = false,
  className = '',
  children,
  'aria-label': ariaLabel,
  ...props
}) => {
  const baseStyles =
    'relative inline-flex items-center justify-center font-bold tracking-wide select-none cursor-pointer transition-all duration-200 motion-reduce:transition-none active:scale-95 motion-reduce:active:scale-100 disabled:opacity-50 disabled:pointer-events-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500';

  const sizeStyles = {
    normal: `${tokens.touchTarget.childMin} px-5 py-3.5 text-base sm:text-lg rounded-2xl`,
    large: `${tokens.touchTarget.childPrimaryAction} text-lg sm:text-xl rounded-2xl`,
    icon: `${tokens.touchTarget.childIconButton} rounded-2xl p-2`,
  }[size];

  const variantStyles = {
    primary:
      'bg-[#3A6D8C] hover:bg-[#2F5A74] text-[#FAF7F0] shadow-md hover:shadow-lg border-2 border-[#7FA3B9]/35',
    secondary:
      'bg-[#FAF7F0] hover:bg-[#F3EEE3] text-[#2A2622] border-2 border-[#CBBBA0]/80 shadow-sm hover:border-[#9A7B5C]',
    warm:
      'bg-[#C2813B] hover:bg-[#AA6F2F] text-[#FAF7F0] shadow-md hover:shadow-lg border-2 border-[#DFB989]/35',
    calm:
      'bg-[#3B6E4C] hover:bg-[#2E583C] text-[#FAF7F0] shadow-md hover:shadow-lg border-2 border-[#8EB296]/35',
  }[variant];

  const widthStyle = fullWidth ? 'w-full' : '';

  return (
    <button
      className={`${baseStyles} ${sizeStyles} ${variantStyles} ${widthStyle} ${className}`}
      aria-label={ariaLabel}
      {...props}
    >
      {children}
    </button>
  );
};

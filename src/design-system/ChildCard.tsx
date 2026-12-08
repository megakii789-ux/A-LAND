import React from 'react';
import { tokens } from './tokens';

export interface ChildCardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  interactive?: boolean;
  elevation?: 'flat' | 'raised';
}

export const ChildCard: React.FC<ChildCardProps> = ({
  children,
  interactive = false,
  elevation = 'raised',
  className = '',
  ...props
}) => {
  const base =
    'rounded-3xl qy-glass-wood transition-all duration-200 motion-reduce:transition-none';
  const shadow =
    elevation === 'raised' ? 'shadow-md border-[#CBBBA0]/80' : 'shadow-none border-[#CBBBA0]/45';
  const hover = interactive
    ? 'cursor-pointer hover:border-[#8E6F4E]/80 hover:shadow-lg hover:-translate-y-0.5 active:translate-y-0'
    : '';

  return (
    <div className={`${base} ${shadow} ${hover} p-5 sm:p-6 ${className}`} {...props}>
      {children}
    </div>
  );
};

import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

type FilterSectionProps = {
  title?: string;
  children: ReactNode;
  showDivider?: boolean;
  className?: string;
};

export const FilterSection = ({
  title,
  children,
  showDivider = true,
  className,
}: FilterSectionProps) => {
  return (
    <div className={cn('pt-0.5', className)}>
      {title && <p className='mb-1 text-sm leading-[21px] font-normal text-neutral-400'>{title}</p>}
      <div className='flex flex-col'>{children}</div>
      {showDivider && <div className='my-2 h-px w-full bg-[#EAEBEB99]' />}
    </div>
  );
};

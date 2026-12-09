import { cn } from '@/lib/utils';
import type { IconProps } from '@/types/index.t';

export const EditIcon = ({ className }: IconProps) => {
  return (
    <svg
      width={20}
      height={20}
      viewBox='0 0 20 20'
      fill='none'
      xmlns='http://www.w3.org/2000/svg'
      className={cn('', className)}
    >
      <g clipPath='url(#clip0_607_4700)'>
        <g clipPath='url(#clip1_607_4700)'>
          <path
            d='M15.2 6.83203L5.60522 16.4268C5.17935 16.8528 4.65424 17.1668 4.0769 17.3389L2.0603 17.9385L2.66089 15.9229C2.83295 15.3455 3.1469 14.8204 3.573 14.3945L13.1677 4.7998L15.2 6.83203ZM16.5623 2C16.8957 2 17.2176 2.11573 17.4734 2.3252L17.5789 2.4209C17.8483 2.69047 17.9998 3.05632 17.9998 3.4375C17.9997 3.81847 17.8481 4.18364 17.5789 4.45312L17.1443 4.88672L15.1121 2.85449L15.5457 2.4209C15.8152 2.15142 16.1811 2.00006 16.5623 2Z'
            fill='#151716'
            stroke='#1B1A1A'
            strokeWidth='1.5'
          />
        </g>
      </g>
      <defs>
        <clipPath id='clip0_607_4700'>
          <rect
            width={20}
            height={20}
            fill='white'
          />
        </clipPath>
        <clipPath id='clip1_607_4700'>
          <rect
            width={20}
            height={20}
            fill='white'
          />
        </clipPath>
      </defs>
    </svg>
  );
};

import { cn } from '@/lib/utils';

export default function InfoIcon({ className }: { className?: string }) {
  return (
    <svg
      width='20'
      height='20'
      viewBox='0 0 20 20'
      fill='none'
      xmlns='http://www.w3.org/2000/svg'
      className={cn('', className)}
    >
      <path
        d='M10 7.5V10.625M17.5 10C17.5 14.1422 14.1422 17.5 10 17.5C5.85787 17.5 2.5 14.1422 2.5 10C2.5 5.85787 5.85787 2.5 10 2.5C14.1422 2.5 17.5 5.85787 17.5 10ZM10 13.125H10.0062V13.1312H10V13.125Z'
        stroke='#1A1D28'
        strokeWidth='1.5'
        stroke-linecap='round'
        stroke-linejoin='round'
      />
    </svg>
  );
}

import type { IconProps } from './IconProps';

export default function CustomerIcon({ className }: IconProps) {
  return (
    <svg
      width='20'
      height='20'
      viewBox='0 0 20 20'
      fill='none'
      xmlns='http://www.w3.org/2000/svg'
      className={className}
    >
      <g clip-path='url(#clip0_4867_16382)'>
        <path
          d='M10 3.875C11.5416 3.87518 12.791 5.12531 12.791 6.66699C12.7908 8.20853 11.5415 9.45783 10 9.45801C8.45831 9.45801 7.20818 8.20864 7.20801 6.66699C7.20801 5.1252 8.45821 3.875 10 3.875Z'
          fill='#151716'
          stroke='#151716'
          stroke-width='1.5'
        />
        <path
          d='M10.0003 11.25C6.08366 11.25 2.91699 13.5333 2.91699 16.6667C2.91699 16.9982 3.04869 17.3161 3.28311 17.5505C3.51753 17.785 3.83547 17.9167 4.16699 17.9167H15.8337C16.1652 17.9167 16.4831 17.785 16.7175 17.5505C16.952 17.3161 17.0837 16.9982 17.0837 16.6667C17.0837 13.5333 13.917 11.25 10.0003 11.25Z'
          fill='#151716'
        />
      </g>
      <defs>
        <clipPath id='clip0_4867_16382'>
          <rect
            width='20'
            height='20'
            fill='white'
          />
        </clipPath>
      </defs>
    </svg>
  );
}

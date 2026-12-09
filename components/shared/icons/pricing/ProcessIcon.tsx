import type { IconProps } from './IconProps';

export default function ProcessIcon({ className }: IconProps) {
  return (
    <svg
      className={className}
      width='28'
      height='28'
      viewBox='0 0 28 28'
      fill='none'
      xmlns='http://www.w3.org/2000/svg'
    >
      <path
        d='M1.59961 13.5996C1.59961 10.417 2.86389 7.36476 5.11433 5.11433C7.36476 2.86389 10.417 1.59961 13.5996 1.59961C16.9543 1.61223 20.1743 2.92124 22.5863 5.25294L25.5996 8.26628M18.9329 8.26628H25.5996V1.59961M25.5996 13.5996C25.5996 16.7822 24.3353 19.8345 22.0849 22.0849C19.8345 24.3353 16.7822 25.5996 13.5996 25.5996C10.2449 25.587 7.0249 24.278 4.61294 21.9463L1.59961 18.9329M1.59961 25.5996V18.9329H8.26628'
        stroke='#0D3B2E'
        stroke-width='3.2'
        stroke-linecap='round'
      />
    </svg>
  );
}

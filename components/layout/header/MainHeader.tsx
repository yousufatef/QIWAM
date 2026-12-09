import { Button } from '@/components/ui/button';
import { SidebarTrigger } from '@/components/ui/sidebar';
import { Loader2 } from 'lucide-react';

interface MainHeaderProps {
  title: string;
  subtitle?: string;
  primaryLabel?: string;
  primaryIcon?: React.ReactNode;
  onBack?: () => void;
  secondaryLabel?: string;
  onPrimaryClick?: () => void;
  onSecondaryClick?: () => void;
  showPrimaryButton?: boolean;
  showSecondaryButton?: boolean;
  isPrimaryLoading?: boolean;
  isPrimaryDisabled?: boolean;
  isSecondaryLoading?: boolean;
}

export default function MainHeader({
  title,
  subtitle,
  primaryLabel = 'Add New',
  primaryIcon,
  secondaryLabel = 'Export',
  onPrimaryClick,
  onSecondaryClick,
  onBack,
  showPrimaryButton = false,
  showSecondaryButton = false,
  isPrimaryLoading = false,
  isPrimaryDisabled = false,
  isSecondaryLoading = false,
}: MainHeaderProps) {
  return (
    <div className='flex items-start justify-between gap-4 border-b border-neutral-50 px-4 pb-6 md:px-6'>
      <div className='flex min-w-0 items-start gap-3'>
        <SidebarTrigger className='mt-0.5 shrink-0 md:hidden' />
        {onBack && (
          <button
            type='button'
            onClick={onBack}
            className='mt-1 shrink-0 cursor-pointer'
          >
            <div className='rtl:rotate-180'>
              <svg
                width={20}
                height={20}
                viewBox='0 0 20 20'
                fill='none'
                xmlns='http://www.w3.org/2000/svg'
              >
                <g clipPath='url(#clip0_152_2442)'>
                  <path
                    d='M13.125 16.25L6.875 10L13.125 3.75'
                    stroke='#1A1D28'
                    strokeWidth='1.25'
                    strokeLinecap='round'
                    strokeLinejoin='round'
                  />
                </g>
                <defs>
                  <clipPath id='clip0_152_2442'>
                    <rect
                      width={20}
                      height={20}
                      fill='white'
                    />
                  </clipPath>
                </defs>
              </svg>
            </div>
          </button>
        )}
        <div className='min-w-0'>
          <h1 className='type-heading-sm'>{title}</h1>

          {subtitle && <p className='type-body-md mt-2 text-neutral-400'>{subtitle}</p>}
        </div>
      </div>

      {(showPrimaryButton || showSecondaryButton) && (
        <div className='flex flex-wrap items-center gap-3'>
          {showSecondaryButton && (
            <Button
              type='button'
              variant='outline'
              onClick={onSecondaryClick}
              className='type-body-md! border-primary-500 min-h-12 w-fit bg-transparent px-4 py-3.5 text-neutral-700 hover:bg-neutral-100 disabled:pointer-events-none disabled:opacity-50'
            >
              {isSecondaryLoading ? <Loader2 /> : secondaryLabel}
            </Button>
          )}

          {showPrimaryButton && (
            <Button
              type='button'
              onClick={onPrimaryClick}
              disabled={isPrimaryLoading || isPrimaryDisabled}
              className='type-body-md! bg-primary-500 hover:bg-primary-600 focus:ring-primary-500 min-h-12 w-fit border-0 px-4 py-3.5 text-white focus:ring-2 focus:ring-offset-2 disabled:pointer-events-none disabled:opacity-50'
            >
              {isPrimaryLoading ? (
                <Loader2 />
              ) : (
                <>
                  {primaryIcon}
                  {primaryLabel}
                </>
              )}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
// Usage example:
{
  /* <MainHeader
    title="Audit Logs"
    subtitle="View system activity."
    primaryLabel="Add New"
    onPrimaryClick={() => console.log('Add new')}
    showSecondaryButton
    secondaryLabel="Export"
    onSecondaryClick={() => console.log('Export')}
/> */
}

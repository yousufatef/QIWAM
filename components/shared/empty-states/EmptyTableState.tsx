import { Link } from 'react-router-dom';
import NotFoundIcon from '@/components/shared/icons/NotFoundIcon';
import { Button } from '@/components/ui/button';

interface ButtonConfig {
  label: string;
  url: string;
}

interface EmptyTableStateProps {
  title: string;
  disc: string;
  className?: string;
  icon?: React.ReactNode;
  primaryButton?: ButtonConfig;
  secondaryButton?: ButtonConfig;
}

export default function EmptyTableState({
  title,
  disc,
  className,
  icon = <NotFoundIcon className='mb-1' />,
  primaryButton,
  secondaryButton,
}: EmptyTableStateProps) {
  return (
    <div
      className={`flex min-h-[60vh] w-full flex-col items-center justify-center text-center ${className || ''}`}
    >
      {/* Icon */}
      {icon}

      {/* Title */}
      <h3 className='type-heading-md mt-1 mb-2 text-neutral-900'>{title}</h3>

      {/* Description */}
      <p className='type-body-md max-w-114 text-neutral-400'>{disc}</p>

      {/* Action Buttons */}
      {(secondaryButton || primaryButton) && (
        <div className='mt-4 flex items-center gap-x-4'>
          {secondaryButton && (
            <Button
              variant='outline'
              className='border-primary-500 type-body-md border px-4'
              asChild
            >
              <Link to={secondaryButton.url}>{secondaryButton.label}</Link>
            </Button>
          )}
          {primaryButton && (
            <Button
              asChild
              className='type-body-md text-primary-50 px-4'
            >
              <Link to={primaryButton.url}>{primaryButton.label}</Link>
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

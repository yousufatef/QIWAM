import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { formFieldStyles } from './form-field.styles';

type FieldMessageProps = {
  id?: string;
  error?: string;
  helperText?: ReactNode;
};

function FieldMessage({ id, error, helperText }: FieldMessageProps) {
  const showBoth = error && helperText;

  if (error) {
    return (
      <div className='flex items-center justify-between gap-2'>
        <div
          className={formFieldStyles.error}
          id={id}
          role='alert'
        >
          {error}
        </div>
        {showBoth && <div className={formFieldStyles.error}>{helperText}</div>}
      </div>
    );
  }

  if (helperText) {
    return (
      <div
        className={cn(formFieldStyles.helper)}
        id={id}
      >
        {helperText}
      </div>
    );
  }

  return null;
}

export default FieldMessage;

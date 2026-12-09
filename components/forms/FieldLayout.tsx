import { useId, type ReactNode } from 'react';
import {
  Controller,
  type ControllerFieldState,
  type ControllerRenderProps,
  type Control,
  type FieldPath,
  type FieldValues,
} from 'react-hook-form';

import { Field, FieldDescription, FieldLabel } from '@/components/ui/field';
import { cn } from '@/lib/utils';

import { useTranslation } from 'react-i18next';
import FieldMessage from './FieldMessage';
import { formFieldStyles } from './form-field.styles';

export type FieldLayoutProps<TFieldValues extends FieldValues = FieldValues> = {
  control: Control<TFieldValues>;
  name: FieldPath<TFieldValues>;
  label?: React.ReactNode;
  subLabel?: string;
  optional?: boolean;
  required?: boolean;
  hint?:
    | ReactNode
    | ((
        field: ControllerRenderProps<TFieldValues, FieldPath<TFieldValues>>,
        fieldState: ControllerFieldState,
      ) => ReactNode);
  className?: string;
  htmlFor?: string;
  labelClassName?: string;
} & (
  | {
      children: (
        field: ControllerRenderProps<TFieldValues, FieldPath<TFieldValues>>,
        fieldState: ControllerFieldState,
      ) => ReactNode;
    }
  | {
      children: ReactNode;
    }
);

function FieldLayout<TFieldValues extends FieldValues = FieldValues>({
  control,
  name,
  label,
  subLabel,
  optional = false,
  required = false,
  hint,
  className = '',
  htmlFor,
  labelClassName,
  children,
}: FieldLayoutProps<TFieldValues>) {
  const { t } = useTranslation();
  const messageId = useId();
  const requiredMessage = `${label ?? 'This field'} is required`;

  return (
    <Controller
      name={name}
      control={control}
      rules={{
        required: required ? requiredMessage : false,
      }}
      render={({ field, fieldState }) => {
        const hintContent = typeof hint === 'function' ? hint(field, fieldState) : hint;

        return (
          <Field
            data-field-name={field.name}
            data-invalid={fieldState.invalid}
            className={className}
          >
            {label && (
              <FieldLabel
                onClick={(e) => e.preventDefault()}
                htmlFor={htmlFor ?? field.name}
                className={cn(
                  formFieldStyles.label,
                  'type-body-sm-semibold! ms-1 text-neutral-900',
                  labelClassName,
                )}
              >
                {label}{' '}
                {optional ? (
                  <span className='type-body-sm text-neutral-900'>{t('common.optional')}</span>
                ) : required ? (
                  <span>&#42;</span>
                ) : (
                  ''
                )}
              </FieldLabel>
            )}

            {subLabel && (
              <FieldDescription className='type-body-sm-semibold text-neutral-900'>
                {subLabel}
              </FieldDescription>
            )}

            <div className='flex min-w-0 flex-col'>
              {typeof children === 'function' ? children(field, fieldState) : children}
              <FieldMessage
                error={fieldState.error?.message}
                helperText={hintContent}
                id={messageId}
              />
            </div>
          </Field>
        );
      }}
    />
  );
}

export default FieldLayout;

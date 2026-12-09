import * as React from 'react';
import { ChevronDownIcon, XIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { FieldValues } from 'react-hook-form';

import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';

import FieldLayout from './FieldLayout';
import { formFieldStyles } from './form-field.styles';
import type { FieldBaseProps } from './field.types';

export type CustomMultiSelectOption = {
  label: string;
  value: string;
  icon?: React.ReactNode;
  disabled?: boolean;
};

type CustomMultiSelectProps<TFieldValues extends FieldValues = FieldValues> =
  FieldBaseProps<TFieldValues> & {
    options: CustomMultiSelectOption[];
    defaultValue?: string[];
    onValueChange?: (value: string[]) => void;
    placeholder?: string;
    disabled?: boolean;
    showSelectAll?: boolean;
    selectAllLabel?: string;
    triggerClassName?: string;
    contentClassName?: string;
  };

function CustomMultiSelect<TFieldValues extends FieldValues = FieldValues>({
  control,
  name,
  label,
  helperText,
  required,
  optional,
  subLabel,
  wrapperClassName,
  labelClassName,
  triggerClassName,
  contentClassName,
  options,
  defaultValue = [],
  onValueChange,
  placeholder = 'Select options',
  disabled,
  showSelectAll = true,
  selectAllLabel,
}: CustomMultiSelectProps<TFieldValues>) {
  const { t } = useTranslation();
  const triggerId = React.useId();
  const [open, setOpen] = React.useState(false);
  const resolvedSelectAllLabel = selectAllLabel ?? t('common.selectAll');

  return (
    <FieldLayout
      className={cn(formFieldStyles.root, wrapperClassName)}
      control={control}
      hint={helperText}
      htmlFor={triggerId}
      labelClassName={labelClassName}
      name={name}
      optional={optional}
      required={required}
      subLabel={subLabel}
      label={label}
    >
      {(field, fieldState) => {
        const selectedValues: string[] = Array.isArray(field.value) ? field.value : defaultValue;
        const enabledOptions = options.filter((option) => !option.disabled);
        const selectedOptions = options.filter((option) => selectedValues.includes(option.value));
        const allSelected =
          enabledOptions.length > 0 &&
          enabledOptions.every((option) => selectedValues.includes(option.value));

        const updateValue = (nextValue: string[]) => {
          field.onChange(nextValue);
          onValueChange?.(nextValue);
        };

        const toggleOption = (optionValue: string) => {
          const nextValue = selectedValues.includes(optionValue)
            ? selectedValues.filter((item) => item !== optionValue)
            : [...selectedValues, optionValue];

          updateValue(nextValue);
        };

        const removeOption = (
          event: React.MouseEvent | React.KeyboardEvent,
          optionValue: string,
        ) => {
          event.preventDefault();
          event.stopPropagation();
          updateValue(selectedValues.filter((item) => item !== optionValue));
        };

        const handleSelectAll = (checked: boolean) => {
          if (checked) {
            updateValue(enabledOptions.map((option) => option.value));
            return;
          }

          updateValue(
            selectedValues.filter(
              (value) => !enabledOptions.some((option) => option.value === value),
            ),
          );
        };

        return (
          <>
            {selectedValues.map((selectedValue) => (
              <input
                key={selectedValue}
                name={field.name}
                type='hidden'
                value={selectedValue}
              />
            ))}

            <Popover
              open={open}
              onOpenChange={setOpen}
              modal={true}
            >
              <PopoverTrigger asChild>
                <Button
                  aria-invalid={fieldState.invalid}
                  className={cn(
                    'flex h-12 min-h-12 w-full items-center justify-between gap-2 rounded border border-neutral-100 bg-[#F9F9F9] px-4 py-2 font-normal shadow-none hover:bg-[#F0F0F0]',
                    selectedOptions.length === 0 && 'text-neutral-400',
                    fieldState.invalid && 'border-destructive aria-invalid:ring-destructive/20',
                    triggerClassName,
                  )}
                  disabled={disabled}
                  id={triggerId}
                  onBlur={field.onBlur}
                  ref={field.ref}
                  type='button'
                  variant='outline'
                >
                  <div className='flex max-w-full flex-1 items-center gap-2 overflow-auto'>
                    {selectedOptions.length > 0 ? (
                      selectedOptions.map((option) => (
                        <span
                          key={option.value}
                          className='bg-primary-50 inline-flex max-w-full shrink-0 items-center gap-1 rounded p-1'
                        >
                          <span className='inline-flex max-w-full items-center gap-1'>
                            {option.icon ? (
                              <span className='inline-flex h-6 shrink-0 items-center justify-center [&_img]:h-full [&_img]:w-auto [&_img]:object-contain [&_svg]:size-6'>
                                {option.icon}
                              </span>
                            ) : null}
                            <span className='type-body-sm truncate text-neutral-900'>
                              {option.label}
                            </span>
                          </span>
                          <span
                            aria-label={`Remove ${option.label}`}
                            className='inline-flex size-4 shrink-0 items-center justify-center text-neutral-400 hover:text-neutral-900'
                            onClick={(event) => removeOption(event, option.value)}
                            onKeyDown={(event) => {
                              if (event.key === 'Enter' || event.key === ' ') {
                                removeOption(event, option.value);
                              }
                            }}
                            role='button'
                            tabIndex={0}
                          >
                            <XIcon className='size-3.5' />
                          </span>
                        </span>
                      ))
                    ) : (
                      <span className='type-body-sm truncate text-neutral-400'>{placeholder}</span>
                    )}
                  </div>
                  <ChevronDownIcon
                    className={cn(
                      'size-6 shrink-0 text-neutral-900 transition-transform',
                      open && 'rotate-180',
                    )}
                  />
                </Button>
              </PopoverTrigger>

              <PopoverContent
                align='start'
                className={cn(
                  'w-(--radix-popover-trigger-width) min-w-70 rounded border border-neutral-50 bg-white p-2 shadow-[0px_4px_20px_0px_#0018A312]',
                  contentClassName,
                )}
                sideOffset={8}
              >
                <div className='flex max-h-72 flex-col gap-2 overflow-y-auto'>
                  {showSelectAll && enabledOptions.length > 0 ? (
                    <label className='flex cursor-pointer items-center gap-2 px-1 py-1'>
                      <Checkbox
                        checked={allSelected}
                        className='data-checked:border-primary-500 data-checked:bg-primary-500 size-4 rounded border-neutral-100 bg-white data-checked:text-white'
                        onCheckedChange={(checked) => handleSelectAll(checked === true)}
                      />
                      <span className='type-body-sm text-neutral-900'>
                        {resolvedSelectAllLabel}
                      </span>
                    </label>
                  ) : null}

                  <div className='flex flex-col gap-2'>
                    {options.map((option) => {
                      const checked = selectedValues.includes(option.value);

                      return (
                        <div
                          className={cn(
                            'flex w-full cursor-pointer items-center gap-2 rounded border px-4 py-4 text-start transition-colors outline-none',
                            checked
                              ? 'bg-primary-50 border-neutral-900'
                              : 'border-neutral-50 bg-white hover:bg-neutral-50',
                            option.disabled && 'pointer-events-none opacity-50',
                          )}
                          key={option.value}
                          onClick={() => toggleOption(option.value)}
                          role='button'
                          tabIndex={option.disabled ? -1 : 0}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              if (!option.disabled) toggleOption(option.value);
                            }
                          }}
                        >
                          <Checkbox
                            checked={checked}
                            className='data-checked:border-primary-500 data-checked:bg-primary-500 pointer-events-none size-4 rounded border-neutral-100 bg-white data-checked:text-white'
                            tabIndex={-1}
                          />
                          <span className='inline-flex min-w-0 flex-1 items-center gap-2'>
                            {option.icon ? (
                              <span className='inline-flex h-6 shrink-0 items-center justify-center [&_img]:h-full [&_img]:w-auto [&_img]:object-contain [&_svg]:size-6'>
                                {option.icon}
                              </span>
                            ) : null}
                            <span className={cn('type-body-md-semibold truncate text-neutral-900')}>
                              {option.label}
                            </span>
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </PopoverContent>
            </Popover>
          </>
        );
      }}
    </FieldLayout>
  );
}

export default CustomMultiSelect;

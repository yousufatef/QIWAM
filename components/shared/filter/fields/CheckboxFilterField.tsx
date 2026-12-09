import { Checkbox } from '@/components/ui/checkbox';
import { useTranslation } from 'react-i18next';
import type { CheckboxFilterConfig } from '../filter.types';

type CheckboxFilterFieldProps = {
  config: CheckboxFilterConfig;
  value?: string[];
  onChange: (value: string[]) => void;
};

export const CheckboxFilterField = ({ config, value = [], onChange }: CheckboxFilterFieldProps) => {
  const { t } = useTranslation();

  const handleToggle = (optionValue: string) => {
    const isSelected = value.includes(optionValue);
    if (isSelected) {
      onChange(value.filter((item) => item !== optionValue));
    } else {
      onChange([...value, optionValue]);
    }
  };

  return (
    <div className='flex flex-col'>
      {config.options.map((option) => {
        const labelText = option.labelKey ? t(option.labelKey) : option.label;
        const isChecked = value.includes(option.value);

        return (
          <div
            key={option.value}
            className='flex items-center gap-2 py-2'
          >
            <Checkbox
              id={`filter-checkbox-${config.key}-${option.value}`}
              checked={isChecked}
              onCheckedChange={() => handleToggle(option.value)}
              className='data-[state=checked]:bg-primary-500 size-4 rounded-[4px] border-neutral-100 bg-white data-[state=checked]:text-white'
            />
            <label
              htmlFor={`filter-checkbox-${config.key}-${option.value}`}
              className='cursor-pointer text-sm leading-[21px] font-normal text-neutral-900'
            >
              {labelText}
            </label>
          </div>
        );
      })}
    </div>
  );
};

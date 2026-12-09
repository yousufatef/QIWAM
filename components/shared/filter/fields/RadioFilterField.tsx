import { RadioGroup, RadioGroupItem } from '@/components/ui/RadioGroup';
import { useTranslation } from 'react-i18next';
import { getCurrLocale } from '@/utils/language';
import type { RadioFilterConfig } from '../filter.types';

type RadioFilterFieldProps = {
  config: RadioFilterConfig;
  value?: string;
  onChange: (value: string) => void;
};

export const RadioFilterField = ({ config, value = '', onChange }: RadioFilterFieldProps) => {
  const { t } = useTranslation();
  const isEnglish = getCurrLocale() === 'en';
  const allowDeselect = config.allowDeselect ?? true;

  const handleSelect = (nextValue: string) => {
    onChange(nextValue);
  };

  const handleItemClick = (e: React.MouseEvent, optionValue: string) => {
    if (allowDeselect && value === optionValue) {
      e.preventDefault();
      onChange('');
    }
  };

  return (
    <RadioGroup
      dir={isEnglish ? 'ltr' : 'rtl'}
      value={value}
      onValueChange={handleSelect}
      className='gap-0'
    >
      {config.options.map((option) => {
        const labelText = option.labelKey ? t(option.labelKey) : option.label;

        return (
          <label
            key={option.value}
            className='flex cursor-pointer items-center gap-2 py-2'
          >
            <RadioGroupItem
              value={option.value}
              className='data-checked:border-primary-500 data-checked:bg-primary-500 size-4 border-neutral-100 bg-white data-checked:text-white [&_[data-slot=radio-group-indicator]>span]:bg-white'
              onClick={(e) => handleItemClick(e, option.value)}
            />
            <span className='text-sm leading-[21px] font-normal text-neutral-900'>{labelText}</span>
          </label>
        );
      })}
    </RadioGroup>
  );
};

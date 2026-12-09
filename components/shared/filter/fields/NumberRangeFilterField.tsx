import { Input } from '@/components/ui/input';
import { useDirection } from '@/i18n/useDirection';
import { useTranslation } from 'react-i18next';
import type { NumberRangeFilterConfig, NumberRangeValue } from '../filter.types';

type NumberRangeFilterFieldProps = {
  config: NumberRangeFilterConfig;
  value?: NumberRangeValue;
  error?: string;
  onChange: (value: NumberRangeValue) => void;
};

export const NumberRangeFilterField = ({
  config,
  value = {},
  error,
  onChange,
}: NumberRangeFilterFieldProps) => {
  const { t } = useTranslation();
  const direction = useDirection();

  const minLabel = config.minLabelKey ? t(config.minLabelKey) : config.minLabel;
  const maxLabel = config.maxLabelKey ? t(config.maxLabelKey) : config.maxLabel;

  const minPlaceholder = config.minPlaceholderKey
    ? t(config.minPlaceholderKey)
    : config.minPlaceholder || minLabel || t('common.filters.min', 'Minimum');
  const maxPlaceholder = config.maxPlaceholderKey
    ? t(config.maxPlaceholderKey)
    : config.maxPlaceholder || maxLabel || t('common.filters.max', 'Maximum');

  const disallowNegativeValue = config.minLimit !== undefined && config.minLimit >= 0;

  const shouldIgnoreValue = (val: string) => disallowNegativeValue && val.includes('-');
  const shouldIgnoreNumericValue = (val: string) => {
    if (val === '') return false;

    const numericPattern = disallowNegativeValue ? /^\d*(\.\d*)?$/ : /^-?\d*(\.\d*)?$/;
    if (!numericPattern.test(val)) return true;
    if (config.maxDecimalPlaces === undefined) return false;

    const [, decimalPart = ''] = val.split('.');
    return decimalPart.length > config.maxDecimalPlaces;
  };

  const handleMinChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    if (shouldIgnoreValue(val)) return;
    if (shouldIgnoreNumericValue(val)) return;
    onChange({ ...value, min: val });
  };

  const handleMaxChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    if (shouldIgnoreValue(val)) return;
    if (shouldIgnoreNumericValue(val)) return;
    onChange({ ...value, max: val });
  };

  const handleNonNegativeKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (disallowNegativeValue && e.key === '-') {
      e.preventDefault();
    }
  };

  return (
    <div className='flex flex-col gap-2 py-1'>
      <div className='grid grid-cols-2 gap-2'>
        <div className='flex flex-col gap-1'>
          {minLabel && <span className='text-xs font-normal text-neutral-500'>{minLabel}</span>}
          <Input
            type='text'
            inputMode='decimal'
            dir='ltr'
            min={config.minLimit}
            max={config.maxLimit}
            placeholder={minPlaceholder}
            value={value.min ?? ''}
            onChange={handleMinChange}
            onKeyDown={handleNonNegativeKeyDown}
            className={`focus-visible:ring-primary-500 h-9 rounded-[4px] border-neutral-100 bg-white text-sm text-neutral-900 focus-visible:ring-1 ${direction === 'rtl' ? 'text-right' : 'text-left'}`}
          />
        </div>
        <div className='flex flex-col gap-1'>
          {maxLabel && <span className='text-xs font-normal text-neutral-500'>{maxLabel}</span>}
          <Input
            type='text'
            inputMode='decimal'
            dir='ltr'
            min={config.minLimit}
            max={config.maxLimit}
            placeholder={maxPlaceholder}
            value={value.max ?? ''}
            onChange={handleMaxChange}
            onKeyDown={handleNonNegativeKeyDown}
            className={`focus-visible:ring-primary-500 h-9 rounded-[4px] border-neutral-100 bg-white text-sm text-neutral-900 focus-visible:ring-1 ${direction === 'rtl' ? 'text-right' : 'text-left'}`}
          />
        </div>
      </div>
      {error && (
        <span className='text-error-500 text-xs'>
          {t(error, { min: config.minLimit, max: config.maxLimit })}
        </span>
      )}
    </div>
  );
};

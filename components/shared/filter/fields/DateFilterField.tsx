import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { RadioGroup, RadioGroupItem } from '@/components/ui/RadioGroup';
import CustomDateRangePicker from '@/components/shared/customs/CustomDateRangePicker';
import type { DateRange } from 'react-day-picker';
import { getCurrLocale } from '@/utils/language';
import type { DateFilterConfig, DateFilterValue, DatePreset } from '../filter.types';
import { formatDateToYYYYMMDD, getDateRangeFromPreset } from '../filter.utils';

type DateFilterFieldProps = {
  config: DateFilterConfig;
  value?: DateFilterValue;
  error?: string;
  onChange: (value: DateFilterValue) => void;
};

const DEFAULT_PRESETS: DatePreset[] = [
  'today',
  'yesterday',
  'last_7_days',
  'last_30_days',
  'last_90_days',
];

export const DateFilterField = ({ config, value = {}, error, onChange }: DateFilterFieldProps) => {
  const { t } = useTranslation();
  const isEnglish = getCurrLocale() === 'en';

  const presetsToRender = config.presets || DEFAULT_PRESETS;
  const allowCustomRange = config.allowCustomRange ?? true;

  const currentPreset = value.preset || '';

  const getPresetLabel = (preset: DatePreset) => {
    switch (preset) {
      case 'today':
        return t('sources.filters.today', 'Today');
      case 'yesterday':
        return t('sources.filters.yesterday', 'Yesterday');
      case 'last_7_days':
        return t('sources.filters.last7Days', 'Last 7 Days');
      case 'last_30_days':
        return t('sources.filters.last30Days', 'Last 30 Days');
      case 'last_90_days':
        return t('users.filters.joiningDateOptions.last90Days', 'Last 90 Days');
      case 'custom':
        return t('sources.filters.customRange', 'Custom Range');
      default:
        return preset;
    }
  };

  const handlePresetChange = (nextPreset: string) => {
    if (nextPreset === currentPreset) {
      // deselect
      onChange({});
      return;
    }

    if (nextPreset === 'custom') {
      onChange({
        preset: 'custom',
        startDate: undefined,
        endDate: undefined,
      });
      return;
    }

    const calculatedRange = getDateRangeFromPreset(nextPreset as DatePreset);
    onChange({
      preset: nextPreset as DatePreset,
      startDate: calculatedRange?.startDate,
      endDate: calculatedRange?.endDate,
    });
  };

  const dateRangeValue: DateRange | undefined = useMemo(() => {
    if (!value.startDate && !value.endDate) return undefined;
    return {
      from: value.startDate ? new Date(value.startDate) : undefined,
      to: value.endDate ? new Date(value.endDate) : undefined,
    };
  }, [value.startDate, value.endDate]);

  const handleCustomRangeChange = (range: DateRange | undefined) => {
    const startDate = range?.from ? formatDateToYYYYMMDD(range.from) : undefined;
    const endDate = range?.to ? formatDateToYYYYMMDD(range.to) : undefined;

    onChange({
      preset: 'custom',
      startDate,
      endDate,
    });
  };

  return (
    <div className='flex flex-col gap-1 py-1'>
      <RadioGroup
        dir={isEnglish ? 'ltr' : 'rtl'}
        value={currentPreset}
        onValueChange={handlePresetChange}
        className='gap-0'
      >
        {presetsToRender.map((preset) => (
          <label
            key={preset}
            className='flex cursor-pointer items-center gap-2 py-2'
          >
            <RadioGroupItem
              value={preset}
              className='data-checked:border-primary-500 data-checked:bg-primary-500 size-4 border-neutral-100 bg-white data-checked:text-white [&_[data-slot=radio-group-indicator]>span]:bg-white'
              onClick={(e) => {
                if (currentPreset === preset) {
                  e.preventDefault();
                  handlePresetChange(preset);
                }
              }}
            />
            <span className='text-sm leading-[21px] font-normal text-neutral-900'>
              {getPresetLabel(preset)}
            </span>
          </label>
        ))}

        {allowCustomRange && (
          <label className='flex cursor-pointer items-center gap-2 py-2'>
            <RadioGroupItem
              value='custom'
              className='data-checked:border-primary-500 data-checked:bg-primary-500 size-4 border-neutral-100 bg-white data-checked:text-white [&_[data-slot=radio-group-indicator]>span]:bg-white'
              onClick={(e) => {
                if (currentPreset === 'custom') {
                  e.preventDefault();
                  handlePresetChange('custom');
                }
              }}
            />
            <span className='text-sm leading-[21px] font-normal text-neutral-900'>
              {getPresetLabel('custom')}
            </span>
          </label>
        )}
      </RadioGroup>

      {allowCustomRange && currentPreset === 'custom' && (
        <div className='mt-2 rounded-lg border border-neutral-100 p-2'>
          <CustomDateRangePicker
            value={dateRangeValue}
            onValueChange={handleCustomRangeChange}
            showActions={false}
            numberOfMonths={1}
          />
        </div>
      )}

      {error && <span className='text-error-500 mt-1 text-xs'>{t(error)}</span>}
    </div>
  );
};

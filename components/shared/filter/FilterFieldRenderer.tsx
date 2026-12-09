import type {
  FilterConfig,
  FilterValue,
  CheckboxFilterConfig,
  RadioFilterConfig,
  NumberRangeFilterConfig,
  DateFilterConfig,
  NumberRangeValue,
  DateFilterValue,
} from './filter.types';
import { CheckboxFilterField } from './fields/CheckboxFilterField';
import { RadioFilterField } from './fields/RadioFilterField';
import { NumberRangeFilterField } from './fields/NumberRangeFilterField';
import { DateFilterField } from './fields/DateFilterField';

type FilterFieldRendererProps = {
  config: FilterConfig;
  value: FilterValue;
  error?: string;
  onChange: (value: FilterValue) => void;
};

export const FilterFieldRenderer = ({
  config,
  value,
  error,
  onChange,
}: FilterFieldRendererProps) => {
  switch (config.type) {
    case 'checkbox':
      return (
        <CheckboxFilterField
          config={config as CheckboxFilterConfig}
          value={(value as string[]) || []}
          onChange={(val) => onChange(val)}
        />
      );

    case 'radio':
      return (
        <RadioFilterField
          config={config as RadioFilterConfig}
          value={(value as string) || ''}
          onChange={(val) => onChange(val)}
        />
      );

    case 'numberRange':
    case 'decimalRange':
      return (
        <NumberRangeFilterField
          config={config as NumberRangeFilterConfig}
          value={(value as NumberRangeValue) || {}}
          error={error}
          onChange={(val) => onChange(val)}
        />
      );

    case 'date':
      return (
        <DateFilterField
          config={config as DateFilterConfig}
          value={(value as DateFilterValue) || {}}
          error={error}
          onChange={(val) => onChange(val)}
        />
      );

    default:
      return null;
  }
};

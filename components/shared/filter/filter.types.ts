export type FilterType =
  | 'checkbox'
  | 'radio'
  | 'numberRange'
  | 'date'
  | 'text'
  | 'select'
  | 'boolean'
  | 'decimalRange';

export type FilterOption = {
  label: string;
  labelKey?: string;
  value: string;
};

export type DatePreset =
  | 'today'
  | 'yesterday'
  | 'last_7_days'
  | 'last_30_days'
  | 'last_90_days'
  | 'custom';

export type BaseFilterConfig = {
  key: string;
  label: string;
  labelKey?: string;
};

export type CheckboxFilterConfig = BaseFilterConfig & {
  type: 'checkbox';
  options: FilterOption[];
};

export type RadioFilterConfig = BaseFilterConfig & {
  type: 'radio';
  options: FilterOption[];
  allowDeselect?: boolean;
};

export type NumberRangeFilterConfig = BaseFilterConfig & {
  type: 'numberRange' | 'decimalRange';
  minLabel?: string;
  maxLabel?: string;
  minPlaceholder?: string;
  maxPlaceholder?: string;
  minLabelKey?: string;
  maxLabelKey?: string;
  minPlaceholderKey?: string;
  maxPlaceholderKey?: string;
  minLimit?: number;
  maxLimit?: number;
  maxDecimalPlaces?: number;
};

export type DateFilterConfig = BaseFilterConfig & {
  type: 'date';
  presets?: DatePreset[];
  allowCustomRange?: boolean;
  startLabelKey?: string;
  endLabelKey?: string;
};

export type SelectFilterConfig = BaseFilterConfig & {
  type: 'select';
  options: FilterOption[];
};

export type TextFilterConfig = BaseFilterConfig & {
  type: 'text';
  placeholder?: string;
};

export type BooleanFilterConfig = BaseFilterConfig & {
  type: 'boolean';
  trueLabel?: string;
  falseLabel?: string;
};

export type FilterConfig =
  | CheckboxFilterConfig
  | RadioFilterConfig
  | NumberRangeFilterConfig
  | DateFilterConfig
  | SelectFilterConfig
  | TextFilterConfig
  | BooleanFilterConfig;

export type NumberRangeValue = {
  min?: number | string;
  max?: number | string;
};

export type DateFilterValue = {
  preset?: DatePreset | string;
  startDate?: string;
  endDate?: string;
};

export type FilterValue =
  | string[]
  | string
  | number
  | boolean
  | NumberRangeValue
  | DateFilterValue
  | undefined;

export type FilterValues = Record<string, FilterValue>;

export type FilterValidationErrors = Record<string, string>;

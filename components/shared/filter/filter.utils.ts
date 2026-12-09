import { format, subDays } from 'date-fns';
import type {
  DatePreset,
  DateFilterValue,
  FilterConfig,
  FilterValue,
  FilterValues,
  NumberRangeValue,
  FilterValidationErrors,
} from './filter.types';

export function formatDateToYYYYMMDD(date: Date): string {
  return format(date, 'yyyy-MM-dd');
}

export function getDateRangeFromPreset(preset: DatePreset | string): {
  startDate: string;
  endDate: string;
} | null {
  const now = new Date();
  const todayStr = formatDateToYYYYMMDD(now);

  switch (preset) {
    case 'today':
      return { startDate: todayStr, endDate: todayStr };
    case 'yesterday': {
      const yesterday = subDays(now, 1);
      const yesterdayStr = formatDateToYYYYMMDD(yesterday);
      return { startDate: yesterdayStr, endDate: yesterdayStr };
    }
    case 'last_7_days':
    case 'last7days': {
      const start = subDays(now, 6);
      return { startDate: formatDateToYYYYMMDD(start), endDate: todayStr };
    }
    case 'last_30_days':
    case 'last30days': {
      const start = subDays(now, 29);
      return { startDate: formatDateToYYYYMMDD(start), endDate: todayStr };
    }
    case 'last_90_days':
    case 'last90days': {
      const start = subDays(now, 89);
      return { startDate: formatDateToYYYYMMDD(start), endDate: todayStr };
    }
    default:
      return null;
  }
}

export function isFilterValueActive(value: FilterValue): boolean {
  if (value === undefined || value === null) return false;

  if (Array.isArray(value)) {
    return value.length > 0;
  }

  if (typeof value === 'string') {
    return value.trim() !== '';
  }

  if (typeof value === 'number' || typeof value === 'boolean') {
    return true;
  }

  if (typeof value === 'object') {
    // NumberRangeValue
    if ('min' in value || 'max' in value) {
      const numRange = value as NumberRangeValue;
      const hasMin = numRange.min !== undefined && numRange.min !== '';
      const hasMax = numRange.max !== undefined && numRange.max !== '';
      return hasMin || hasMax;
    }

    // DateFilterValue
    if ('preset' in value || 'startDate' in value || 'endDate' in value) {
      const dateVal = value as DateFilterValue;
      const hasPreset = Boolean(dateVal.preset && dateVal.preset.trim() !== '');
      const hasStart = Boolean(dateVal.startDate && dateVal.startDate.trim() !== '');
      const hasEnd = Boolean(dateVal.endDate && dateVal.endDate.trim() !== '');
      return hasPreset || hasStart || hasEnd;
    }
  }

  return false;
}

export function getActiveFilterCount(values: FilterValues): number {
  let count = 0;
  for (const key of Object.keys(values)) {
    if (isFilterValueActive(values[key])) {
      count += 1;
    }
  }
  return count;
}

export function hasActiveFilters(values: FilterValues): boolean {
  return getActiveFilterCount(values) > 0;
}

export function validateFilterValues(
  values: FilterValues,
  configs: FilterConfig[],
): FilterValidationErrors {
  const errors: FilterValidationErrors = {};

  for (const config of configs) {
    const val = values[config.key];
    if (!val) continue;

    if (config.type === 'numberRange' || config.type === 'decimalRange') {
      const numVal = val as NumberRangeValue;
      const minNum = numVal.min !== undefined && numVal.min !== '' ? Number(numVal.min) : undefined;
      const maxNum = numVal.max !== undefined && numVal.max !== '' ? Number(numVal.max) : undefined;
      const { minLimit, maxLimit } = config;

      const isBelowLimit = (amount?: number) =>
        amount !== undefined && !isNaN(amount) && minLimit !== undefined && amount < minLimit;
      const isAboveLimit = (amount?: number) =>
        amount !== undefined && !isNaN(amount) && maxLimit !== undefined && amount > maxLimit;

      if (isBelowLimit(minNum) || isBelowLimit(maxNum)) {
        errors[config.key] = 'orders.filters.amountBelowMin';
      } else if (isAboveLimit(minNum) || isAboveLimit(maxNum)) {
        errors[config.key] = 'orders.filters.amountAboveMax';
      } else if (
        minNum !== undefined &&
        maxNum !== undefined &&
        !isNaN(minNum) &&
        !isNaN(maxNum) &&
        minNum > maxNum
      ) {
        errors[config.key] = 'common.filters.validation.minGreaterThanMax';
      }
    }

    if (config.type === 'date') {
      const dateVal = val as DateFilterValue;
      if (dateVal.startDate && dateVal.endDate) {
        const start = new Date(dateVal.startDate);
        const end = new Date(dateVal.endDate);
        if (!isNaN(start.getTime()) && !isNaN(end.getTime()) && start > end) {
          errors[config.key] = 'common.filters.validation.startDateAfterEndDate';
        }
      }
    }
  }

  return errors;
}

export function serializeFiltersToQueryParams(
  values: FilterValues,
): Record<string, string | string[]> {
  const result: Record<string, string | string[]> = {};

  for (const key of Object.keys(values)) {
    const val = values[key];
    if (!isFilterValueActive(val)) continue;

    if (Array.isArray(val)) {
      result[key] = val;
    } else if (typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean') {
      result[key] = String(val);
    } else if (typeof val === 'object') {
      // NumberRange
      if ('min' in val || 'max' in val) {
        const numVal = val as NumberRangeValue;
        if (numVal.min !== undefined && numVal.min !== '') {
          result[`${key}Min`] = String(numVal.min);
        }
        if (numVal.max !== undefined && numVal.max !== '') {
          result[`${key}Max`] = String(numVal.max);
        }
      }
      // Date
      if ('preset' in val || 'startDate' in val || 'endDate' in val) {
        const dateVal = val as DateFilterValue;
        if (dateVal.preset) {
          result[`${key}Preset`] = dateVal.preset;
        }
        if (dateVal.startDate) {
          result[`${key}From`] = dateVal.startDate;
        }
        if (dateVal.endDate) {
          result[`${key}To`] = dateVal.endDate;
        }
      }
    }
  }

  return result;
}

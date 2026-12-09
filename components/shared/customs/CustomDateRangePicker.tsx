import * as React from 'react';
import { Calendar } from '@/components/ui/calendar';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { DateRange } from 'react-day-picker';
import { ChevronDownIcon } from 'lucide-react';

import { useTranslation } from 'react-i18next';
import { arEG, enGB } from 'date-fns/locale';
import { useEffect, useRef } from 'react';

type CustomDateRangePickerProps = {
  value?: DateRange;
  onValueChange?: (value: DateRange | undefined) => void;
  className?: string;
  applyLabel?: string;
  resetLabel?: string;
  onApply?: (range: DateRange | undefined) => void;
  onReset?: () => void;
  showActions?: boolean;
  numberOfMonths?: number;
  locale?: any;
};

type CaptionOption = {
  value: number;
  label: string;
  disabled: boolean;
};

type CaptionDropdownProps = {
  options?: CaptionOption[];
  value?: string | number | readonly string[];
  disabled?: boolean;
  className?: string;
  'aria-label'?: string;
  onChange?: React.ChangeEventHandler<HTMLSelectElement>;
};

function CaptionDropdown({
  options = [],
  value,
  disabled,
  className,
  'aria-label': ariaLabel,
  onChange,
}: CaptionDropdownProps) {
  const [open, setOpen] = React.useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  // Track whether the current pointerdown opened this dropdown — so the
  // document-level listener registered in the same tick doesn't immediately
  // close it (the "open-then-close in one click" flash).
  const justOpenedRef = useRef(false);

  const closeDropdown = React.useCallback(() => setOpen(false), []);

  // Close when clicking outside, but only after the opening click has settled
  useEffect(() => {
    if (!open) return;

    const handler = (e: PointerEvent) => {
      if (justOpenedRef.current) {
        justOpenedRef.current = false;
        return;
      }
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        closeDropdown();
      }
    };

    document.addEventListener('pointerdown', handler);
    return () => document.removeEventListener('pointerdown', handler);
  }, [open, closeDropdown]);

  // Scroll selected item into view when opening
  useEffect(() => {
    if (open && listRef.current) {
      const selected = listRef.current.querySelector('[data-selected="true"]');
      if (selected) {
        (selected as HTMLElement).scrollIntoView({ block: 'nearest' });
      }
    }
  }, [open]);

  const selectedLabel = options.find((o) => String(o.value) === String(value))?.label ?? '';

  const handleSelect = (optionValue: number) => {
    const syntheticEvent = {
      target: { value: String(optionValue) },
    } as React.ChangeEvent<HTMLSelectElement>;
    onChange?.(syntheticEvent);
    setOpen(false);
  };

  return (
    <div
      ref={containerRef}
      data-filter-subdropdown
      className={cn('relative', className)}
    >
      {/* Hidden native select for accessibility */}
      <select
        aria-label={ariaLabel}
        disabled={disabled}
        value={value}
        onChange={onChange}
        className='sr-only'
        tabIndex={-1}
      >
        {options.map((option) => (
          <option
            key={option.value}
            value={option.value}
            disabled={option.disabled}
          >
            {option.label}
          </option>
        ))}
      </select>

      {/* Custom trigger */}
      <button
        type='button'
        aria-label={ariaLabel}
        disabled={disabled}
        onPointerDown={(e) => {
          // Stop propagation so neither the filter panel's outside-click handler
          // nor the calendar's internal handlers see this event
          e.stopPropagation();
          if (!open) {
            // Flag that we're about to open — the document pointerdown listener
            // added in the same synchronous tick should be skipped for this event
            justOpenedRef.current = true;
          }
          setOpen((prev) => !prev);
        }}
        className='flex cursor-pointer items-center gap-1 rounded text-sm font-medium focus:outline-none disabled:cursor-not-allowed disabled:opacity-50'
      >
        <span>{selectedLabel}</span>
        <ChevronDownIcon
          className={cn(
            'text-muted-foreground size-3.5 transition-transform',
            open && 'rotate-180',
          )}
        />
      </button>

      {/* Dropdown list — always opens downward */}
      {open && (
        <ul
          ref={listRef}
          role='listbox'
          aria-label={ariaLabel}
          onPointerDown={(e) => e.stopPropagation()}
          className='border-border bg-popover absolute top-full left-0 z-50 mt-1 max-h-48 min-w-[5rem] overflow-y-auto rounded-md border py-1 shadow-md'
        >
          {options.map((option) => {
            const isSelected = String(option.value) === String(value);
            return (
              <li
                key={option.value}
                role='option'
                data-selected={isSelected}
                aria-selected={isSelected}
                aria-disabled={option.disabled}
                onClick={() => !option.disabled && handleSelect(option.value)}
                className={cn(
                  'cursor-pointer px-3 py-1.5 text-sm',
                  isSelected && 'bg-primary text-primary-foreground font-semibold',
                  !isSelected && 'hover:bg-accent hover:text-accent-foreground',
                  option.disabled && 'cursor-not-allowed opacity-40',
                )}
              >
                {option.label}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

const CustomDateRangePicker = ({
  value,
  onValueChange,
  className,
  applyLabel = 'Apply',
  resetLabel = 'Reset',
  onApply,
  onReset,
  showActions = true,
  numberOfMonths = 1,
  locale,
}: CustomDateRangePickerProps) => {
  const { i18n } = useTranslation();
  const currentLocale = locale || (i18n.language === 'ar' ? arEG : enGB);
  const [dateRange, setDateRange] = React.useState<DateRange | undefined>(value);

  // Initialize the displayed month from the selected range's start date so that
  // reopening the picker lands on the month the user previously selected rather
  // than always jumping back to the current month.
  const [displayMonth, setDisplayMonth] = React.useState<Date>(() => value?.from ?? new Date());

  const { startMonth, endMonth } = React.useMemo(() => {
    const currentYear = new Date().getFullYear();

    return {
      startMonth: new Date(2000, 0),
      endMonth: new Date(currentYear, 11),
    };
  }, []);

  React.useEffect(() => {
    setDateRange(value);
    // When the value changes externally (e.g. filter is applied and reopened),
    // sync the displayed month to the start of the selected range.
    if (value?.from) {
      setDisplayMonth(value.from);
    }
  }, [value]);

  const handleDateRangeSelect = (range: DateRange | undefined) => {
    setDateRange(range);
    onValueChange?.(range);
    // Keep the displayed month in sync with the start of the newly selected range
    if (range?.from) {
      setDisplayMonth(range.from);
    }
  };

  const handleApply = () => {
    onApply?.(dateRange);
  };

  const handleReset = () => {
    setDateRange(undefined);
    setDisplayMonth(new Date());
    onValueChange?.(undefined);
    onReset?.();
  };

  return (
    <div className={cn('flex flex-col gap-4', className)}>
      {/* Calendar */}
      <Calendar
        mode='range'
        selected={dateRange}
        onSelect={handleDateRangeSelect}
        month={displayMonth}
        onMonthChange={setDisplayMonth}
        numberOfMonths={numberOfMonths}
        captionLayout='dropdown'
        startMonth={startMonth}
        endMonth={endMonth}
        locale={currentLocale}
        className='w-full'
        components={{ MonthsDropdown: CaptionDropdown, YearsDropdown: CaptionDropdown }}
      />

      {/* Action Buttons */}
      {showActions && (
        <div className='flex items-center justify-end gap-4'>
          {dateRange?.from && (
            <Button
              type='button'
              variant='ghost'
              className='text-primary-500 hover:text-primary-600 h-10 px-0 text-base leading-5.25 font-normal underline hover:bg-transparent'
              onClick={handleReset}
            >
              {resetLabel}
            </Button>
          )}
          <Button
            type='button'
            className='bg-primary-500 text-primary-50 hover:bg-primary-600 h-10 px-6 text-base leading-5.25 font-normal shadow-[0px_4px_10px_0px_#0D3B2E12]'
            onClick={handleApply}
          >
            {applyLabel}
          </Button>
        </div>
      )}
    </div>
  );
};

export default CustomDateRangePicker;

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { InputTrimmer } from '@/utils/input';
import { Search, XIcon } from 'lucide-react';
import * as React from 'react';
import { useSearchParams } from 'react-router-dom';

export type CustomSearchFilter = Record<string, string | undefined>;

// Allows Latin letters, Arabic letters, numbers, spaces, and - _ . ,
// Strips everything else (&, <, >, ;, %, /, \, {, }, quotes, etc).
const DEFAULT_ALLOWED_CHARS_PATTERN = /[^a-zA-Z0-9\u0600-\u06FF\s]/g;
function sanitizeInput(value: string, pattern: RegExp = DEFAULT_ALLOWED_CHARS_PATTERN) {
  return value.replace(pattern, '');
}

type CustomSearchBarProps = {
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  onFilterChange?: (filter: CustomSearchFilter) => void;
  searchParamName?: string;
  debounceMs?: number;
  placeholder?: string;
  ariaLabel?: string;
  disabled?: boolean;
  wrapperClassName?: string;
  inputClassName?: string;
  showClearButton?: boolean;
  /** Override which characters are allowed. Defaults to letters, numbers, spaces, and - _ . , ' & */
  allowedCharsPattern?: RegExp;
};

function CustomSearchBar({
  value,
  defaultValue = '',
  onValueChange,
  onFilterChange,
  searchParamName = 'search',
  debounceMs = 400,
  placeholder = 'Search...',
  ariaLabel = 'Search',
  disabled,
  wrapperClassName,
  inputClassName,
  showClearButton = true,
  allowedCharsPattern = DEFAULT_ALLOWED_CHARS_PATTERN,
}: CustomSearchBarProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [internalValue, setInternalValue] = React.useState(defaultValue);
  const searchValue =
    value ?? (searchParamName ? (searchParams.get(searchParamName) ?? '') : internalValue);

  React.useEffect(() => {
    if (!onFilterChange) return;

    const timeoutId = window.setTimeout(() => {
      const trimmedValue = searchValue.trim();

      onFilterChange({
        [searchParamName]: trimmedValue || undefined,
      });
    }, debounceMs);

    return () => window.clearTimeout(timeoutId);
  }, [debounceMs, onFilterChange, searchParamName, searchValue]);

  const updateValue = (nextValue: string) => {
    if (value === undefined && !searchParamName) setInternalValue(nextValue);
    onValueChange?.(nextValue);

    if (searchParamName) {
      const newSearchParams = new URLSearchParams(searchParams);

      if (nextValue) {
        newSearchParams.set(searchParamName, nextValue);
      } else {
        newSearchParams.delete(searchParamName);
      }

      newSearchParams.set('pageNumber', '1');
      setSearchParams(newSearchParams);
    }
  };

  return (
    <div className={cn('relative w-full', wrapperClassName)}>
      <Search
        className={`text-muted-foreground pointer-events-none absolute inset-s-3 top-1/2 size-4 -translate-y-1/2`}
      />
      <Input
        aria-label={ariaLabel}
        className={cn(
          'min-h-12 rounded border-neutral-50! bg-white! px-9 ltr:pl-9! rtl:pr-9!',
          inputClassName,
        )}
        disabled={disabled}
        onChange={(event) => {
          const rawValue = event.target.value;
          const sanitized = sanitizeInput(rawValue, allowedCharsPattern);
          const finalValue =
            typeof sanitized === 'string' ? (InputTrimmer(sanitized) as string) : sanitized;

          event.currentTarget.value = finalValue;
          updateValue(finalValue);
        }}
        placeholder={placeholder}
        value={searchValue}
      />
      {showClearButton && searchValue ? (
        <Button
          aria-label='Clear search'
          className='absolute inset-e-1 top-1/2 size-7 -translate-y-1/2'
          disabled={disabled}
          onClick={() => updateValue('')}
          size='icon-sm'
          type='button'
          variant='ghost'
        >
          <XIcon />
        </Button>
      ) : null}
    </div>
  );
}

export default CustomSearchBar;

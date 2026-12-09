import { useEffect, useMemo, useRef, useState } from 'react';
import type { MouseEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronDown, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import BlogIcons from '@/components/shared/icons/blog-icons/BlogIcons';
import { useDirection } from '@/i18n/useDirection';
import { cn } from '@/lib/utils';
import type { FilterConfig, FilterValues, FilterValidationErrors } from './filter.types';
import { getActiveFilterCount, hasActiveFilters, validateFilterValues } from './filter.utils';
import { FilterSection } from './FilterSection';
import { FilterFieldRenderer } from './FilterFieldRenderer';

export type FilterProps = {
  filters: FilterConfig[];
  value?: FilterValues;
  defaultValue?: FilterValues;
  onApply?: (values: FilterValues) => void;
  onReset?: () => void;
  title?: string;
  triggerVariant?: 'default' | 'compact';
  triggerClassName?: string;
  contentClassName?: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
};

const triggerStyles = {
  default:
    'min-h-12 rounded-[4px] border-neutral-50 bg-white px-4 py-2 text-base leading-[21px] font-normal text-neutral-900 shadow-[0px_4px_20px_0px_#0018A312] hover:bg-neutral-50',
  compact:
    'min-h-12 rounded-[4px] border-neutral-50 bg-white px-4 py-2 text-base leading-[21px] font-normal text-neutral-900 shadow-[0px_4px_20px_0px_#0018A312] hover:bg-neutral-50',
};

export const Filter = ({
  filters,
  value,
  defaultValue = {},
  onApply,
  onReset,
  title,
  triggerVariant = 'default',
  triggerClassName,
  contentClassName,
  open: controlledOpen,
  onOpenChange: setControlledOpen,
}: FilterProps) => {
  const { t } = useTranslation();
  const direction = useDirection();
  const [internalOpen, setInternalOpen] = useState(false);
  const [appliedValues, setAppliedValues] = useState<FilterValues>(value || defaultValue);
  const [draftValues, setDraftValues] = useState<FilterValues>(value || defaultValue);
  const [errors, setErrors] = useState<FilterValidationErrors>({});

  const isControlledOpen = controlledOpen !== undefined;
  const isOpen = isControlledOpen ? controlledOpen : internalOpen;
  const isOpenRef = useRef(isOpen);
  isOpenRef.current = isOpen;

  const syncDraftFromApplied = () => {
    const current = value !== undefined ? value : appliedValues;
    setDraftValues(current);
    setErrors({});
  };

  const handleOpenChange = (nextOpen: boolean) => {
    if (nextOpen) syncDraftFromApplied();
    if (!isControlledOpen) setInternalOpen(nextOpen);
    setControlledOpen?.(nextOpen);
  };

  useEffect(() => {
    if (!isOpen) return;

    const containers = document.querySelectorAll<HTMLElement>('[data-page-scroll-container]');
    const previousOverflow = new Map<HTMLElement, string>();

    containers.forEach((container) => {
      previousOverflow.set(container, container.style.overflow);
      container.style.overflow = 'hidden';
    });

    return () => {
      containers.forEach((container) => {
        container.style.overflow = previousOverflow.get(container) ?? '';
      });
    };
  }, [isOpen]);

  // Follow external value changes. Draft is only replaced while the popover is
  // closed, so Apply can close without flashing the previous selection.
  useEffect(() => {
    if (value === undefined) return;

    setAppliedValues(value);
    if (!isOpenRef.current) {
      setDraftValues(value);
    }
  }, [value]);

  const activeCount = useMemo(() => getActiveFilterCount(appliedValues), [appliedValues]);
  const isFilterActive = activeCount > 0;
  const hasDraftActive = useMemo(() => hasActiveFilters(draftValues), [draftValues]);

  const displayTitle = title || t('users.filters.title', 'Filter');

  const chipLabel = useMemo(() => {
    if (!isFilterActive) return displayTitle;
    if (activeCount === 1) {
      return t('users.filters.oneFilter', '1 filter');
    }
    return t('users.filters.manyFilters', {
      count: activeCount,
      defaultValue: `${activeCount} filters`,
    });
  }, [isFilterActive, activeCount, displayTitle, t]);

  const handleFieldChange = (key: string, fieldValue: any) => {
    setDraftValues((prev) => ({
      ...prev,
      [key]: fieldValue,
    }));
    if (errors[key]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  const handleApplyClick = () => {
    const validationErrors = validateFilterValues(draftValues, filters);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setAppliedValues(draftValues);
    onApply?.(draftValues);
    handleOpenChange(false);
  };

  const handleResetClick = () => {
    setDraftValues({});
    setAppliedValues({});
    setErrors({});
    onReset?.();
    onApply?.({});
  };

  const handleClearAppliedClick = (event: MouseEvent) => {
    event.stopPropagation();
    event.preventDefault();
    setDraftValues({});
    setAppliedValues({});
    setErrors({});
    onReset?.();
    onApply?.({});
  };

  return (
    <Popover
      modal
      open={isOpen}
      onOpenChange={handleOpenChange}
    >
      <PopoverTrigger asChild>
        <Button
          type='button'
          variant='outline'
          className={cn(
            'items-center justify-center gap-2',
            triggerStyles[triggerVariant],
            triggerClassName,
          )}
        >
          <span className='relative inline-flex'>
            <BlogIcons name='filter' />
            {isFilterActive ? (
              <span className='bg-error-500 border-error-50 absolute top-0 -left-0.5 size-1.5 rounded-full border' />
            ) : null}
          </span>

          <span className='type-body-md text-neutral-900'>{chipLabel}</span>

          {isFilterActive ? (
            <span
              role='button'
              aria-label={t('users.filters.clear', 'Clear')}
              className='inline-flex items-center'
              onPointerDown={(event) => event.stopPropagation()}
              onClick={handleClearAppliedClick}
            >
              <X className='size-5 text-neutral-900' />
            </span>
          ) : (
            <ChevronDown className='size-5 text-neutral-900' />
          )}
        </Button>
      </PopoverTrigger>

      <PopoverContent
        dir={direction}
        align='start'
        sideOffset={8}
        collisionPadding={16}
        className={cn(
          'flex max-h-[min(var(--radix-popper-available-height,100dvh),calc(100dvh-2rem))] w-[min(360px,calc(100vw-2rem))] min-w-[321px] flex-col gap-0 overflow-hidden rounded-[4px] border border-neutral-50 bg-white p-0 text-base shadow-[0px_4px_20px_0px_#0018A312] ring-0',
          contentClassName,
        )}
      >
        <div className='shrink-0 border-b border-[#EAEBEB99] px-4 py-3 opacity-90'>
          <h3 className='text-base leading-6 font-bold text-neutral-900'>{displayTitle}</h3>
        </div>

        <div className='min-h-0 flex-1 space-y-0 overflow-y-auto px-4 py-2'>
          {filters.map((config, index) => {
            const sectionTitle = config.labelKey ? t(config.labelKey) : config.label;
            const isLast = index === filters.length - 1;

            return (
              <FilterSection
                key={config.key}
                title={sectionTitle}
                showDivider={!isLast}
              >
                <FilterFieldRenderer
                  config={config}
                  value={draftValues[config.key]}
                  error={errors[config.key]}
                  onChange={(val) => handleFieldChange(config.key, val)}
                />
              </FilterSection>
            );
          })}
        </div>

        <div className='mt-0.5 flex shrink-0 items-center justify-end gap-4 border-t border-[#EAEBEB99] px-4 pt-2 pb-3'>
          {hasDraftActive && (
            <Button
              type='button'
              variant='ghost'
              className='text-primary-500 hover:text-primary-600 h-10 px-0 text-base leading-[21px] font-normal underline hover:bg-transparent'
              onClick={handleResetClick}
            >
              {t('users.filters.reset', 'Reset')}
            </Button>
          )}

          <Button
            type='button'
            className='bg-primary-500 text-primary-50 hover:bg-primary-600 h-10 rounded-[4px] px-4 text-base leading-[21px] font-normal shadow-[0px_4px_10px_0px_#0D3B2E12]'
            onClick={handleApplyClick}
          >
            {t('users.filters.apply', 'Apply')}
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
};

'use client';

import * as React from 'react';
import { StoreIcon } from '../store/icons';

function Spinner() {
  return <span aria-hidden='true' className='size-6 animate-spin rounded-full border-2 border-current border-e-transparent' />;
}

function FileIcon() {
  return (
    <svg aria-hidden='true' className='size-8 shrink-0' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='1.8'>
      <path d='M6 3.75h8l4 4v12.5H6z' />
      <path d='M14 3.75v4h4M9 13h6M9 16.5h6' />
    </svg>
  );
}

function PlayIcon() {
  return (
    <svg aria-hidden='true' className='size-7 fill-current drop-shadow' viewBox='0 0 24 24'>
      <path d='M8 5.5v13l11-6.5z' />
    </svg>
  );
}

export type MediaUploadKind = 'image' | 'video' | 'file';

export type MediaUploadItem = {
  key: string;
  name: string;
  kind: MediaUploadKind;
  src?: string;
  file?: File;
  fit?: 'cover' | 'contain';
  fieldPath?: string;
};

export type MediaUploadProps = {
  items: MediaUploadItem[];
  accept?: string;
  multiple?: boolean;
  maxCount?: number;
  aspectRatio?: string;
  addLabel: string;
  changeLabel: string;
  removeLabel: string;
  disabled?: boolean;
  addDisabled?: boolean;
  hideAdd?: boolean;
  allowAdd?: boolean;
  allowReplace?: boolean;
  allowRemove?: boolean;
  addFieldPath?: string;
  loadingIndex?: number;
  loadingAdd?: boolean;
  className?: string;
  itemClassName?: string;
  invalid?: boolean;
  onSelect: (files: File[], replaceIndex?: number) => void | Promise<void>;
  onRemove: (index: number) => void;
};

function MediaThumbnail({
  item,
  changeLabel,
  removeLabel,
  aspectRatio,
  disabled,
  canReplace,
  canRemove,
  loading,
  className,
  onChange,
  onRemove,
}: {
  item: MediaUploadItem;
  changeLabel: string;
  removeLabel: string;
  aspectRatio: string;
  disabled: boolean;
  canReplace: boolean;
  canRemove: boolean;
  loading: boolean;
  className?: string;
  onChange: () => void;
  onRemove: (event: React.MouseEvent<HTMLButtonElement>) => void;
}) {
  const objectUrl = React.useMemo(
    () => item.file ? URL.createObjectURL(item.file) : undefined,
    [item.file],
  );
  React.useEffect(() => () => {
    if (objectUrl) URL.revokeObjectURL(objectUrl);
  }, [objectUrl]);

  const src = objectUrl ?? item.src;
  const thumbnailWidth = aspectRatio === '1' ? '6rem' : '9rem';

  return (
    <div
      className={`group relative shrink-0 overflow-hidden rounded-md border border-border bg-muted ${className ?? ''}`}
      style={{ aspectRatio, width: thumbnailWidth }}
      aria-busy={loading}
    >
      <button
        aria-label={`${changeLabel}: ${item.name}`}
        data-field-path={item.fieldPath}
        className='absolute inset-0 z-0 grid place-items-center overflow-hidden border-0 bg-transparent p-0 text-inherit focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed'
        disabled={disabled || !canReplace}
        onClick={onChange}
        type='button'
      >
        {item.kind === 'image' && src ? (
          <img
            alt=''
            className={`size-full ${item.fit === 'contain' ? 'object-contain' : 'object-cover'}`}
            src={src}
          />
        ) : item.kind === 'video' && src ? (
          <>
            <video
              aria-hidden='true'
              className='size-full object-cover'
              muted
              onLoadedMetadata={(event) => {
                const video = event.currentTarget;
                if (video.duration > 0) video.currentTime = Math.min(0.1, video.duration / 2);
              }}
              playsInline
              preload='metadata'
              src={src}
            />
            <span className='absolute inset-0 grid place-items-center bg-black/20 text-white'>
              <PlayIcon />
            </span>
          </>
        ) : (
          <span className='flex size-full flex-col items-center justify-center gap-2 p-2 text-center'>
            <FileIcon />
            <span className='line-clamp-2 w-full break-words text-xs font-medium'>{item.name}</span>
          </span>
        )}
        <span className='pointer-events-none absolute inset-0 grid place-items-center bg-black/55 text-sm font-semibold text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100'>
          {loading ? <Spinner /> : changeLabel}
        </span>
        {loading && (
          <span className='pointer-events-none absolute inset-0 z-10 grid place-items-center bg-black/45 text-white'>
            <Spinner />
          </span>
        )}
      </button>
      <button
        aria-label={`${removeLabel}: ${item.name}`}
        className='absolute end-1 top-1 z-20 inline-grid size-7 place-items-center rounded-full bg-background/95 text-foreground shadow-sm transition-colors hover:bg-destructive hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50'
        disabled={disabled || !canRemove}
        onClick={onRemove}
        type='button'
      >
        <StoreIcon name='trash-2' />
      </button>
    </div>
  );
}

export default function MediaUpload({
  items,
  accept,
  multiple = false,
  maxCount = Number.POSITIVE_INFINITY,
  aspectRatio = '1',
  addLabel,
  changeLabel,
  removeLabel,
  disabled = false,
  addDisabled = false,
  hideAdd = false,
  allowAdd = true,
  allowReplace = true,
  allowRemove = true,
  addFieldPath,
  loadingIndex,
  loadingAdd = false,
  className,
  itemClassName,
  invalid = false,
  onSelect,
  onRemove,
}: MediaUploadProps) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const replaceIndex = React.useRef<number | undefined>(undefined);
  const canAdd = allowAdd && !hideAdd && items.length < maxCount && (multiple || items.length === 0);
  const thumbnailWidth = aspectRatio === '1' ? '6rem' : '9rem';

  const openPicker = (index?: number) => {
    if (disabled || !inputRef.current) return;
    replaceIndex.current = index;
    inputRef.current.dataset.fieldPath =
      (index === undefined ? addFieldPath : items[index]?.fieldPath) ?? '';
    inputRef.current.multiple = index === undefined && multiple;
    inputRef.current.click();
  };

  return (
    <div
      aria-busy={loadingAdd || loadingIndex !== undefined}
      aria-invalid={invalid || undefined}
      className={`flex flex-wrap items-start gap-3 ${className ?? ''}`}
    >
      {items.map((item, index) => (
        <MediaThumbnail
          key={item.key}
          item={item}
          changeLabel={changeLabel}
          removeLabel={removeLabel}
          aspectRatio={aspectRatio}
          disabled={disabled}
          canReplace={allowReplace}
          canRemove={allowRemove}
          loading={loadingIndex === index}
          className={itemClassName}
          onChange={() => openPicker(index)}
          onRemove={(event) => {
            event.stopPropagation();
            onRemove(index);
          }}
        />
      ))}
      {canAdd && (
        <button
          aria-label={addLabel}
          data-field-path={addFieldPath}
          className='inline-flex shrink-0 flex-col items-center justify-center gap-2 rounded-md border-2 border-dashed border-border bg-background px-2 text-sm font-medium text-muted-foreground transition-colors hover:border-primary hover:bg-primary/5 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50'
          data-media-add='true'
          disabled={disabled || addDisabled}
          onClick={() => openPicker()}
          style={{ aspectRatio, width: thumbnailWidth }}
          type='button'
        >
          {loadingAdd ? (
            <Spinner />
          ) : (
            <StoreIcon name='add' />
          )}
          <span>{addLabel}</span>
        </button>
      )}
      <input
        accept={accept}
        aria-label={addLabel}
        className='sr-only'
        data-field-path={addFieldPath}
        disabled={disabled}
        onChange={(event) => {
          const files = Array.from(event.currentTarget.files ?? []);
          const targetIndex = replaceIndex.current;
          event.currentTarget.value = '';
          replaceIndex.current = undefined;
          event.currentTarget.dataset.fieldPath = addFieldPath ?? '';
          if (files.length) void onSelect(files, targetIndex);
        }}
        ref={inputRef}
        tabIndex={-1}
        type='file'
      />
    </div>
  );
}

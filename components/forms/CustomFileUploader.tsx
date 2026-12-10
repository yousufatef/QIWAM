import * as React from 'react';
import { toast } from '@/lib/toast';
import FieldLayout from './FieldLayout';
import FieldMessage from './FieldMessage';
import { formFieldStyles } from './form-field.styles';
import type { FieldBaseProps } from './field.types';
import type { FieldValues } from 'react-hook-form';
import MediaUpload, { type MediaUploadItem } from '@/components/shared/MediaUpload';
import { getCurrLocale } from '@/utils/language';

type CustomFileUploaderProps<TFieldValues extends FieldValues = FieldValues> =
  FieldBaseProps<TFieldValues> & {
    disabled?: boolean;
    maxSizeMB?: number;
    acceptedTypes?: string[];
    multiple?: boolean;
    maxCount?: number;
    aspectRatio?: string;
    objectFit?: 'cover' | 'contain';
    dropzoneClassName?: string;
    previewClassName?: string;
  };

const defaultAcceptedTypes = [
  'image/*',
  'video/*',
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
];

const getFileExtension = (file: File) => `.${file.name.split('.').pop()?.toLowerCase() ?? ''}`;

const isAcceptedFile = (file: File, acceptedTypes: string[]) => {
  if (!acceptedTypes.length) return true;

  return acceptedTypes.some((acceptedType) => {
    if (acceptedType.endsWith('/*')) {
      return file.type.startsWith(acceptedType.replace('*', ''));
    }

    if (acceptedType.startsWith('.')) {
      return getFileExtension(file) === acceptedType.toLowerCase();
    }

    return file.type === acceptedType;
  });
};

const getFileKey = (file: File) => `${file.name}-${file.size}-${file.lastModified}`;

const getUniqueFiles = (files: File[]) => {
  const fileMap = new Map<string, File>();
  files.forEach((file) => fileMap.set(getFileKey(file), file));
  return [...fileMap.values()];
};

const getFilesFromValue = (value: unknown, multiple: boolean) => {
  if (!value) return [];
  if (multiple && Array.isArray(value)) return value.filter((file): file is File => file instanceof File);
  if (value instanceof File) return [value];
  return [];
};

const getKind = (file: File): MediaUploadItem['kind'] =>
  file.type.startsWith('image/') ? 'image' : file.type.startsWith('video/') ? 'video' : 'file';

function CustomFileUploader<TFieldValues extends FieldValues = FieldValues>({
  control,
  name,
  label,
  helperText,
  required,
  optional,
  subLabel,
  wrapperClassName,
  labelClassName,
  disabled = false,
  maxSizeMB = 5,
  acceptedTypes = defaultAcceptedTypes,
  multiple = false,
  maxCount,
  aspectRatio,
  objectFit = 'cover',
  dropzoneClassName,
}: CustomFileUploaderProps<TFieldValues>) {
  const [uploadError, setUploadError] = React.useState('');
  const maxSizeBytes = maxSizeMB * 1024 * 1024;
  const acceptAttr = acceptedTypes.length ? acceptedTypes.join(',') : undefined;
  const isAr = getCurrLocale() === 'ar';

  return (
    <FieldLayout
      className={[formFieldStyles.root, wrapperClassName].filter(Boolean).join(' ')}
      control={control}
      hint={helperText}
      label={label}
      labelClassName={labelClassName}
      name={name}
      optional={optional}
      required={required}
      subLabel={subLabel}
    >
      {(field, fieldState) => {
        const files = getFilesFromValue(field.value, multiple);
        const items: MediaUploadItem[] = files.map((file, index) => ({
          key: getFileKey(file) + `-${index}`,
          name: file.name,
          kind: getKind(file),
          file,
          fit: objectFit,
        }));

        const validateAndSet = (incomingFiles: File[], replaceIndex?: number) => {
          setUploadError('');
          if (!incomingFiles.length) return;

          const current = getFilesFromValue(field.value, multiple);
          const available = replaceIndex === undefined
            ? (maxCount === undefined ? Number.POSITIVE_INFINITY : Math.max(0, maxCount - current.length))
            : 1;
          const candidates = replaceIndex === undefined ? incomingFiles : incomingFiles.slice(0, 1);
          const accepted: File[] = [];
          const rejected: string[] = [];

          candidates.forEach((file) => {
            if (!isAcceptedFile(file, acceptedTypes)) {
              rejected.push(`${file.name}: ${isAr ? 'نوع الملف غير مقبول.' : 'Invalid file type.'}`);
            } else if (file.size > maxSizeBytes) {
              rejected.push(`${file.name}: ${isAr ? `الحد الأقصى ${maxSizeMB} ميغابايت.` : `Maximum size is ${maxSizeMB} MB.`}`);
            } else if (accepted.length >= available) {
              rejected.push(`${file.name}: ${isAr ? 'تم الوصول إلى الحد الأقصى لعدد الملفات.' : 'Maximum file count reached.'}`);
            } else {
              accepted.push(file);
            }
          });

          if (accepted.length) {
            if (!multiple) {
              field.onChange(accepted[0]);
            } else if (replaceIndex !== undefined) {
              field.onChange(current.map((file, index) => index === replaceIndex ? accepted[0] : file));
            } else {
              field.onChange(getUniqueFiles([...current, ...accepted]));
            }
          }

          if (rejected.length) {
            const message = rejected.join('\n');
            toast({
              description: message,
              title: accepted.length
                ? (isAr ? 'لم يتم قبول بعض الملفات' : 'Some files were not accepted')
                : (isAr ? 'لم يتم قبول الملفات' : 'Files were not accepted'),
              variant: 'destructive',
            });
            setUploadError(message);
          }
        };

        const removeFile = (index: number) => {
          setUploadError('');
          if (!multiple) {
            field.onChange(null);
            return;
          }
          const updatedFiles = files.filter((_, fileIndex) => fileIndex !== index);
          field.onChange(updatedFiles.length ? updatedFiles : null);
        };

        return (
          <div className='flex flex-col gap-2'>
            <MediaUpload
              accept={acceptAttr}
              addLabel={isAr ? 'إضافة ملف' : 'Add file'}
              aspectRatio={aspectRatio}
              changeLabel={isAr ? 'تغيير' : 'Change'}
              className={dropzoneClassName}
              disabled={disabled || field.disabled}
              invalid={fieldState.invalid}
              items={items}
              maxCount={multiple ? maxCount : 1}
              multiple={multiple}
              onRemove={removeFile}
              onSelect={validateAndSet}
              removeLabel={isAr ? 'إزالة' : 'Remove'}
              itemClassName={previewClassName}
            />
            {uploadError ? <FieldMessage error={uploadError} /> : null}
          </div>
        );
      }}
    </FieldLayout>
  );
}

export default CustomFileUploader;

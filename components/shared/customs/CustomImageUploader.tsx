import * as React from 'react';
import imageCompression from 'browser-image-compression';
import { toast } from '@/lib/toast';
import FieldLayout from '@/components/forms/FieldLayout';
import FieldMessage from '@/components/forms/FieldMessage';
import { formFieldStyles } from '@/components/forms/form-field.styles';
import type { FieldBaseProps } from '@/components/forms/field.types';
import type { FieldPathByValue, FieldValues } from 'react-hook-form';
import { useFormContext, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import {
  ACCEPTED_IMAGE_FILE_TYPES,
  IMAGE_COMPRESSION_MAX_SIZE_MB,
  IMAGE_COMPRESSION_MAX_WIDTH_OR_HEIGHT,
  MAX_IMAGE_FILE_SIZE_BYTES,
} from '@/constants';
import {
  getImageFileSizeErrorMessage,
  getImageFileTypeErrorMessage,
  isAcceptedImageFile,
} from '@/utils/schemas';
import { getCurrLocale } from '@/utils/language';
import MediaUpload, { type MediaUploadItem } from '@/components/shared/MediaUpload';

type CustomImageUploaderProps<TFieldValues extends FieldValues = FieldValues> =
  FieldBaseProps<TFieldValues> & {
    disabled?: boolean;
    previewFieldName?: FieldPathByValue<TFieldValues, string | null | undefined>;
    aspectRatio?: string;
    objectFit?: 'cover' | 'contain';
  };

const getFileFromValue = (value: unknown) => (value instanceof File ? value : null);

const compressImageFile = async (file: File) => {
  if (file.type === 'image/gif') return file;

  const compressedBlob = await imageCompression(file, {
    maxSizeMB: IMAGE_COMPRESSION_MAX_SIZE_MB,
    maxWidthOrHeight: IMAGE_COMPRESSION_MAX_WIDTH_OR_HEIGHT,
    useWebWorker: true,
  });

  if (compressedBlob.size >= file.size) return file;

  return new File([compressedBlob], file.name, {
    lastModified: file.lastModified,
    type: compressedBlob.type || file.type,
  });
};

function CustomImageUploader<TFieldValues extends FieldValues = FieldValues>({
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
  previewFieldName,
  aspectRatio = '16 / 9',
  objectFit = 'cover',
}: CustomImageUploaderProps<TFieldValues>) {
  const [uploadError, setUploadError] = React.useState('');
  const [isCompressing, setIsCompressing] = React.useState(false);
  const processing = React.useRef(false);
  const acceptedTypes = [...ACCEPTED_IMAGE_FILE_TYPES];
  const { t } = useTranslation();
  const isAr = getCurrLocale() === 'ar';
  const { setValue, clearErrors, trigger } = useFormContext<TFieldValues>();
  const existingPreviewUrl = useWatch({
    control,
    name: previewFieldName,
  }) as string | null | undefined;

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
        const file = getFileFromValue(field.value);
        const item: MediaUploadItem | undefined = file
          ? {
              key: `${file.name}-${file.size}-${file.lastModified}`,
              name: file.name,
              kind: 'image',
              file,
              fit: objectFit,
            }
          : existingPreviewUrl
            ? {
                key: existingPreviewUrl,
                name: isAr ? 'الصورة الحالية' : 'Current image',
                kind: 'image',
                src: existingPreviewUrl,
                fit: objectFit,
              }
            : undefined;

        const validateAndSet = async (files: File[]) => {
          if (!files.length || processing.current) return;
          processing.current = true;
          setUploadError('');
          setIsCompressing(true);
          const selectedFile = files[0];

          try {
            if (!(await isAcceptedImageFile(selectedFile))) {
              const errorMsg = getImageFileTypeErrorMessage();
              toast({
                description: errorMsg,
                title: isAr ? 'لم يتم قبول الملف' : 'File not accepted',
                variant: 'destructive',
              });
              setUploadError(errorMsg);
              return;
            }

            let uploadFile: File;
            try {
              uploadFile = await compressImageFile(selectedFile);
            } catch (error) {
              console.error(error);
              const errorMsg = isAr
                ? 'تعذر ضغط الصورة. يرجى المحاولة مرة أخرى.'
                : 'Could not compress image. Please try again.';
              toast({
                description: errorMsg,
                title: isAr ? 'فشل رفع الملف' : 'Upload failed',
                variant: 'destructive',
              });
              setUploadError(errorMsg);
              return;
            }

            if (uploadFile.size > MAX_IMAGE_FILE_SIZE_BYTES) {
              const errorMsg = getImageFileSizeErrorMessage();
              toast({
                description: errorMsg,
                title: isAr ? 'لم يتم قبول الملف' : 'File not accepted',
                variant: 'destructive',
              });
              setUploadError(errorMsg);
              return;
            }

            field.onChange(uploadFile);
            clearErrors(name);
            void trigger(name);
          } finally {
            processing.current = false;
            setIsCompressing(false);
          }
        };

        const removeFile = () => {
          setUploadError('');
          field.onChange(null);
          if (previewFieldName) {
            setValue(previewFieldName, null, {
              shouldDirty: true,
              shouldTouch: true,
              shouldValidate: true,
            });
          }
          clearErrors(name);
          void trigger(name);
        };

        return (
          <div className='flex flex-col gap-2'>
            <MediaUpload
              accept={acceptedTypes.join(',')}
              addLabel={t('forms.labels.blog_cover_image')}
              aspectRatio={aspectRatio}
              changeLabel={isAr ? 'تغيير' : 'Change'}
              disabled={disabled || field.disabled || isCompressing}
              invalid={fieldState.invalid}
              items={item ? [item] : []}
              loadingAdd={isCompressing && !item}
              loadingIndex={isCompressing && item ? 0 : undefined}
              multiple={false}
              onRemove={removeFile}
              onSelect={validateAndSet}
              removeLabel={isAr ? 'إزالة' : 'Remove'}
            />
            {uploadError ? <FieldMessage error={uploadError} /> : null}
          </div>
        );
      }}
    </FieldLayout>
  );
}

export default CustomImageUploader;

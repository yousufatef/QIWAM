import * as React from 'react';
import { useTranslation } from 'react-i18next';
import type { FieldPathByValue, FieldValues } from 'react-hook-form';
import { useFormContext } from 'react-hook-form';
import FieldLayout from '@/components/forms/FieldLayout';
import FieldMessage from '@/components/forms/FieldMessage';
import { formFieldStyles } from '@/components/forms/form-field.styles';
import type { FieldBaseProps } from '@/components/forms/field.types';
import {
  ACCEPTED_DOCUMENT_FILE_EXTENSIONS,
  ACCEPTED_DOCUMENT_FILE_TYPES,
  MAX_DOCUMENT_FILE_SIZE_BYTES,
} from '@/constants';
import { toast } from '@/lib/toast';
import {
  getDocumentFileSizeErrorMessage,
  getDocumentFileTypeErrorMessage,
  isAcceptedDocumentFile,
} from '@/utils/schemas';
import { getCurrLocale } from '@/utils/language';
import MediaUpload, { type MediaUploadItem } from '@/components/shared/MediaUpload';

type CustomDocumentUploaderProps<TFieldValues extends FieldValues = FieldValues> =
  FieldBaseProps<TFieldValues> & {
    disabled?: boolean;
    /** Field name for the existing file URL (from server). */
    filePreviewName?: FieldPathByValue<TFieldValues, string | null | undefined>;
    /** Field name for the existing file extension (e.g. ".docx"). */
    fileExtensionName?: FieldPathByValue<TFieldValues, string | null | undefined>;
    /** Field name for the file display name from the server. */
    fileNameName?: FieldPathByValue<TFieldValues, string | null | undefined>;
  };

function CustomDocumentUploader<TFieldValues extends FieldValues = FieldValues>({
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
  filePreviewName,
  fileExtensionName,
  fileNameName,
}: CustomDocumentUploaderProps<TFieldValues>) {
  const [uploadError, setUploadError] = React.useState('');
  const [isValidating, setIsValidating] = React.useState(false);
  const validating = React.useRef(false);
  const { t } = useTranslation();
  const { clearErrors, trigger, watch, setValue } = useFormContext<TFieldValues>();
  const isAr = getCurrLocale() === 'ar';

  const filePreviewUrl: string | null = filePreviewName
    ? watch(filePreviewName) ?? null
    : null;
  const existingFileName: string | null = fileNameName
    ? watch(fileNameName) ?? null
    : null;
  const acceptedTypes = [...ACCEPTED_DOCUMENT_FILE_TYPES, ...ACCEPTED_DOCUMENT_FILE_EXTENSIONS];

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
        const file = field.value instanceof File ? field.value : null;
        const nameFromUrl = filePreviewUrl?.split('/').pop();
        const item: MediaUploadItem | undefined = file
          ? {
              key: `${file.name}-${file.size}-${file.lastModified}`,
              name: file.name,
              kind: 'file',
              file,
            }
          : filePreviewUrl
            ? {
                key: filePreviewUrl,
                name: existingFileName || nameFromUrl || t('forms.labels.current_file'),
                kind: 'file',
              }
            : undefined;

        const validateAndSet = async (files: File[]) => {
          if (!files.length || validating.current) return;
          validating.current = true;
          setUploadError('');
          setIsValidating(true);
          const selectedFile = files[0];

          try {
            if (!(await isAcceptedDocumentFile(selectedFile))) {
              const errorMsg = getDocumentFileTypeErrorMessage();
              toast({
                description: errorMsg,
                title: t('forms.labels.file_not_accepted'),
                variant: 'destructive',
              });
              setUploadError(errorMsg);
              return;
            }

            if (selectedFile.size > MAX_DOCUMENT_FILE_SIZE_BYTES) {
              const errorMsg = getDocumentFileSizeErrorMessage();
              toast({
                description: errorMsg,
                title: t('forms.labels.file_not_accepted'),
                variant: 'destructive',
              });
              setUploadError(errorMsg);
              return;
            }

            field.onChange(selectedFile);
            if (fileNameName) {
              setValue(fileNameName, selectedFile.name, {
                shouldDirty: true,
                shouldTouch: true,
                shouldValidate: true,
              });
            }
            clearErrors(name);
            void trigger(name);
          } finally {
            validating.current = false;
            setIsValidating(false);
          }
        };

        const removeFile = () => {
          setUploadError('');
          field.onChange(null);
          if (fileNameName) {
            setValue(fileNameName, null, {
              shouldDirty: true,
              shouldTouch: true,
              shouldValidate: true,
            });
          }
          clearErrors(name);
          void trigger(name);
        };

        const removeExistingFile = () => {
          const options = {
            shouldDirty: true,
            shouldTouch: true,
            shouldValidate: true,
          };
          if (filePreviewName) setValue(filePreviewName, null, options);
          if (fileExtensionName) setValue(fileExtensionName, null, options);
          if (fileNameName) setValue(fileNameName, null, options);
          setUploadError('');
          clearErrors(name);
          void trigger(name);
        };

        return (
          <div className='flex flex-col gap-2'>
            <MediaUpload
              accept={acceptedTypes.join(',')}
              addLabel={t('forms.labels.upload_document')}
              changeLabel={isAr ? 'تغيير' : 'Change'}
              disabled={disabled || field.disabled || isValidating}
              invalid={fieldState.invalid}
              items={item ? [item] : []}
              loadingAdd={isValidating && !item}
              loadingIndex={isValidating && item ? 0 : undefined}
              multiple={false}
              onRemove={file ? removeFile : removeExistingFile}
              onSelect={validateAndSet}
              removeLabel={t('forms.labels.remove_file')}
            />
            {uploadError ? <FieldMessage error={uploadError} /> : null}
          </div>
        );
      }}
    </FieldLayout>
  );
}

export default CustomDocumentUploader;

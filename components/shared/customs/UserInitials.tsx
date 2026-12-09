import { cn } from '@/lib/utils';

const getInitials = (name?: string) => {
  if (!name) return '';

  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.at(0)?.toUpperCase())
    .join('');
};

type UserInitialsProps = {
  name?: string;
  className?: string;
  avatarClassName?: string;
  textClassName?: string;
  classTopName?: string;
  roleName?: string;
  showName?: boolean;
  maxNameLength?: number;
};

export default function UserInitials({
  name = '',
  className,
  avatarClassName,
  classTopName,
  textClassName,
  roleName,
  showName = true,
  maxNameLength = 20,
}: UserInitialsProps) {
  const displayName = name.length > maxNameLength ? `${name.slice(0, maxNameLength)}...` : name;

  return (
    <div className={cn('flex items-center gap-2', classTopName)}>
      <div className={cn('flex size-10 shrink-0 items-center justify-center', className)}>
        <span
          className={cn(
            'bg-primary-500 text-primary-50 flex size-8 items-center justify-center rounded-full text-sm font-medium shadow-[0_4px_10px_rgba(13,59,46,0.07)]',
            avatarClassName,
          )}
        >
          {getInitials(name)}
        </span>
      </div>
      {showName && (
        <div className='flex flex-col'>
          <span className={cn('type-body-xs-semibold capitalize', textClassName)}>
            {displayName}
          </span>
          {roleName && <span className='type-body-xs text-neutral-400'>{roleName}</span>}
        </div>
      )}
    </div>
  );
}

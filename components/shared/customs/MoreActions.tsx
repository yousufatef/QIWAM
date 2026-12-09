import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/DropdownMenu';
import { useDirection } from '@/i18n/useDirection';
import { cn } from '@/lib/utils';
import type { AppPermissions } from '@/modules/roles/types/permissions-types';
import { MoreVertical } from 'lucide-react';
import { WithPermissions } from '../permissions/WithPermissions';

export type Action = {
  onClick: () => void;
  text: string;
  icon: React.ReactNode;
  permissions?: AppPermissions[];
  variant?: 'default' | 'destructive';
  disabled?: boolean;
};

type MoreActionsProps = {
  actions: Action[];
  className?: string;
};

export default function MoreActions({ actions, className }: MoreActionsProps) {
  const direction = useDirection();

  return (
    <DropdownMenu dir={direction}>
      <DropdownMenuTrigger asChild>
        <Button
          aria-label='Open row actions'
          size='icon-sm'
          variant='ghost'
          className={cn('', className)}
        >
          <MoreVertical />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align='end'
        className={cn('flex w-fit min-w-auto flex-col gap-1 p-2', className)}
      >
        {actions.map(({ onClick, text, variant, icon, permissions, disabled }, index) => (
          <WithPermissions
            key={`${index}-${text}`}
            permissions={permissions ?? []}
          >
            <DropdownMenuItem
              variant={variant}
              onClick={onClick}
              className='flex w-full min-w-27 items-center justify-start gap-2 px-2 py-2'
              dir={direction}
              disabled={disabled}
            >
              {icon}
              <span className='type-body-sm-semibold'>{text}</span>
            </DropdownMenuItem>
          </WithPermissions>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

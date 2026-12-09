import type { ComponentProps, ReactNode } from 'react';
import type { Sidebar } from '@/components/ui/sidebar';
import type { AppPermissions } from '@/modules/roles/types/permissions-types';

export type SidebarSide = ComponentProps<typeof Sidebar>['side'];

export type SubNavItem = {
  title: string;
  href: string;
  permissions?: AppPermissions[];
};

export type MainNavItem = SubNavItem & { icon: string };

export type CustomSidebarProps = {
  side?: SidebarSide;
};

export type NavItemProps = {
  to: string;
  icon: string;
  children: ReactNode;
  end?: boolean;
  permissions?: AppPermissions[];
};

export type ExpandableNavItemProps = {
  title: string;
  icon: string;
  items: readonly SubNavItem[];
  isOpen: boolean;
  onToggle: () => void;
};

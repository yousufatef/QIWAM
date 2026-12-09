import { useState } from 'react';
import sideLogo from '@/assets/svgs/side-logo.svg';
import { NavLink, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Sidebar, SidebarContent, SidebarFooter, SidebarHeader } from '@/components/ui/sidebar';
import { cn } from '@/lib/utils';
import SidebarUserMenu from './components/SidebarUserMenu';
import SidebarIcon from '@/components/layout/sidebar/icons/SidebarIcon';
import {
  getCatalogNavItems,
  getCmsNavItems,
  getContactNavItem,
  // getMainNavItems,
  getSettingsNavItems,
  getTransactionsNavItems,
} from './constants/sidebar.constants';
import type { CustomSidebarProps } from './types/sidebar.types';
import NavItem from './components/NavItem';
import ExpandableNavItem from './components/ExpandableNavItem';
import { useUser } from '@/hooks/auth/useUser';
import useUnreadNotificationCount from '@/modules/notification/hooks/useUnreadNotificationCount';

function SidebarLayout({ side = 'left' }: CustomSidebarProps) {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const { user } = useUser();
  const isCmsRoute = pathname.startsWith('/cms');
  const isSettingsRoute = pathname.startsWith('/settings');
  const isTransRoute = pathname.startsWith('/transaction');
  const isCatalogRoute = pathname.startsWith('/catalog');

  const [cmsOpen, setCmsOpen] = useState(isCmsRoute);
  const [transOpen, setTransOpen] = useState(isTransRoute);
  const [catalogOpen, setCatalogOpen] = useState(isCatalogRoute);

  const [prevIsCmsRoute, setPrevIsCmsRoute] = useState(isCmsRoute);
  const [prevIsTransRoute, setPrevIsTransRoute] = useState(isTransRoute);
  const [prevIsCatalogRoute, setPrevIsCatalogRoute] = useState(isCatalogRoute);

  const [settingsOpen, setSettingsOpen] = useState(isSettingsRoute);
  const [prevIsSettingsRoute, setPrevIsSettingsRoute] = useState(isSettingsRoute);
  // Sync state if pathname changes to trigger auto-expand
  if (isCmsRoute !== prevIsCmsRoute) {
    setPrevIsCmsRoute(isCmsRoute);
    if (isCmsRoute) setCmsOpen(true);
  }

  if (isTransRoute !== prevIsTransRoute) {
    setPrevIsTransRoute(isTransRoute);
    if (isTransRoute) setTransOpen(true);
  }

  if (isCatalogRoute !== prevIsCatalogRoute) {
    setPrevIsCatalogRoute(isCatalogRoute);
    if (isCatalogRoute) setCatalogOpen(true);
  }

  if (isSettingsRoute !== prevIsSettingsRoute) {
    setPrevIsSettingsRoute(isSettingsRoute);
    if (isSettingsRoute) setSettingsOpen(true);
  }

  // const mainNavItems = getMainNavItems(t);
  const contactNavItem = getContactNavItem(t);
  const cmsNavItems = getCmsNavItems(t);
  const transactionsItems = getTransactionsNavItems(t);
  const catalogNavItems = getCatalogNavItems(t);
  const settingsNavItems = getSettingsNavItems(t);
  const { data: unreadCount = 0 } = useUnreadNotificationCount();
  return (
    <Sidebar
      collapsible='offcanvas'
      side={side}
      className='bg-primary-900! border-r-0'
    >
      <SidebarHeader className='border-b-0 p-0'>
        <div className='flex h-29.75 flex-col items-center justify-center gap-3 py-9'>
          <img
            alt='Karat'
            className='w-full object-contain'
            src={sideLogo}
          />
        </div>
      </SidebarHeader>

      <SidebarContent className='gap-0 px-0 py-4'>
        <nav className='flex flex-col gap-0'>
          {/* Home */}
          <NavItem
            key='/'
            end={true}
            icon='home'
            to='/'
            permissions={undefined}
          >
            {t('sidebar.nav.home')}
          </NavItem>

          {/* Users */}
          <NavItem
            key='/users'
            end={false}
            icon='users'
            to='/users'
            permissions={['users.read']}
          >
            {t('sidebar.nav.users')}
          </NavItem>

          {/* Quotes & Orders — expandable group */}
          <ExpandableNavItem
            title={t('sidebar.nav.QuotesOrders')}
            icon='quotesOrders'
            items={transactionsItems}
            isOpen={transOpen}
            onToggle={() => setTransOpen((open) => !open)}
          />

          {/* Pricing Monitoring */}
          <NavItem
            key='/pricing'
            end={false}
            icon='pricing'
            to='/pricing'
            permissions={undefined}
          >
            {t('sidebar.nav.pricing')}
          </NavItem>
             {/* Catalog — expandable group */}
          <ExpandableNavItem
            title={t('sidebar.nav.catalog')}
            icon='catalog'
            items={catalogNavItems}
            isOpen={catalogOpen}
            onToggle={() => setCatalogOpen((open) => !open)}
          />

          {/* CMS — expandable group */}
          <ExpandableNavItem
            title={t('sidebar.nav.cms')}
            icon='docs'
            items={cmsNavItems}
            isOpen={cmsOpen}
            onToggle={() => setCmsOpen((open) => !open)}
          />

       

          {/* Contacts */}
          <NavItem
            icon={contactNavItem.icon}
            to={contactNavItem.href}
            permissions={contactNavItem.permissions}
          >
            {contactNavItem.title}
          </NavItem>

          {/* Settings — expandable group */}
          <ExpandableNavItem
            title={t('sidebar.nav.settings')}
            icon='settings'
            items={settingsNavItems}
            isOpen={settingsOpen}
            onToggle={() => setSettingsOpen((open) => !open)}
          />
        </nav>
      </SidebarContent>

      <SidebarFooter className='mt-auto gap-0 border-t border-white/10 bg-transparent p-0'>
        {/* <BudgetStatusIndicator /> */}

        <NavLink
          to='/notifications'
          className={({ isActive }) =>
            cn(
              'type-body-sm flex w-full items-center gap-3 px-4 py-3 text-white/90 transition-colors',
              isActive ? 'bg-white/10 font-medium text-white' : 'hover:bg-white/5',
            )
          }
        >
          <div className='flex size-5 items-center justify-center'>
            <SidebarIcon name='notifications' />
          </div>
          <span className='min-w-0 flex-1 truncate'>{t('sidebar.nav.notifications')}</span>
          {unreadCount > 0 && (
            <span className='type-body-xs bg-error-500 inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full px-1.5 text-white'>
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </NavLink>
        <NavLink
          to='/activity-log'
          className={({ isActive }) =>
            cn(
              'type-body-sm flex w-full items-center gap-3 px-4 py-3 text-white/90 transition-colors',
              isActive ? 'bg-white/10 font-medium text-white' : 'hover:bg-white/5',
            )
          }
        >
          <div className='flex size-5 items-center justify-center'>
            <SidebarIcon name='activity' />
          </div>
          <span className='min-w-0 flex-1 truncate'>{t('sidebar.nav.activityLog')}</span>
        </NavLink>

        <SidebarUserMenu
          name={user?.fullName ?? ''}
          role={user?.roleName ?? ''}
        />
      </SidebarFooter>
    </Sidebar>
  );
}

export default SidebarLayout;

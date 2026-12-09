import type { TFunction } from 'i18next';
import type { MainNavItem, SubNavItem } from '../types/sidebar.types';

export function getMainNavItems(t: TFunction): MainNavItem[] {
  return [
    { title: t('sidebar.nav.home'), href: '/', icon: 'home' },
    { title: t('sidebar.nav.users'), href: '/users', icon: 'users', permissions: ['users.read'] },
    // {
    //   title: t('sidebar.nav.transactions'),
    //   href: '/transactions',
    //   icon: 'transactions',
    //   permissions: ['transactions.read'],
    // },
    {
      title: t('sidebar.nav.pricing'),
      href: '/pricing',
      icon: 'pricing',
      // permissions: ['pricing.read'],
    },
  ];
}

export function getContactNavItem(t: TFunction): MainNavItem {
  return {
    title: t('sidebar.nav.contacts'),
    href: '/contacts',
    icon: 'contacts',
    permissions: ['contactus.read'],
  };
}

export function getCmsNavItems(t: TFunction): SubNavItem[] {
  return [
    { title: t('sidebar.cms.blogs'), href: '/cms/blogs', permissions: ['blogs.read'] },
    { title: t('sidebar.cms.faqs'), href: '/cms/faqs', permissions: ['faqs.read'] },
    { title: t('sidebar.cms.about'), href: '/cms/about', permissions: ['about.read'] },

    { title: t('sidebar.cms.policy'), href: '/cms/policy', permissions: ['privacy.read'] },
    { title: t('sidebar.cms.onboarding'), href: '/cms/onboarding' },
  ];
}

export function getTransactionsNavItems(t: TFunction): SubNavItem[] {
  return [
    {
      title: t('sidebar.cms.QuotationManagement'),
      href: '/transactions/quotations',
      permissions: ['quotations.read'],
    },
    {
      title: t('sidebar.cms.OrderManagements'),
      href: '/transactions/orders',
      permissions: ['orders.read'],
    },
    {
      title: t('sidebar.cms.paymentManagement'),
      href: '/transactions/payout',
      permissions: ['payout.read'],
    },
  ];
}

export function getCatalogNavItems(t: TFunction): SubNavItem[] {
  return [
    { title: t('sidebar.catalog.products'), href: '/catalog/products' },
    { title: t('sidebar.catalog.categories'), href: '/catalog/categories' },
  ];
}

export function getSettingsNavItems(t: TFunction): SubNavItem[] {
  return [
    { title: t('sidebar.settings.admins'), href: '/settings/admins', permissions: ['admins.read'] },
    { title: t('sidebar.settings.roles'), href: '/settings/roles', permissions: ['roles.read'] },
    // {
    //   title: t('sidebar.nav.suspensions'),
    //   href: '/settings/suspensions',
    //   permissions: ['suspension-reasons.read'],
    // },
    {
      title: t('sidebar.settings.notificationConfiguration'),
      href: '/settings/notification-configuration',
      permissions: ['pricenotifications.read'],
    },
    {
      title: t('sidebar.settings.systemConfigurations'),
      href: '/settings/system-configurations',
      permissions: ['feetaxrules.read'],
    },
  ];
}

import { copy } from './catalog'
import type { Copy } from '../lib/catalog/types'

export const policySlugs = ['privacy-policy', 'terms-and-conditions', 'shipping-and-delivery', 'returns-and-refunds'] as const
export const supportSlugs = ['contact', 'support'] as const
export type StoreInformationSlug = typeof policySlugs[number] | typeof supportSlugs[number]

type StoreInformationPage = { title: Copy; summary: Copy; section: 'policy' | 'support' }

export const storeInformation: Record<StoreInformationSlug, StoreInformationPage> = {
  'privacy-policy': {
    title: copy('Privacy Policy', 'سياسة الخصوصية'),
    summary: copy('The privacy policy is awaiting approval before publication.', 'سياسة الخصوصية بانتظار الاعتماد قبل نشرها.'),
    section: 'policy',
  },
  'terms-and-conditions': {
    title: copy('Terms & Conditions', 'الشروط والأحكام'),
    summary: copy('The terms and conditions are awaiting approval before publication.', 'الشروط والأحكام بانتظار الاعتماد قبل نشرها.'),
    section: 'policy',
  },
  'shipping-and-delivery': {
    title: copy('Shipping & Delivery Policy', 'سياسة الشحن والتوصيل'),
    summary: copy('Shipping and delivery terms are awaiting approval before publication.', 'شروط الشحن والتوصيل بانتظار الاعتماد قبل نشرها.'),
    section: 'policy',
  },
  'returns-and-refunds': {
    title: copy('Return & Refund Policy', 'سياسة الإرجاع واسترداد المبالغ'),
    summary: copy('Return and refund terms are awaiting approval before publication.', 'شروط الإرجاع واسترداد المبالغ بانتظار الاعتماد قبل نشرها.'),
    section: 'policy',
  },
  contact: {
    title: copy('Contact Us', 'اتصل بنا'),
    summary: copy('Customer contact details are pending approval.', 'بيانات التواصل مع العملاء بانتظار الاعتماد.'),
    section: 'support',
  },
  support: {
    title: copy('Customer Support', 'دعم العملاء'),
    summary: copy('Use order tracking to check the status of an existing order.', 'يمكنك استخدام خدمة تتبّع الطلب لمعرفة حالة طلبك.'),
    section: 'support',
  },
}

export const informationCopy = {
  policies: copy('Store policies', 'سياسات المتجر'),
  help: copy('Help and support', 'المساعدة والدعم'),
  tracking: copy('Track order', 'تتبّع الطلب'),
  trackingHint: copy('Have your order number and the mobile number used at checkout ready.',
    'جهّز رقم الطلب ورقم الموبايل الذي استخدمته عند إتمام الطلب.'),
  channels: copy('Contact channels', 'قنوات التواصل'),
  channelsPending: copy('Customer support channels are pending approval.', 'قنوات دعم العملاء بانتظار الاعتماد.'),
}

type VerifiedSupportDestination = { label: Copy; href: `mailto:${string}` | `tel:${string}` | `https://${string}` }

export const verifiedSupportDestinations: readonly VerifiedSupportDestination[] = []

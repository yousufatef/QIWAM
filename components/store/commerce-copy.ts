import type { Locale } from '@/lib/catalog/types'

export const commerceCopy = {
  en: {
    privateTitle: 'Save your private tracking link', privateHint: 'Check your order on any device without signing in. Your link works until 30 days after delivery or cancellation.',
    privacy: 'Anyone with the link can see your order details. Keep it private. Creating a new link replaces the previous one.',
    createLink: 'Create tracking link', generating: 'Creating your link…', ready: 'Your tracking link is ready.',
    linkFailed: 'We couldn’t create the link. Your order is safe.', retryLink: 'Try creating the link again',
    copyLink: 'Copy tracking link', shareLink: 'Share link', openLink: 'Track my order', copied: 'Tracking link copied.',
    shareFallback: 'Sharing is unavailable. The link has been copied.', manualCopy: 'Select and copy the link above.',
    expiredLink: 'This private tracking link has expired. Find your order using your order number and mobile number.',
    invalidLink: 'This private link is unavailable. You can still look up your order.',
    refreshStatus: 'Refresh status', orderDate: 'Order placed', deliveredOn: 'Delivered on', cancelledOn: 'Cancelled on',
    noOrder: 'No order is open on this device', unitPrice: 'Unit price', thanks: 'Thank you for shopping with Qiwam.',

    checkout: 'Checkout', contact: 'Contact information', name: 'Full name', phone: 'Egyptian mobile number', email: 'Email', optional: 'optional',
    delivery: 'Delivery', zone: 'Governorate', city: 'City or district', address: 'Street address and building', landmark: 'Landmark (optional)',
    notes: 'Delivery notes (optional)', chooseZone: 'Select a governorate', unavailable: 'Delivery is currently unavailable. Please check again later.',
    summary: 'Order summary', review: 'Review total', reviewing: 'Checking current prices and availability…', applyPromo: 'Promo code (optional)',
    subtotal: 'Subtotal', discount: 'Discount', shipping: 'Delivery fee', total: 'Total', free: 'Free', days: 'days',
    cod: 'Cash on delivery', codHint: 'Pay the total in cash when your order arrives.', place: 'Place COD order', submitting: 'Placing order…',
    placementUnavailable: 'You can review your total. Order placement is currently unavailable.',
    noBag: 'Your bag is empty.', back: 'Back to bag', remaining: 'Add this amount for free delivery:',
    changed: 'Prices or delivery terms changed. Review the updated total before placing your order.',
    bagChanged: 'Your bag was updated to match current prices and availability.',
    stock: 'Some items are no longer available in the requested quantity. Update your bag and try again.',
    badPromo: 'This promotion is unavailable for your order.', invalid: 'Check the highlighted customer or address details.',
    nameError: 'Enter a name with 2–80 characters.', phoneError: 'Enter a valid Egyptian mobile number.',
    phoneHint: 'Use this number with your order number to track your delivery.',
    emailError: 'Enter a valid email address.', cityError: 'Enter a city or district.', addressError: 'Enter a street address and building.',
    generic: 'We couldn’t complete that request. Try again.', missing: 'We couldn’t find an order with those details.',
    limited: 'Too many attempts. Try again in a few minutes.', tracking: 'Track order', number: 'Order number',
    lookup: 'Find order', loading: 'Loading…', timeline: 'Order timeline', confirmed: 'Order received',
    save: 'Save your order number to track it later using your mobile number.', finish: 'Your order has been received. We’ll review it before shipping.',
    trackHint: 'Enter your order number and the mobile number you used at checkout.', lookupAgain: 'Look up an order', courier: 'Courier',
    reference: 'Courier reference', destination: 'Delivery area', deliveryEstimate: 'Estimated delivery', invalidZone: 'Choose a governorate available for delivery.',
  },
  ar: {
    privateTitle: 'احتفظ برابط تتبّع طلبك', privateHint: 'تابع طلبك من أي جهاز من غير تسجيل دخول. يظل الرابط صالحًا حتى ٣٠ يومًا بعد تسليم الطلب أو إلغائه.',
    privacy: 'أي شخص معه الرابط يقدر يشوف تفاصيل طلبك، فاحتفظ به لنفسك. إنشاء رابط جديد يلغي الرابط السابق.',
    createLink: 'إنشاء رابط التتبّع', generating: 'جارٍ إنشاء الرابط…', ready: 'رابط التتبّع جاهز.',
    linkFailed: 'تعذّر إنشاء الرابط. طلبك محفوظ.', retryLink: 'إعادة محاولة إنشاء الرابط',
    copyLink: 'نسخ رابط التتبّع', shareLink: 'مشاركة الرابط', openLink: 'تتبّع طلبي', copied: 'تم نسخ رابط التتبّع.',
    shareFallback: 'المشاركة غير متاحة، فنسخنا الرابط لك.', manualCopy: 'حدّد الرابط بالأعلى وانسخه.',
    expiredLink: 'انتهت صلاحية رابط التتبّع الخاص بك. يمكنك متابعة طلبك برقم الطلب ورقم الموبايل.',
    invalidLink: 'رابط التتبّع غير متاح. ما زال بإمكانك البحث عن طلبك.',
    refreshStatus: 'تحديث الحالة', orderDate: 'تاريخ الطلب', deliveredOn: 'تاريخ التسليم', cancelledOn: 'تاريخ الإلغاء',
    noOrder: 'لا يوجد طلب مفتوح على هذا الجهاز', unitPrice: 'سعر الوحدة', thanks: 'شكرًا لتسوّقك مع قوام.',

    checkout: 'إتمام الطلب', contact: 'بيانات التواصل', name: 'الاسم بالكامل', phone: 'رقم الموبايل المصري', email: 'البريد الإلكتروني', optional: 'اختياري',
    delivery: 'التوصيل', zone: 'المحافظة', city: 'المدينة أو الحي', address: 'اسم الشارع ورقم المبنى', landmark: 'علامة مميزة (اختياري)',
    notes: 'ملاحظات التوصيل (اختياري)', chooseZone: 'اختر المحافظة', unavailable: 'التوصيل غير متاح حاليًا. حاول مرة أخرى لاحقًا.',
    summary: 'ملخص الطلب', review: 'راجع الإجمالي', reviewing: 'جارٍ التحقق من الأسعار والتوفر…', applyPromo: 'كود الخصم (اختياري)',
    subtotal: 'المجموع الفرعي', discount: 'الخصم', shipping: 'رسوم التوصيل', total: 'الإجمالي', free: 'مجاني', days: 'أيام',
    cod: 'الدفع عند الاستلام', codHint: 'ادفع إجمالي الطلب نقدًا عند الاستلام.', place: 'أكّد الطلب والدفع عند الاستلام', submitting: 'جارٍ إرسال الطلب…',
    placementUnavailable: 'يمكنك مراجعة الإجمالي. إرسال الطلبات غير متاح حاليًا.',
    noBag: 'حقيبتك فارغة.', back: 'العودة إلى الحقيبة', remaining: 'المبلغ المتبقي للحصول على توصيل مجاني:',
    changed: 'تغيّرت الأسعار أو شروط التوصيل. راجع الإجمالي المحدّث قبل تأكيد الطلب.',
    bagChanged: 'تم تحديث الحقيبة حسب الأسعار والتوفر الحاليين.',
    stock: 'بعض المنتجات غير متوفرة بالكمية المطلوبة. حدّث حقيبتك وحاول مرة أخرى.',
    badPromo: 'كود الخصم غير متاح لهذا الطلب.', invalid: 'راجع بيانات التواصل أو العنوان الموضّحة.',
    nameError: 'أدخل اسمًا من حرفين إلى ٨٠ حرفًا.', phoneError: 'أدخل رقم موبايل مصري صحيح.',
    phoneHint: 'استخدم هذا الرقم مع رقم الطلب لتتبّع التوصيل.',
    emailError: 'أدخل بريدًا إلكترونيًا صحيحًا.', cityError: 'أدخل اسم المدينة أو الحي.', addressError: 'أدخل اسم الشارع ورقم المبنى.',
    generic: 'تعذّر إكمال الطلب. حاول مرة أخرى.', missing: 'لم نجد طلبًا بهذه البيانات.',
    limited: 'محاولات كثيرة. حاول مرة أخرى بعد عدة دقائق.', tracking: 'تتبّع الطلب', number: 'رقم الطلب',
    lookup: 'ابحث عن الطلب', loading: 'جارٍ التحميل…', timeline: 'حالة الطلب', confirmed: 'تم استلام الطلب',
    save: 'احتفظ برقم الطلب لتتبعه لاحقًا باستخدام رقم الموبايل.', finish: 'استلمنا طلبك وسنراجعه قبل الشحن.',
    trackHint: 'أدخل رقم الطلب ورقم الموبايل المستخدم عند إتمامه.', lookupAgain: 'ابحث عن طلب', courier: 'شركة الشحن',
    reference: 'رقم الشحنة', destination: 'منطقة التوصيل', deliveryEstimate: 'مدة التوصيل المتوقعة', invalidZone: 'اختر محافظة متاحة للتوصيل.',
  },
} as const

export class CommerceRequestError extends Error {
  constructor(readonly code: string, readonly details: unknown) { super(code) }
}

export async function commerceRequest<T>(path: string, body: unknown, key?: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch('/api' + path, { method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(key ? { 'Idempotency-Key': key } : {}) },
    body: JSON.stringify(body), signal,
  })
  if (!response.ok) {
    const result = await response.json().catch(() => null)
    throw new CommerceRequestError(result?.error?.code ?? 'INTERNAL_ERROR', result?.error?.details)
  }
  return response.json() as Promise<T>
}

export function commerceMessage(error: unknown, locale: Locale) {
  const t = commerceCopy[locale]
  switch (error instanceof CommerceRequestError ? error.code : '') {
    case 'QUOTE_CHANGED': return t.changed
    case 'OUT_OF_STOCK': case 'QUANTITY_LIMIT': return t.stock
    case 'INVALID_PROMO': return t.badPromo
    case 'DELIVERY_UNAVAILABLE': return t.unavailable
    case 'DEMO_ORDER_PLACEMENT_DISABLED': case 'ORDER_PLACEMENT_DISABLED': return t.placementUnavailable
    case 'TRACKING_NOT_FOUND': return t.missing
    case 'TRACKING_RATE_LIMIT': return t.limited
    case 'INVALID_REQUEST': return t.invalid
    default: return t.generic
  }
}

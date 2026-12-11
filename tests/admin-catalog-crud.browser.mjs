import assert from 'node:assert/strict'
import { setTimeout as pause } from 'node:timers/promises'

// Run against an already migrated disposable loopback database with an owner account.
const origin = new URL(process.env.QAWAM_CRUD_BROWSER_ORIGIN ?? 'http://127.0.0.1:3191')
const debuggerOrigin = new URL(process.env.QAWAM_CRUD_BROWSER_DEBUGGER ?? 'http://127.0.0.1:9358')
assert.ok([origin, debuggerOrigin].every(url => url.hostname === '127.0.0.1'))
const email = process.env.QAWAM_CRUD_BROWSER_EMAIL
const password = process.env.QAWAM_CRUD_BROWSER_PASSWORD
assert.ok(email && password)

const target = await fetch(new URL('/json/new?about:blank', debuggerOrigin), { method: 'PUT' }).then(r => r.json())
const socket = new WebSocket(target.webSocketDebuggerUrl)
await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject })
const requests = new Map()
let id = 0
socket.onmessage = event => {
  const message = JSON.parse(event.data)
  const request = requests.get(message.id)
  if (!request) return
  requests.delete(message.id)
  if (message.error) request.reject(Error(message.error.message))
  else request.resolve(message.result)
}
function send(method, params = {}) {
  return new Promise((resolve, reject) => {
    requests.set(++id, { resolve, reject })
    socket.send(JSON.stringify({ id, method, params }))
  })
}
async function evaluate(expression) {
  const value = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
  if (value.exceptionDetails) throw Error(value.exceptionDetails.exception?.description ?? value.exceptionDetails.text)
  return value.result.value
}
const q = JSON.stringify
const modal = 'document.querySelector("dialog[open]")'
const form = 'document.querySelector("form")'
const missing = expression => '!(' + expression + ')'
const text = (scope, selector, name) => `[...(${scope})?.querySelectorAll(${q(selector)}) ?? []].find(e=>e.textContent.trim()===${q(name)})`
const button = (scope, name) => text(scope, 'button', name)
const label = (scope, name) => `(() => {
  const label=[...(${scope})?.querySelectorAll('label') ?? []].find(e=>e.textContent.trim().startsWith(${q(name)}));
  return label?.control ?? label?.querySelector('input,select,textarea');
})()`
const find = selector => `document.querySelector(${q(selector)})`
const byField = path => find(`[data-field-path="${path}"]`)
const section = name => `[...document.querySelectorAll('section')].find(e=>e.querySelector(':scope > .admin-page-heading h2')?.textContent.trim()===${q(name)})`
const menus = 'document.querySelector("[role=menu]")'
const more = name => `[...document.querySelectorAll('.admin-row-actions-trigger')].find(e=>e.getAttribute('aria-label').endsWith(' · '+${q(name)}))`
const hydrated = expression => `(() => {const e=${expression};return e && Object.keys(e).some(k=>k.startsWith('__reactProps'));})()`
const scopeInput = (scope, selector) => `(${scope})?.querySelector(${q(selector)})`
let step = 'setup'
async function until(expression) {
  for (let attempt = 0; attempt < 230; attempt++) {
    if (await evaluate('Boolean(' + expression + ')').catch(() => false)) return
    await pause(125)
  }
  const context = await evaluate(`({url:location.pathname, modal:${modal}?.innerText, alerts:[...document.querySelectorAll('[role=alert]')].map(e=>e.innerText),
    invalid:[...document.querySelectorAll('form :invalid')].map(e=>[e.labels?.[0]?.textContent,e.validationMessage])})`).catch(() => null)
  throw Error(step + ': ' + expression + ' ' + JSON.stringify(context))
}
async function click(expression) {
  await until(hydrated(expression))
  await evaluate(`(() => {
    const element=${expression};
    element.scrollIntoView({block:'center',behavior:'instant'});
    if (element.classList.contains('admin-row-actions-trigger')) {
      element.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,cancelable:true,button:0,pointerType:'mouse'}));
    } else element.click();
  })()`)
}
async function input(expression, value) {
  await until(hydrated(expression))
  await evaluate(`(() => {const e=${expression};Object.getOwnPropertyDescriptor(Object.getPrototypeOf(e),'value').set.call(e,${q(value)});
   e.dispatchEvent(new Event(e.tagName==='SELECT'?'change':'input',{bubbles:true}));})()`)
}
async function navigate(path) {
  await send('Page.navigate', { url: new URL(path, origin).href })
  await until('location.pathname===' + q(path.split('?')[0]) + ' && document.readyState!=="loading"')
  await until(`[...document.querySelectorAll('form, button, .admin-sidebar a')].some(e=>Object.keys(e).some(k=>k.startsWith('__reactProps')))`)
}
async function pair(scope, english, arabic) {
  await input(scopeInput(scope, 'input[lang=en]'), english)
  await input(scopeInput(scope, 'input[lang=ar]'), arabic)
}
async function menu(name, action) {
  await until(missing(modal))
  const entry = text(menus, '[role=menuitem]', action)
  for (let attempt = 0; attempt < 5 && !await evaluate('Boolean(' + entry + ')'); attempt++) {
    await click(more(name))
    await pause(150)
  }
  await click(entry)
}
async function submitDialog() {
  await click(scopeInput(modal, 'button[type=submit]'))
  await until(missing(modal))
}
async function view(name, expected, action = 'View') {
  await menu(name, action)
  await until(`${modal}?.innerText.includes(${q(expected)})`)
  await click(scopeInput(modal, '.admin-page-heading button'))
  await until(missing(modal))
}
async function cancelDelete(name, arabic = false) {
  await menu(name, arabic ? 'حذف' : 'Delete')
  await until(`${modal}?.innerText.includes(${q(name)})`)
  await click(button(modal, arabic ? 'إلغاء' : 'Cancel'))
  await until(missing(modal))
  await until(more(name))
}
async function remove(name, conflict) {
  await menu(name, 'Delete')
  await click(scopeInput(modal, '.q-button--destructive'))
  if (conflict) {
    await until(`${modal}?.querySelector('[role=alert]')?.innerText.includes(${q(conflict)})`)
    await click(button(modal, 'Cancel'))
    await until(more(name))
  } else {
    await until(missing(more(name)))
    await until(missing(modal))
  }
}
const token = Date.now().toString(36)
const dept = 'dept-' + token
const cat = 'cat-' + token
const brand = 'brand-' + token
const attribute = 'attr-' + token
const product = 'product-' + token
const sku = 'SKU-' + token
const categoryLabel = 'QA Category ' + token
const deptLabel = 'QA Department ' + token
const brandLabel = 'QA Brand ' + token
const attributeLabel = 'QA Material ' + token
const arabicAttributeLabel = 'مادة محدثة ' + token
const productLabel = 'QA Product ' + token
const typeLabel = 'Special container'
const usedOption = 'Revised glass'
const unusedOption = 'Unused material'
const assignmentLabel = attributeLabel + ' · Product'

try {
  await send('Page.enable')
  await navigate('/admin/login')
  const status = await evaluate(`fetch('/api/admin/login',{method:'POST',headers:{'Content-Type':'application/json'},body:${q(JSON.stringify({ email, password }))}}).then(r=>r.status)`)
  assert.equal(status, 200)
  await evaluate('document.cookie="qawam.admin.locale=en; path=/"')
  for (const row of [
    { area: 'departments', code: dept, label: deptLabel, ar: 'قسم اختبار ' + token },
    { area: 'categories', code: cat, label: categoryLabel, ar: 'فئة اختبار ' + token },
    { area: 'brands', code: brand, label: brandLabel, ar: 'علامة اختبار ' + token },
  ]) {
    step = row.area
    await navigate('/admin/' + row.area)
    await click(text('document', 'a.button, a', 'Create'))
    await until(`location.pathname.endsWith('/create/new') && ${form}`)
    await input(scopeInput(form, 'input[dir=ltr]:not([lang])'), row.code)
    await pair(form, row.label, row.ar)
    if (row.area === 'categories') await input(label(form, 'Department'), dept)
    await until(`${form}?.checkValidity()`)
    await click(button(form, 'Save'))
    await until('location.pathname.endsWith(' + q('/' + row.code) + ')')
    await navigate('/admin/' + row.area)
    await input(find('input[type=search]'), token)
    await view(row.label, row.code)
    await cancelDelete(row.label)
    await menu(row.label, 'Edit')
    await until(`location.pathname.endsWith(${q('/' + row.code)}) && ${form}`)
    await pair(form, row.label, row.ar + ' محدث')
    await click(button(form, 'Save'))
    await until('document.body.innerText.includes("Saved.")')
    console.log('Verified ' + row.area)
  }

  step = 'attribute definition and values'
  await navigate('/admin/attributes')
  await click(text('document', 'a', 'Create'))
  await input(scopeInput(form, 'input[dir=ltr]:not([lang])'), attribute)
  await pair(form, attributeLabel, 'مادة اختبار')
  await input(label(form, 'Data type'), 'single')
  for (const [code, en, ar] of [['glass', 'Glass', 'زجاج'], ['other', 'Alternate material', 'مادة بديلة'], ['spare', unusedOption, 'خيار غير مستخدم']]) {
    await click(button(section('Attribute values'), 'Create'))
    await input(scopeInput(modal, 'input[dir=ltr]:not([lang])'), code)
    await pair(modal, en, ar)
    await submitDialog()
    await until(more(en))
  }
  await click(button(form, 'Save'))
  await until('location.pathname.endsWith(' + q('/' + attribute) + ')')
  await view('Glass', 'زجاج')
  await menu('Glass', 'Edit')
  await pair(modal, usedOption, 'زجاج معدل')
  await submitDialog()
  await until(more(usedOption))
  await cancelDelete(unusedOption)
  await remove(unusedOption)
  await navigate('/admin/attributes')
  await view(attributeLabel, attribute)
  await cancelDelete(attributeLabel)
  await menu(attributeLabel, 'Edit')
  await until('location.pathname.endsWith(' + q('/' + attribute) + ')')
  await pair(form, attributeLabel, arabicAttributeLabel)
  await click(button(form, 'Save'))
  await until('document.body.innerText.includes("Saved.")')
  console.log('Verified attribute definition and values')

  step = 'product types and category assignments'
  await navigate('/admin/categories/' + cat)
  await click(button(section('Product types'), 'Create'))
  await input(scopeInput(modal, 'input[dir=ltr]:not([lang])'), 'custom')
  await pair(modal, 'Initial type', 'نوع مخصص')
  await submitDialog()
  await view('Initial type', 'custom')
  await menu('Initial type', 'Edit')
  await pair(modal, typeLabel, 'عبوة خاصة')
  await submitDialog()
  await until(more(typeLabel))
  await cancelDelete(typeLabel)
  await click(button(section('Category attribute assignments'), 'Create'))
  await input(label(modal, 'Attribute'), attribute)
  await submitDialog()
  await view(assignmentLabel, 'Optional')
  await menu(assignmentLabel, 'Edit')
  await input(label(modal, 'Display order'), '5')
  await submitDialog()
  await view(assignmentLabel, '5')
  await cancelDelete(assignmentLabel)
  console.log('Verified product types and assignments')

  step = 'product, variant, and images'
  await navigate('/admin/products')
  await click(text('document', 'a', 'Create'))
  await input(byField('product.slug'), product)
  await input(byField('product.category'), cat)
  await input(byField('product.type'), 'custom')
  await input(byField('product.brand'), brand)
  await input(byField('product.title.en'), productLabel)
  await input(byField('product.title.ar'), 'منتج الاختبار ' + token)
  await input(byField('product.attributes.' + attribute), 'glass')
  await click(button(section('Variants'), 'Create'))
  await input(byField('product.variants.0.sku'), sku)
  await input(byField('product.variants.0.price'), '100')
  await input(byField('product.variants.0.stock'), '4')
  async function image(field, name, arabic) {
    await click(button(byField(field), 'Create'))
    await input(label(modal, 'Image URL'), 'https://example.test/catalog-ui.png')
    await pair(modal, name, arabic)
    await submitDialog()
    await view(name, 'https://example.test/catalog-ui.png')
    await menu(name, 'Edit')
    await pair(modal, name + ' edited', arabic)
    await submitDialog()
    await cancelDelete(name + ' edited')
  }
  await image('product.images', 'Product image', 'صورة المنتج')
  await image('product.variants.0.images', 'Variant image', 'صورة المتغير')
  await click(button(form, 'Save draft'))
  await until('location.pathname.endsWith(' + q('/' + product) + ')')
  await navigate('/admin/inventory')
  await view(sku, productLabel)
  await cancelDelete(sku)
  await menu(sku, 'Edit')
  await until('location.pathname.endsWith(' + q('/' + product) + ')')
  const variantEditorUrl = await evaluate('location.pathname+location.search')
  await evaluate('document.cookie="qawam.admin.locale=ar; path=/"')
  await navigate(variantEditorUrl)
  await view(sku, '100', 'عرض')
  await cancelDelete(sku, true)
  for (const label of ['صورة المنتج', 'صورة المتغير']) {
    await view(label, 'https://example.test/catalog-ui.png', 'عرض')
    await cancelDelete(label, true)
  }
  await evaluate('document.cookie="qawam.admin.locale=en; path=/"')
  await navigate(variantEditorUrl)
  await view(sku, '100')
  await menu(sku, 'Edit')
  await input(byField('product.variants.0.price'), '105')
  await remove('Variant image edited')
  await remove('Product image edited')
  await click(button(form, 'Save draft'))
  await until('document.body.innerText.includes("Saved.")')
  await cancelDelete(sku)
  await view(sku, '105')
  await remove(sku)
  await navigate('/admin/products')
  await view(productLabel, product)
  await cancelDelete(productLabel)
  await menu(productLabel, 'Edit')
  await until('location.pathname.endsWith(' + q('/' + product) + ')')
  console.log('Verified product, variant, and image editors')

  step = 'dependent record conflicts'
  await navigate('/admin/departments')
  await remove(deptLabel, 'Move the linked')
  await navigate('/admin/categories')
  await remove(categoryLabel, 'Move the linked')
  await navigate('/admin/brands')
  await remove(brandLabel, 'assigned to products')
  await navigate('/admin/categories/' + cat)
  await remove(typeLabel, 'Reassign')
  await remove(assignmentLabel, 'still use')
  await navigate('/admin/attributes')
  await remove(attributeLabel, 'Unassign')
  await navigate('/admin/attributes/' + attribute)
  await remove(usedOption, 'Update the listed records')

  step = 'Arabic menus, dialogs, and cancel'
  await evaluate('document.cookie="qawam.admin.locale=ar; path=/"')
  for (const [route, name, expected] of [
    ['departments', 'قسم اختبار ' + token + ' محدث', dept],
    ['categories', 'فئة اختبار ' + token + ' محدث', cat],
    ['brands', 'علامة اختبار ' + token + ' محدث', brand],
    ['attributes', arabicAttributeLabel, attribute],
    ['attributes/' + attribute, 'زجاج معدل', 'glass'],
    ['categories/' + cat, 'عبوة خاصة', 'custom'],
    ['categories/' + cat, arabicAttributeLabel + ' · المنتج', arabicAttributeLabel],
    ['products', 'منتج الاختبار ' + token, product],
  ]) {
    await navigate('/admin/' + route)
    assert.equal(await evaluate('document.documentElement.dir'), 'rtl')
    await view(name, expected, 'عرض')
    await cancelDelete(name, true)
  }

  step = 'confirmed deletion and loading'
  await evaluate('document.cookie="qawam.admin.locale=en; path=/"')
  await navigate('/admin/products')
  await evaluate(`(() => {const original=window.fetch; window.crudDeleteCount=0; window.fetch=(url, init)=> {
    if(init?.method==='DELETE') { window.crudDeleteCount++; return new Promise(resolve=>setTimeout(()=>resolve(original(url,init)),700)); }
    return original(url,init);
  }})()`)
  await menu(productLabel, 'Delete')
  await click(scopeInput(modal, '.q-button--destructive'))
  await until(`${modal}?.querySelector('[aria-busy=true]')?.disabled && ${modal}?.querySelector('.q-button--secondary')?.disabled`)
  await until(missing(more(productLabel)))
  assert.equal(await evaluate('window.crudDeleteCount'), 1)
  await navigate('/admin/categories/' + cat)
  await remove(assignmentLabel)
  await remove(typeLabel)
  await navigate('/admin/categories')
  await remove(categoryLabel)
  await navigate('/admin/departments')
  await remove(deptLabel)
  await navigate('/admin/brands')
  await remove(brandLabel)
  await navigate('/admin/attributes')
  await remove(attributeLabel)
  console.log('Catalog browser CRUD passed for all ten record types.')
} finally {
  socket.close()
  await fetch(new URL('/json/close/' + target.id, debuggerOrigin)).catch(() => {})
}

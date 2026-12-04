import { storeInformationRoute } from '@/components/store/information-page'

const route = storeInformationRoute('terms-and-conditions')
export const generateMetadata = route.generateMetadata
export default route.Page

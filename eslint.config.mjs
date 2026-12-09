import { defineConfig, globalIgnores } from 'eslint/config'
import nextVitals from 'eslint-config-next/core-web-vitals'
import nextTypeScript from 'eslint-config-next/typescript'

export default defineConfig([
  ...nextVitals,
  ...nextTypeScript,
  globalIgnores([
    '.next/**',
    '.qawam-qa/**',
    'next-env.d.ts',
    'components/forms/**',
    'components/layout/**',
    'components/shared/customs/**',
    'components/shared/empty-states/**',
    'components/shared/error/**',
    'components/shared/filter/**',
    'components/shared/icons/**',
    'components/shared/loader/**',
    'components/shared/permissions/**',
  ]),
])

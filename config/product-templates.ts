import { categories } from './catalog.ts'

export const productTemplates = Object.entries(categories).flatMap(([category, definition]) =>
  Object.entries(definition.types).map(([type, title]) => ({
    department: definition.department,
    category,
    type,
    title,
  })),
)

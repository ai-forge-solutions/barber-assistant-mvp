import { join } from 'node:path'
import { createReviewCatalog } from './seo-w47-review'

export const reviewCatalog = createReviewCatalog(join(process.cwd(), 'content/reviews/2026-w49'))

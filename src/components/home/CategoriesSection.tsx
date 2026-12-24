import { ChevronRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'

import { formatNumber } from '../../lib/dates'
import { countCategoryIssues, listCategories } from '../../lib/issues'
import { usePreferences } from '../../lib/preferences'
import { useAsync } from '../../lib/useAsync'
import { ErrorMessage } from '../forms/ErrorMessage'
import { Section } from '../ui/Section'

/**
 * Live counts for one category: its public reports and how many are being
 * worked on. Shows nothing if the counts cannot be loaded, since the
 * category link still works without them.
 */
function CategoryCounts({ categoryId }: { categoryId: number }) {
  const { t } = useTranslation()
  const { language } = usePreferences()
  const counts = useAsync((signal) => countCategoryIssues(categoryId, signal), [categoryId])

  if (counts.status === 'error') return null

  const value = (count: number) => (counts.status === 'success' ? formatNumber(count, language) : '–')
  const total = counts.status === 'success' ? counts.data.total : 0
  const inProgress = counts.status === 'success' ? counts.data.inProgress : 0

  return (
    <p aria-busy={counts.status === 'loading'} className="mt-gutter-sm flex flex-wrap gap-x-gutter-md gap-y-1 text-label-sm text-body">
      <span className="font-semibold text-ink">{t('home.categories.reports', { count: total, number: value(total) })}</span>
      <span>{t('home.categories.inProgress', { number: value(inProgress) })}</span>
    </p>
  )
}

/**
 * The active issue categories with their live report counts, each linking to
 * the issues in it. Every card leads with the category's Nepali name in large
 * serif type, the same in both languages; the heading screen readers announce
 * is the name in the reader's language.
 */
export function CategoriesSection() {
  const { t } = useTranslation()
  const { language } = usePreferences()
  const categories = useAsync((signal) => listCategories(signal))
  const nepali = language === 'ne'

  return (
    <Section id="categories" tone="surface" heading={t('home.categories.heading')} description={t('home.categories.description')}>
      <div aria-busy={categories.status === 'loading'}>
        {categories.status === 'error' && <ErrorMessage size="md">{t('home.categories.error')}</ErrorMessage>}
        {categories.status === 'success' && categories.data.results.length === 0 && (
          <p className="text-body-md text-muted">{t('home.categories.empty')}</p>
        )}
        {categories.status === 'success' && categories.data.results.length > 0 && (
          // One card with shared dividers, like the report register.
          <ul className="grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-2 lg:grid-cols-3">
            {categories.data.results.map((category) => (
              <li key={category.id} className="flex bg-surface">
                <Link
                  to={`/issues?category=${category.id}`}
                  className="group flex w-full items-start gap-gutter-md p-gutter-lg transition-colors duration-150 hover:bg-teal-tint/50"
                >
                  <div className="flex flex-1 flex-col gap-0.5">
                    {nepali ? (
                      <>
                        <h3 className="font-serif text-headline-md text-teal">{category.category_name_ne}</h3>
                        <p lang="en" className="text-title-md text-ink group-hover:text-teal">{category.category_name_en}</p>
                      </>
                    ) : (
                      <>
                        {/* Repeats the heading in Nepali, so screen readers skip it. */}
                        <p lang="ne" aria-hidden="true" className="font-serif text-headline-md text-teal">
                          {category.category_name_ne}
                        </p>
                        <h3 className="text-title-md text-ink group-hover:text-teal">{category.category_name_en}</h3>
                      </>
                    )}
                    <p className="mt-gutter-xs text-label-sm text-pretty text-muted">{nepali ? category.description_ne : category.description_en}</p>
                    <CategoryCounts categoryId={category.id} />
                  </div>
                  <ChevronRight
                    size={20}
                    aria-hidden="true"
                    className="mt-0.5 shrink-0 text-line-strong transition-[color,transform] duration-150 group-hover:translate-x-0.5 group-hover:text-teal motion-reduce:transition-none"
                  />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Section>
  )
}

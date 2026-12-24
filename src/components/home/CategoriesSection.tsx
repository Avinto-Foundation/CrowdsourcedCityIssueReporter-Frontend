import { ChevronRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'

import { categoryIcon } from '../../lib/categoryIcons'
import { listCategories } from '../../lib/issues'
import { usePreferences } from '../../lib/preferences'
import { useAsync } from '../../lib/useAsync'
import { Section } from '../ui/Section'
import { ErrorMessage } from '../forms/ErrorMessage'

/** The active issue categories, each linking to the issues in it. */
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
            {categories.data.results.map((category) => {
              const Icon = categoryIcon(category.category_name_en)
              return (
                <li key={category.id} className="flex bg-surface">
                  <Link
                    to={`/issues?category=${category.id}`}
                    className="group flex w-full items-start gap-gutter-md p-gutter-lg transition-colors duration-150 hover:bg-teal-tint/50"
                  >
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-sm bg-teal-tint text-teal">
                      <Icon size={22} aria-hidden="true" />
                    </span>
                    <div className="flex flex-1 flex-col gap-0.5">
                      <h3 className="text-title-md text-ink group-hover:text-teal">
                        {nepali ? category.category_name_ne : category.category_name_en}
                      </h3>
                      <p className="text-label-sm text-pretty text-muted">{nepali ? category.description_ne : category.description_en}</p>
                    </div>
                    <ChevronRight
                      size={20}
                      aria-hidden="true"
                      className="mt-0.5 shrink-0 text-line-strong transition-[color,transform] duration-150 group-hover:translate-x-0.5 group-hover:text-teal motion-reduce:transition-none"
                    />
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </Section>
  )
}

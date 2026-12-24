import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'

import { categoryIcon } from '../../lib/categoryIcons'
import { listCategories } from '../../lib/issues'
import { usePreferences } from '../../lib/preferences'
import { useAsync } from '../../lib/useAsync'

const ICON_COLOURS = ['text-terracotta-deep', 'text-sage-deep', 'text-main-text']

/** The active issue categories, each linking to the issue list filtered by it. */
export function CategoriesSection() {
  const { t } = useTranslation()
  const { language } = usePreferences()
  const categories = useAsync((signal) => listCategories(signal))

  return (
    <section id="categories" aria-labelledby="categories-heading" aria-busy={categories.status === 'loading'} className="py-12 sm:py-section">
      <div className="mx-auto max-w-7xl px-gutter-md sm:px-page-margin">
        <div className="mb-gutter-xl flex max-w-2xl flex-col gap-gutter-xs">
          <h2 id="categories-heading" className="text-headline-lg text-balance text-main-text">{t('home.categories.heading')}</h2>
          <p className="text-body-md text-pretty text-warm-taupe">{t('home.categories.description')}</p>
        </div>

        {categories.status === 'error' && <p className="text-body-md text-terracotta-deep">{t('home.categories.error')}</p>}

        {categories.status === 'success' && categories.data.results.length === 0 && (
          <p className="text-body-md text-warm-taupe">{t('home.categories.empty')}</p>
        )}

        {categories.status === 'success' && categories.data.results.length > 0 && (
          <ul className="grid grid-cols-1 items-stretch gap-gutter-md sm:grid-cols-2 lg:grid-cols-3 lg:gap-gutter-lg">
            {categories.data.results.map((category, index) => {
              const Icon = categoryIcon(category.category_name_en)
              const nepali = language === 'ne'

              return (
                <li key={category.id}>
                  <Link
                    to={`/issues?category=${category.id}`}
                    className="flex h-full items-start gap-gutter-md rounded-md border border-neutral-border bg-white p-gutter-lg transition-colors duration-150 hover:border-clay-beige"
                  >
                    <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-base border border-neutral-border bg-warm-ivory ${ICON_COLOURS[index % ICON_COLOURS.length]}`}>
                      <Icon size={20} aria-hidden="true" />
                    </span>
                    <div className="flex flex-col gap-1">
                      <h3 className="text-title-md text-main-text">{nepali ? category.category_name_ne : category.category_name_en}</h3>
                      <p className="text-body-md text-warm-taupe">{nepali ? category.description_ne : category.description_en}</p>
                    </div>
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </section>
  )
}

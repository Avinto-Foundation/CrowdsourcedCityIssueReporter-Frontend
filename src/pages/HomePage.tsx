import { CategoriesSection } from '../components/home/CategoriesSection'
import { HeroSection } from '../components/home/HeroSection'
import { LifecycleSection } from '../components/home/LifecycleSection'
import { RecentReportsSection } from '../components/home/RecentReportsSection'

/** The public homepage. */
export function HomePage() {
  return (
    <>
      <HeroSection />
      <RecentReportsSection />
      <LifecycleSection />
      <CategoriesSection />
    </>
  )
}

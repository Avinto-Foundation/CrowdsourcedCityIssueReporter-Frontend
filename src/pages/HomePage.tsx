import { CategoriesSection } from '../components/home/CategoriesSection'
import { HeroSection } from '../components/home/HeroSection'
import { HowItWorksSection } from '../components/home/HowItWorksSection'
import { MapSection } from '../components/home/MapSection'
import { RecentReportsSection } from '../components/home/RecentReportsSection'
import { StatsSection } from '../components/home/StatsSection'

/** The public homepage, following the Stitch homepage design. */
export function HomePage() {
  return (
    <>
      <HeroSection />
      <StatsSection />
      <RecentReportsSection />
      <MapSection />
      <HowItWorksSection />
      <CategoriesSection />
    </>
  )
}

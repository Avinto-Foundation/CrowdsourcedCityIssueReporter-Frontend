import { CategoriesSection } from '../components/home/CategoriesSection'
import { HeroSection } from '../components/home/HeroSection'
import { ExploreCommunitySection } from '../components/home/ExploreCommunitySection'
import { HowItWorksSection } from '../components/home/HowItWorksSection'
import { RecentReportsSection } from '../components/home/RecentReportsSection'
import { StatsSection } from '../components/home/StatsSection'

/** The public homepage, following the Stitch homepage design. */
export function HomePage() {
  return (
    <>
      <HeroSection />
      <StatsSection />
      <RecentReportsSection />
      <ExploreCommunitySection />
      <HowItWorksSection />
      <CategoriesSection />
    </>
  )
}

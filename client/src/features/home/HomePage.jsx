import { Link, useLoaderData } from 'react-router';
import { BANNER_CHECKS } from '@/content/site';
import { getCaseStudies, getFeaturedPost, getSolutions, getTestimonials } from '@/services/content';
import { Reveal } from '@/components/ui/Reveal';
import { SectionHead } from '@/components/ui/SectionHead';
import { CtaBanner } from '@/components/ui/CtaBanner';
import { Seo } from '@/components/ui/Seo';
import { organizationLd, websiteLd } from '@/lib/seo';
import { Deferred } from '@/components/ui/Deferred';
import { SolutionsGrid } from '@/features/solutions/SolutionsGrid';
import { FeaturedPost } from '@/features/blog/PostCards';
import { Hero } from './sections/Hero';
import { AboutIntro, Services, Spotlight, Stats } from './sections/IntroSections';
import { Process } from './sections/Process';
import { CaseStudies } from './sections/CaseStudies';
import { Industries, Testimonials } from './sections/SocialProof';
import { Contact } from './sections/Contact';
import './home.css';

// Everything from the API is returned as un-awaited promises: the hero and static sections
// render immediately, and each data-backed section streams in (or fails) independently.
export function loader() {
  return {
    solutions: getSolutions(),
    featuredPost: getFeaturedPost(),
    caseStudies: getCaseStudies(),
    testimonials: getTestimonials(),
  };
}

export default function HomePage() {
  const { solutions, featuredPost, caseStudies, testimonials } = useLoaderData();

  return (
    <>
      <Seo jsonLd={[organizationLd(), websiteLd()]} />
      <Hero />
      <Stats />
      <AboutIntro />
      <Services />
      <Spotlight />

      <section className="section" id="solutions">
        <div className="wrap">
          <SectionHead
            eyebrow="Solutions"
            title="Ready-to-build AI solutions for your industry."
            aside={
              <Reveal as="p" className="lead" style={{ maxWidth: 380, fontSize: 16 }}>
                Proven building blocks we tailor to your data, systems and goals. Pick an industry to filter, or open a solution to see the details.
              </Reveal>
            }
          />
          <Deferred resolve={solutions} label="solutions" minHeight={720}>
            {(list) => <SolutionsGrid solutions={list} />}
          </Deferred>
        </div>
      </section>

      <Process />
      <CaseStudies items={caseStudies} />
      <Industries />
      <Testimonials items={testimonials} />

      <CtaBanner
        pill="Let's talk"
        title="Ready to build your next idea?"
        text="Book a strategy call with our team. Subscribe to our newsletter and get 20% off your first project."
        checks={BANNER_CHECKS}
        titleId="banner-title"
      />

      <section className="section" id="insights">
        <div className="wrap">
          <SectionHead
            eyebrow="Latest insights"
            title="Notes from our team."
            aside={<Reveal><Link to="/blog" className="arrow-link">Browse all posts <span aria-hidden="true">↗</span></Link></Reveal>}
          />
          <Deferred resolve={featuredPost} label="the latest post" minHeight={420}>
            {(post) => post && <FeaturedPost post={post} />}
          </Deferred>
        </div>
      </section>

      <Contact />
    </>
  );
}

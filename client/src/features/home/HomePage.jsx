import { Suspense } from 'react';
import { Await, Link, useLoaderData } from 'react-router';
import { BANNER_CHECKS } from '@/content/site';
import { getFeaturedPost, getSolutions } from '@/services/content';
import { Reveal } from '@/components/ui/Reveal';
import { SectionHead } from '@/components/ui/SectionHead';
import { CtaBanner } from '@/components/ui/CtaBanner';
import { Seo } from '@/components/ui/Seo';
import { SolutionsGrid } from '@/features/solutions/SolutionsGrid';
import { FeaturedPost } from '@/features/blog/PostCards';
import { Hero } from './sections/Hero';
import { AboutIntro, Services, Spotlight, Stats } from './sections/IntroSections';
import { Process } from './sections/Process';
import { CaseStudies } from './sections/CaseStudies';
import { Industries, Testimonials } from './sections/SocialProof';
import { Contact } from './sections/Contact';
import './home.css';

// Data is returned as un-awaited promises so the hero renders immediately;
// the solutions grid and featured post stream in via <Await> (important once they come from the API).
export function loader() {
  return { solutions: getSolutions(), featuredPost: getFeaturedPost() };
}

export default function HomePage() {
  const { solutions, featuredPost } = useLoaderData();

  return (
    <>
      <Seo />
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
          <Suspense fallback={<div style={{ minHeight: 720 }} />}>
            <Await resolve={solutions}>{(list) => <SolutionsGrid solutions={list} />}</Await>
          </Suspense>
        </div>
      </section>

      <Process />
      <CaseStudies />
      <Industries />
      <Testimonials />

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
          <Suspense fallback={<div style={{ minHeight: 420 }} />}>
            <Await resolve={featuredPost}>{(post) => post && <FeaturedPost post={post} />}</Await>
          </Suspense>
        </div>
      </section>

      <Contact />
    </>
  );
}

import { Fragment } from 'react';
import { Link } from 'react-router';
import { HERO_TICKER } from '@/content/site';
import { Reveal } from '@/components/ui/Reveal';
import { Ticker } from '@/components/ui/Ticker';
import { ICON_PATHS } from '@/components/ui/iconPaths';
import { StarIcon, StrokeIcon } from '@/components/ui/icons';
import { NetworkCanvas } from './NetworkCanvas';

const HEADLINE = ['Transform', 'your', 'business', 'with', 'AI'];

export function Hero() {
  return (
    <section className="hero">
      <div className="hero-box">
        <NetworkCanvas />
        <div className="hero-glow" aria-hidden="true" />

        <div className="chip c1" aria-hidden="true">
          <span className="ic"><StarIcon size={18} fill="#F2B49A" /></span>
          <div>AI &amp; Machine Learning<small>Automation · insights</small></div>
        </div>
        <div className="chip c2" aria-hidden="true">
          <span className="ic"><StrokeIcon d={ICON_PATHS.code} size={18} stroke="#F2B49A" width={2} /></span>
          <div>Custom software<small>Web · mobile · cloud</small></div>
        </div>

        <div className="hero-c">
          <span className="pill"><i /> AI-POWERED IT SERVICES · KOCHI, INDIA</span>
          <h1 aria-label={HEADLINE.join(' ')}>
            {HEADLINE.map((word, i) => (
              <Fragment key={word}>
                {i > 0 && ' '}
                <span className="w" aria-hidden="true">
                  <span style={{ animationDelay: `${0.05 + i * 0.1}s` }}>{word}</span>
                </span>
              </Fragment>
            ))}
          </h1>
          <Reveal as="p" className="hero-sub">
            We combine creativity and business analytics to build software, apps and intelligent systems that help you grow.
          </Reveal>
          <Reveal className="hero-btns" delay={1}>
            <Link to="/#contact" className="btn btn-ink"><span className="dot"><StarIcon /></span>Start a project</Link>
            <Link to="/#services" className="btn btn-ghost">Explore services</Link>
          </Reveal>
        </div>

        <Link to="/#about" className="scroll-cue" aria-label="Scroll down"><span className="m" />SCROLL DOWN</Link>

        <Ticker
          items={HERO_TICKER}
          renderItem={(label) => <span>{label.toUpperCase()}<span className="star">✦</span></span>}
        />
      </div>
    </section>
  );
}

import { useEffect } from 'react';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { SiteContext, type Site } from './i18n';
import { startReveal } from './motion';
import { About } from './pages/About';
import { CaseNoWebsite } from './pages/CaseNoWebsite';
import { Contact } from './pages/Contact';
import { Home } from './pages/Home';
import { Portfolio } from './pages/Portfolio';
import { Process } from './pages/Process';
import type { Page } from './site';
import { startSnow } from './snow'; // snow, seasonal

const PAGE: Record<Page, () => React.JSX.Element> = {
  index: Home,
  about: About,
  learn: Process,
  portfolio: Portfolio,
  contact: Contact,
  'case-no-website': CaseNoWebsite,
};

// Every page is its own static HTML file; links are ordinary links.
export function App({ site }: { site: Site }) {
  const Current = PAGE[site.page];

  useEffect(() => startReveal(), []);
  useEffect(() => startSnow(), []); // snow, seasonal

  return (
    <SiteContext.Provider value={site}>
      <Header />
      <main id="main">
        <Current />
      </main>
      <Footer />
    </SiteContext.Provider>
  );
}

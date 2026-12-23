import { createRoot, hydrateRoot } from 'react-dom/client';
import { App } from './App';
import { createSite, type Dict } from './i18n';
import { parsePath } from './site';
import './styles/base.css';
import './styles/layout.css';
import './styles/hero.css';
import './styles/home.css';
import './styles/pages.css';
import './styles/motion.css';
import './styles/flip.css';

// only the dictionary of the page's own language is downloaded
const dicts = import.meta.glob<{ dict: Dict }>('./i18n/dict/*.ts');

const { lang, page } = parsePath(location.pathname);
const { dict } = await dicts[`./i18n/dict/${lang}.ts`]();
const app = <App site={createSite(lang, page, dict)} />;
const root = document.getElementById('root')!;

// built pages arrive prerendered; the dev server sends an empty root
if (root.firstElementChild) hydrateRoot(root, app);
else createRoot(root).render(app);

import Link from 'next/link';
import { Alfa_Slab_One, Patrick_Hand, Poppins } from 'next/font/google';
import { SITE_NAME, TAGLINE, CNA_URL, DISCLAIMER } from '../lib/site';
import './globals.css';

const slab = Alfa_Slab_One({ weight: '400', subsets: ['latin'], variable: '--font-slab' });
const hand = Patrick_Hand({ weight: '400', subsets: ['latin'], variable: '--font-hand' });
const corp = Poppins({ weight: ['500', '700', '800'], subsets: ['latin'], variable: '--font-corp' });

export const metadata = {
  title: { default: SITE_NAME, template: `%s · ${SITE_NAME}` },
  description: 'The Power of Warn(er): a satirical cartoon series inspired by the California Nurses Association.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${slab.variable} ${hand.variable} ${corp.variable}`}>
      <body>
        <header className="masthead">
          <Link href="/" className="logo f-slab">
            <img src="/brand.svg" alt="" width="64" height="64" className="brand" />
            <span className="wordmark">THE POWER OF <span>WARN(ER)</span></span>
          </Link>
          <p className="tagline f-hand">
            a cartoon series inspired by the{' '}
            <a href={CNA_URL} target="_blank" rel="noopener noreferrer">California Nurses Association</a>
          </p>
          <nav className="nav f-hand">
            <Link href="/">Cartoons</Link>
            <Link href="/margin-farm/">Play: Margin Farm</Link>
            <Link href="/the-numbers/">The Numbers</Link>
            <Link href="/what-it-buys/">What Would It Buy?</Link>
          </nav>
        </header>
        <main>{children}</main>
        <footer>
          <p>{DISCLAIMER}</p>
          <p>
            The facts behind the satire, with sources: <Link href="/the-numbers/">The Numbers</Link>
          </p>
          <p>
            Support nurses: <a href={CNA_URL} target="_blank" rel="noopener noreferrer">California Nurses Association</a>
          </p>
        </footer>
      </body>
    </html>
  );
}

import Link from 'next/link';
import { Alfa_Slab_One, Patrick_Hand } from 'next/font/google';
import { SITE_NAME, TAGLINE, CNA_URL, DISCLAIMER } from '../lib/site';
import './globals.css';

const slab = Alfa_Slab_One({ weight: '400', subsets: ['latin'], variable: '--font-slab' });
const hand = Patrick_Hand({ weight: '400', subsets: ['latin'], variable: '--font-hand' });

export const metadata = {
  title: { default: SITE_NAME, template: `%s · ${SITE_NAME}` },
  description: 'The Power of Warn(er): a satirical cartoon series inspired by the California Nurses Association.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${slab.variable} ${hand.variable}`}>
      <body>
        <header className="masthead">
          <Link href="/" className="logo f-slab">
            THE POWER OF <span>WARN(ER)</span>
          </Link>
          <p className="tagline f-hand">
            a cartoon series inspired by the{' '}
            <a href={CNA_URL} target="_blank" rel="noopener noreferrer">California Nurses Association</a>
          </p>
        </header>
        <main>{children}</main>
        <footer>
          <p>{DISCLAIMER}</p>
          <p>
            Support nurses: <a href={CNA_URL} target="_blank" rel="noopener noreferrer">California Nurses Association</a>
          </p>
        </footer>
      </body>
    </html>
  );
}

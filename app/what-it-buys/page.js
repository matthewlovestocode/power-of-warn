import { getStoryFigures } from '../../lib/what-it-buys';
import Story from '../../components/what-it-buys/Story';
import './story.css';

export const metadata = {
  title: 'What Would It Buy?',
  description: "Sutter Health's own 2024 tax return, measured in nurses.",
};

export default async function WhatItBuys() {
  const figures = await getStoryFigures();
  return <Story f={figures} />;
}

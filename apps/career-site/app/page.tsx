import { Hero, CvCard } from '@/components/Hero';
import { JobList } from '@/components/JobList';
import { Culture } from '@/components/Culture';

export default function HomePage() {
  return (
    <>
      <Hero />
      <CvCard />
      <JobList />
      <Culture />
    </>
  );
}

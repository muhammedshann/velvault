import Hero from "../components/home/Hero.jsx";
import Ticker from "../components/Ticker.jsx";
import TrustBand from "../components/home/TrustBand.jsx";
import Categories from "../components/home/Categories.jsx";
import HowItWorks from "../components/home/HowItWorks.jsx";
import TopRated from "../components/home/TopRated.jsx";
import FAQ from "../components/home/FAQ.jsx";

export default function Home() {
  return (
    <>
      <Hero />
      <Ticker />
      <TrustBand />
      <Categories />
      <HowItWorks />
      <TopRated />
      <FAQ />
    </>
  );
}

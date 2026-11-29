import SearchBar from "@/features/search/components/SearchBar";
import AnimeCard from "@/features/search/components/AnimeCard";
import { getStatus } from "@/features/status/api/status";
import useOnlineStatus from "@/features/status/useOnlineStatus";
import { entryUrl } from "@/features/watch/urls";
import PosterBackdrop from "@/components/PosterBackdrop";
import { useCovers, useFavorites, useInProgress, useWatchList, type WatchHistory } from "@/lib/db";
import useCoverUrls from "@/lib/useCoverUrls";
import { Eye, Play, Star, type LucideIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router";
import Banner from '@/assets/banner.svg';

/** Most shows a home page row shows; the rest are on the Library page. */
const ROW_LIMIT = 12;

interface HomeRowProps {
  heading: string;
  icon: LucideIcon;
  entries?: WatchHistory[];
  coverUrls: Map<string, string>;
}

/** One sideways-scrolling row of shows. Renders nothing when empty. */
function HomeRow({ heading, icon: Icon, entries, coverUrls }: HomeRowProps) {
  if (!entries?.length) return null;
  return (
    <section className="section home-row">
      <div className="home-row__header">
        <h2 className="section__title section__title--row">
          <Icon size={18} aria-hidden="true" />
          {heading}
        </h2>
        <Link to="/library" className="home-row__more">See all</Link>
      </div>
      <ul className="card-row">
        {entries.slice(0, ROW_LIMIT).map((entry) => (
          <AnimeCard
            key={entry.title}
            title={entry.title}
            image={coverUrls.get(entry.title)}
            to={entryUrl(entry)}
          />
        ))}
      </ul>
    </section>
  );
}

export default function HomePage() {
  const [aniCliMissing, setAniCliMissing] = useState(false);
  const isOnline = useOnlineStatus();
  const inProgress = useInProgress();
  const favorites = useFavorites();
  const watchList = useWatchList();
  const covers = useCovers();
  const coverUrls = useCoverUrls(covers);

  useEffect(() => {
    const controller = new AbortController();
    getStatus(controller.signal)
      .then((status) => setAniCliMissing(!status.aniCli.installed))
      .catch(() => { })

    return () => controller.abort();
  }, [])

  return (
    <>
      <PosterBackdrop covers={[...coverUrls.values()]} />
      <section className="hero">
        <h1 className="hero-banner">
          <img src={Banner} alt="keithwatch" width={796} height={164} />
        </h1>
        <p>ani-cli companion app</p>
        {aniCliMissing ?
          <p role="alert">
            ani-cli isn't installed or isn't available on the server's path, so playback will not work.
            Install it, or set ANI_CLI_BIN to its full path, then reload.
            For instructions on how to install it, visit <a href="https://github.com/pystardust/ani-cli#install">this page</a>.
          </p> :
          isOnline ?
            <SearchBar />
            :
            <p role="alert">
              You are currently offline. Ani-cli will not be able to search anime. Check out
              your <Link to="/downloads" className="">Downloads</Link> or connect to wifi.
            </p>
        }
      </section>
      <HomeRow heading="Continue Watching" icon={Play} entries={inProgress} coverUrls={coverUrls} />
      <HomeRow heading="Favorites" icon={Star} entries={favorites} coverUrls={coverUrls} />
      <HomeRow heading="Watch List" icon={Eye} entries={watchList} coverUrls={coverUrls} />
    </>
  );
}

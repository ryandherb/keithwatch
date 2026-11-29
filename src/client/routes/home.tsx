import SearchBar from "@/features/search/components/SearchBar";
import { getStatus } from "@/features/status/api/status";
import useOnlineStatus from "@/features/status/useOnlineStatus";
import { useEffect, useState } from "react";
import { Link } from "react-router";
import Banner from '@/assets/banner.svg';

export default function HomePage() {
  const [aniCliMissing, setAniCliMissing] = useState(false);
  const isOnline = useOnlineStatus();

  useEffect(() => {
    const controller = new AbortController();
    getStatus(controller.signal)
      .then((status) => setAniCliMissing(!status.aniCli.installed))
      .catch(() => { })

    return () => controller.abort();
  }, [])
  return (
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
  );
}

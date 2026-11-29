/**
 * Route table. Each page lives in `routes/` — to add a page, create a file
 * there and register it as a child of the root layout below.
 */
import { createBrowserRouter } from "react-router";
import RootLayout from "./routes/root";
import ErrorPage from "./routes/error";
import HomePage from "./routes/home";
import NotFoundPage from "./routes/not-found";
import SearchPage from "./routes/search";
import PlayerPage from "./routes/player";
import Library from "./routes/library";
import DownloadsPage from "./routes/downloads";
import AboutPage from "./routes/about";

export const router = createBrowserRouter([
  {
    path: "/",
    Component: RootLayout,
    ErrorBoundary: ErrorPage,
    children: [
      { index: true, Component: HomePage },
      { path: "/library", Component: Library },
      { path: "/downloads", Component: DownloadsPage },
      { path: "/search", Component: SearchPage },
      { path: "/player", Component: PlayerPage },
      { path: "/about", Component: AboutPage },
      { path: "*", Component: NotFoundPage },
    ],
  },
]);

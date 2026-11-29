import Banner from "@/assets/banner.svg";
import {
    Briefcase,
    CodeXml,
    Download,
    ExternalLink,
    Globe,
    History,
    ListChecks,
    MonitorPlay,
    Sparkles,
    Terminal,
    type LucideIcon,
} from "lucide-react";

interface Feature {
    icon: LucideIcon;
    title: string;
    body: string;
}

const features: Feature[] = [
    {
        icon: MonitorPlay,
        title: "A real interface",
        body: "Search, browse and watch through a GUI instead of typing ani-cli commands.",
    },
    {
        icon: History,
        title: "Watch history",
        body: "Your history persists across reloads, so you always know which shows you've watched and how far you got.",
    },
    {
        icon: Sparkles,
        title: "AniList details",
        body: "Descriptions, ratings and cover art for every show you search for or watch.",
    },
    {
        icon: Download,
        title: "Download management",
        body: "Download whole seasons, delete episodes, and find your downloaded shows automatically when you're offline.",
    },
    {
        icon: ListChecks,
        title: "Watch List & Favorites",
        body: "Save shows to your library so you can get back to them quickly.",
    },
];

interface SocialLink {
    icon: LucideIcon;
    label: string;
    href: string;
}

const links: SocialLink[] = [
    { icon: Globe, label: "Portfolio", href: "https://ryandherber.dev" },
    { icon: Briefcase, label: "LinkedIn", href: "https://www.linkedin.com/in/ryandherber/" },
    { icon: CodeXml, label: "GitHub", href: "https://github.com/ryandherb" },
];

export default function AboutPage() {
    return (
        <div className="about">
            <header className="hero about__hero">
                <figure className="hero-banner">
                    <img src={Banner} alt="KeithWatch" draggable={false} />
                </figure>
                <p>An ani-cli companion app</p>
            </header>

            <section className="section">
                <h2 className="section__title">What is this?</h2>
                <div className="about__prose">
                    <p>
                        KeithWatch is a graphical front end for{" "}
                        <a href="https://github.com/pystardust/ani-cli">ani-cli</a>, the terminal tool that finds
                        and streams anime from several sites.
                    </p>
                    <p>
                        ani-cli is useful, but you need to be comfortable in the terminal and it leaves out some
                        convenience features. KeithWatch puts all of ani-cli's features behind a clean interface
                        and adds a few of its own.
                    </p>
                </div>
            </section>

            <section className="section">
                <h2 className="section__title">Why use KeithWatch?</h2>
                <ul className="feature-grid">
                    {features.map(({ icon: Icon, title, body }) => (
                        <li key={title} className="feature">
                            <span className="feature__icon">
                                <Icon size={20} aria-hidden="true" />
                            </span>
                            <h3 className="feature__title">{title}</h3>
                            <p className="feature__body">{body}</p>
                        </li>
                    ))}
                </ul>
            </section>

            <section className="section">
                <h2 className="section__title">Before you start</h2>
                <div className="callout">
                    <span className="callout__icon">
                        <Terminal size={20} aria-hidden="true" />
                    </span>
                    <div className="callout__body">
                        <p>
                            Make sure <code>ani-cli</code> is installed first. Follow the{" "}
                            <a href="https://github.com/pystardust/ani-cli#install">install instructions</a>.
                        </p>
                        <p>
                            You'll also need an internet connection for any show you haven't downloaded.
                            After that, KeithWatch runs every ani-cli command for you, so you never have to
                            open the terminal.
                        </p>
                    </div>
                </div>
            </section>

            <section className="section">
                <h2 className="section__title">Created by</h2>
                <div className="creator">
                    <p className="creator__name">Ryan Herber</p>
                    <ul className="creator__links">
                        {links.map(({ icon: Icon, label, href }) => (
                            <li key={label}>
                                <a className="button" href={href} target="_blank" rel="noreferrer">
                                    <Icon size={16} aria-hidden="true" />
                                    {label}
                                    <ExternalLink size={12} aria-hidden="true" className="creator__ext" />
                                </a>
                            </li>
                        ))}
                    </ul>
                </div>
            </section>
        </div>
    );
}

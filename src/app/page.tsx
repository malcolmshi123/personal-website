import Link from "next/link";
import HillCanvas from "@/components/hill-canvas";
import HillWave from "@/components/hill-wave";
import IntroEnd from "@/components/intro-end";
import PhotoStack from "@/components/photo-stack";
import { featuredLinks } from "@/content/home";

export default function Home() {
    return (
        <div className="home">
            <IntroEnd />
            <HillCanvas />
            <section className="home-hero" aria-labelledby="greeting">
                <div className="home-hero-text">
                    <div className="greeting-row">
                        <h1 id="greeting" className="greeting">
                            <span className="greeting-line"><span>Hi, I’m </span></span>
                            <span className="greeting-line"><span className="greeting-accent">Malcolm!</span></span>
                        </h1>
                        <div className="greeting-portrait">
                            <img
                                src="/photos/portrait.webp"
                                srcSet="/photos/portrait-160.webp 160w, /photos/portrait-320.webp 320w, /photos/portrait.webp 400w"
                                sizes="(max-width: 760px) 70px, 140px"
                                alt="Malcolm smiling in a suit outdoors"
                                width={400}
                                height={500}
                            />
                        </div>
                    </div>
                    <p className="home-description">
                        I’m a computer engineering graduate from Waterloo.
                        I like to write <Link href="/blog">blogs</Link> and take <Link href="/photos">photos</Link>.
                        Have a look around!
                    </p>
                    <Link className="home-link" href="/contact">Contact me</Link>
                </div>
                <PhotoStack />
            </section>
            <section className="home-ground full-bleed" aria-labelledby="around-the-site">
                <HillWave />
                <div className="home-ground-band">
                    <div className="home-ground-inner">
                        <h2 id="around-the-site" className="visually-hidden">Around the site</h2>
                        <ul className="home-entries">
                            {featuredLinks.map((link) => (
                                <li key={link.href} className="home-entry">
                                    <h3>{link.title}</h3>
                                    <p>{link.description}</p>
                                    <Link href={link.href}>
                                        {link.action}
                                        {link.actionContext && <span className="visually-hidden">{link.actionContext}</span>}
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </div>
                </div>
            </section>
        </div>
    );
}

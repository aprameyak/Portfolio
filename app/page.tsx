"use client";

import Link from "next/link";
import Script from "next/script";
import { useEffect, useRef, useState } from "react";
import { VideoCard } from "@/components/video-card";

const groupByCategory = <T extends { category: string }>(projects: T[]) =>
  [...new Set(projects.map((project) => project.category))].map((label) => ({
    label,
    projects: projects.filter((project) => project.category === label),
  }));

export default function Home() {
  const [activeSection, setActiveSection] = useState("");
  const sectionsRef = useRef<(HTMLElement | null)[]>([]);
  const [hoveredId, setHoveredId] = useState<number | null>(null);
  const [linkedVideoId, setLinkedVideoId] = useState<number | null>(null);
  const mousePositionRef = useRef({ x: 0, y: 0 });

  useEffect(() => {
    let rafId: number | null = null;
    let pendingCheck = false;

    const checkHoveredCard = () => {
      const element = document.elementFromPoint(
        mousePositionRef.current.x,
        mousePositionRef.current.y,
      );

      if (linkedVideoId !== null) {
        pendingCheck = false;
        return;
      }

      if (element) {
        const videoCard = element.closest(
          "[data-video-card-id]",
        ) as HTMLElement;
        if (videoCard) {
          const cardId = parseInt(
            videoCard.getAttribute("data-video-card-id") || "0",
          );
          if (cardId > 0) {
            setHoveredId(cardId);
            pendingCheck = false;
            return;
          }
        }
      }

      setHoveredId(null);
      pendingCheck = false;
    };

    const throttledCheck = () => {
      if (!pendingCheck) {
        pendingCheck = true;
        rafId = requestAnimationFrame(() => {
          checkHoveredCard();
          rafId = null;
        });
      }
    };

    const handleMouseMove = (e: MouseEvent) => {
      mousePositionRef.current = { x: e.clientX, y: e.clientY };
      throttledCheck();
    };

    const handleScroll = () => {
      throttledCheck();
    };

    window.addEventListener("mousemove", handleMouseMove, { passive: true });
    window.addEventListener("scroll", handleScroll, { passive: true });

    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("scroll", handleScroll);
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
      }
    };
  }, [linkedVideoId]);

  useEffect(() => {
    const determineActiveSection = () => {
      const sections = sectionsRef.current.filter(Boolean) as HTMLElement[];
      if (sections.length === 0) return;

      let maxVisibility = 0;
      let activeId = "";

      sections.forEach((section) => {
        const rect = section.getBoundingClientRect();
        const viewportHeight = window.innerHeight;

        const visibleTop = Math.max(0, -rect.top);
        const visibleBottom = Math.min(rect.height, viewportHeight - rect.top);
        const visibleHeight = Math.max(0, visibleBottom - visibleTop);
        const visibility =
          visibleHeight / Math.min(rect.height, viewportHeight);

        const topProximity =
          rect.top >= 0 && rect.top < viewportHeight * 0.5 ? 1.2 : 1;
        const adjustedVisibility = visibility * topProximity;

        if (adjustedVisibility > maxVisibility) {
          maxVisibility = adjustedVisibility;
          activeId = section.id;
        }
      });

      if (activeId) {
        setActiveSection(activeId);
      }
    };

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.remove("opacity-0");
            entry.target.classList.add("animate-fade-in-up");
          }
        });
        determineActiveSection();
      },
      { threshold: [0, 0.1, 0.5, 1], rootMargin: "0px 0px -10% 0px" },
    );

    const timeoutId = setTimeout(() => {
      sectionsRef.current.forEach((section) => {
        if (section) {
          observer.observe(section);
          const rect = section.getBoundingClientRect();
          const isInViewport = rect.top < window.innerHeight && rect.bottom > 0;
          if (isInViewport) {
            section.classList.remove("opacity-0");
            section.classList.add("animate-fade-in-up");
          }
        }
      });
      determineActiveSection();
    }, 0);

    const handleScroll = () => {
      determineActiveSection();
    };

    window.addEventListener("scroll", handleScroll, { passive: true });

    return () => {
      clearTimeout(timeoutId);
      observer.disconnect();
      window.removeEventListener("scroll", handleScroll);
    };
  }, []);

  useEffect(() => {
    const VIDEO_DEEP_LINK_OFFSET_VH = 0.17;
    const VIDEO_CARD_TRANSITION_MS = 850;
    let correctionTimerId: number | null = null;

    const scrollVideoIntoPosition = (
      target: HTMLElement,
      behavior: ScrollBehavior,
    ) => {
      const rect = target.getBoundingClientRect();
      const offsetPx = window.innerHeight * VIDEO_DEEP_LINK_OFFSET_VH;
      const targetY = Math.max(0, window.scrollY + rect.top - offsetPx);

      window.scrollTo({ top: targetY, behavior });
    };

    const scrollToVideoFromHash = () => {
      const hash = window.location.hash;
      const match = hash.match(/^#video-(\d+)$/);
      if (!match) {
        setLinkedVideoId(null);
        if (correctionTimerId !== null) {
          window.clearTimeout(correctionTimerId);
          correctionTimerId = null;
        }
        return;
      }

      const videoId = parseInt(match[1], 10);
      if (!Number.isFinite(videoId)) return;

      const target = document.querySelector(
        `[data-video-card-id="${videoId}"]`,
      ) as HTMLElement | null;
      if (!target) return;

      setLinkedVideoId(videoId);
      setHoveredId(videoId);
      scrollVideoIntoPosition(target, "auto");

      if (correctionTimerId !== null) {
        window.clearTimeout(correctionTimerId);
      }
      correctionTimerId = window.setTimeout(() => {
        const refreshedTarget = document.querySelector(
          `[data-video-card-id="${videoId}"]`,
        ) as HTMLElement | null;
        if (!refreshedTarget) return;
        scrollVideoIntoPosition(refreshedTarget, "smooth");
        correctionTimerId = null;
      }, VIDEO_CARD_TRANSITION_MS);
    };

    const timerId = window.setTimeout(scrollToVideoFromHash, 150);
    window.addEventListener("hashchange", scrollToVideoFromHash);

    return () => {
      window.clearTimeout(timerId);
      if (correctionTimerId !== null) {
        window.clearTimeout(correctionTimerId);
      }
      window.removeEventListener("hashchange", scrollToVideoFromHash);
    };
  }, []);

  return (
    <div className="min-h-screen bg-background text-foreground relative">
      <nav className="fixed left-8 top-1/2 -translate-y-1/2 z-10 hidden lg:block">
        <div className="flex flex-col gap-4">
          {["intro", "work", "certifications", "connect"].map((section) => (
            <button
              key={section}
              onClick={() =>
                document
                  .getElementById(section)
                  ?.scrollIntoView({ behavior: "smooth" })
              }
              className={`w-2 h-8 rounded-full transition-all duration-500 ${
                activeSection === section
                  ? "bg-purple-accent"
                  : "bg-muted-foreground/30 hover:bg-muted-foreground/60"
              }`}
              aria-label={`Navigate to ${section}`}
            />
          ))}
        </div>
      </nav>

      <main className="max-w-4xl mx-auto px-6 sm:px-8 lg:px-16">
        <header
          id="intro"
          ref={(el) => {
            sectionsRef.current[0] = el;
          }}
          className="min-h-screen flex items-center opacity-0"
        >
          <div className="grid lg:grid-cols-5 gap-12 sm:gap-16 w-full">
            <div className="lg:col-span-3 space-y-6 sm:space-y-8">
              <div className="space-y-3 sm:space-y-2">
                <h1 className="text-5xl sm:text-6xl lg:text-7xl font-light tracking-tight">
                  Aprameya
                  <br />
                  <span className="text-muted-foreground">Kannan</span>
                </h1>
              </div>

            </div>

          </div>
        </header>

        <section
          id="work"
          ref={(el) => {
            sectionsRef.current[1] = el;
          }}
          className="min-h-screen py-20 sm:py-32 opacity-0"
        >
          <div className="space-y-12 sm:space-y-16">
            <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
              <h2 className="text-3xl sm:text-4xl font-light">
                Experience
              </h2>
            </div>

            <div className="w-full">
              <div className="flex flex-col gap-16">
                {groupByCategory([
                  {
                    id: 10,
                    category: "Internships",
                    projectName: "Software Engineer Intern",
                    company: "Microsoft",
                    shortDescription: "M365 Copilot Growth, Value, and Gamification",
                    thumbnail: "/msftlogo.png",
                    video: "",
                    githubUrl: "https://www.microsoft.com/",
                    linkLogo: "/logos/microsoft.svg",
                    linkLabel: "Microsoft",
                  },
                  {
                    id: 11,
                    category: "Internships",
                    projectName: "Software Engineer Intern",
                    company: "Lockheed Martin",
                    shortDescription: "Lean Agile Center of Excellence",
                    thumbnail: "/lmlogo.png",
                    video: "",
                    githubUrl: "https://www.lockheedmartin.com/",
                    linkLogo: "/logos/lockheedmartin.svg",
                    linkLabel: "Lockheed Martin",
                  },
                  {
                    id: 2,
                    category: "Hackathons",
                    projectName: "Nara",
                    company: "Bitcamp 2026",
                    shortDescription: "Automated security vulnerability scanner with analysis and prioritization.",
                    thumbnail: "",
                    video: "/videos/nara-video.mp4",
                    githubUrl: "https://github.com/aprameyak/Nara",
                  },
                  {
                    id: 12,
                    category: "Hackathons",
                    projectName: "Chalkline",
                    company: "UMD × Startup Shell Hackathon 2026",
                    shortDescription: "Pins each line of a contractor’s quote to a 3D model so homeowners can see exactly what the price covers.",
                    thumbnail: "",
                    video: "/videos/chalkline-video.mp4",
                    githubUrl: "https://github.com/aprameyak/chalkline",
                  },
                  {
                    id: 3,
                    category: "Hackathons",
                    projectName: "Pathos",
                    company: "",
                    shortDescription: "Real-time face recognition and emotion classification system.",
                    thumbnail: "",
                    video: "/videos/pathos-video.mp4",
                    githubUrl: "https://github.com/aprameyak/Pathos",
                  },
                  {
                    id: 4,
                    category: "Hackathons",
                    projectName: "PhilaWatch",
                    company: "PennApps 2025",
                    shortDescription: "Crime data visualization and public safety analytics platform.",
                    thumbnail: "",
                    video: "/videos/philawatch-video.mp4",
                    githubUrl: "https://github.com/aprameyak/PhilaWatch",
                  },
                  {
                    id: 5,
                    category: "Hackathons",
                    projectName: "IronMiner",
                    company: "IronSiteXUMD 2026",
                    shortDescription: "Workplace safety monitoring with PPE detection and zone analysis.",
                    thumbnail: "",
                    video: "/videos/ironminer-video.mp4",
                    githubUrl: "https://github.com/aprameyak/IronMiner",
                  },
                  {
                    id: 1,
                    category: "Hackathons",
                    projectName: "DataVision",
                    company: "Bitcamp 2025",
                    shortDescription: "Turns data into real-time business insights and visualizations.",
                    thumbnail: "",
                    video: "/videos/datavision_vid.mp4",
                    githubUrl: "https://github.com/aprameyak/DataVision",
                  },
                  {
                    id: 7,
                    category: "App Dev",
                    projectName: "MITRE SCOUT",
                    company: "App Dev Club · Spring 2026",
                    shortDescription: "Security compliance and vulnerability assessment platform.",
                    thumbnail: "",
                    video: "/videos/scout_vid.mp4",
                    githubUrl: "https://appdevclub.com/",
                    linkLogo: "/logos/appdevclub.png",
                    linkLabel: "App Dev Club",
                  },
                  {
                    id: 8,
                    category: "App Dev",
                    projectName: "Audit Assistant",
                    company: "App Dev Club · Fall 2025",
                    shortDescription: "Automated audit workflow tool for financial compliance and reporting.",
                    thumbnail: "",
                    video: "/videos/bah-video.mp4",
                    githubUrl: "https://appdevclub.com/",
                    linkLogo: "/logos/appdevclub.png",
                    linkLabel: "App Dev Club",
                  },
                  {
                    id: 9,
                    category: "App Dev",
                    projectName: "Warriors Legacy Care",
                    company: "App Dev Club · Spring 2025",
                    shortDescription: "Healthcare management platform for patient care coordination.",
                    thumbnail: "",
                    video: "/videos/wlc-video.mp4",
                    githubUrl: "https://appdevclub.com/",
                    linkLogo: "/logos/appdevclub.png",
                    linkLabel: "App Dev Club",
                  },
                  {
                    id: 6,
                    category: "Miscellaneous",
                    projectName: "Terrapin Marketplace",
                    company: "CS Final Project",
                    shortDescription: "E-commerce platform built with full-stack JavaScript technologies.",
                    thumbnail: "",
                    video: "/videos/terrapinmarketplace-video.mp4",
                    githubUrl: "https://github.com/aprameyak/cmsc335-final-project",
                  },
                ]).map(({ label, projects }) => {
                  const active = projects.some(
                    (project) =>
                      hoveredId === project.id || linkedVideoId === project.id,
                  );
                  return (
                    <div key={label} className="relative">
                      {/* A soft wash behind the group, feathered to nothing at its edges so it reads as the page's own background. Absolutely placed: takes no space. */}
                      <div
                        aria-hidden
                        className={`pointer-events-none absolute -inset-x-16 -inset-y-10 bg-purple-accent/15 transition-opacity duration-500 xl:-left-56 ${
                          active ? "opacity-100" : "opacity-0"
                        }`}
                        style={{
                          WebkitMaskImage:
                            "radial-gradient(closest-side, #000 55%, transparent 100%)",
                          maskImage:
                            "radial-gradient(closest-side, #000 55%, transparent 100%)",
                        }}
                      />
                      <span
                        aria-hidden
                        className={`pointer-events-none absolute -top-7 left-0 text-xs font-mono uppercase tracking-widest text-violet-600/70 transition-opacity duration-500 xl:-left-40 xl:top-1 dark:text-purple-accent ${
                          active ? "opacity-100" : "opacity-0"
                        }`}
                      >
                        {label}
                      </span>
                      <div className="relative flex flex-col gap-4">
                        {projects.map((project) => (
                          <VideoCard
                            key={project.id}
                            project={project}
                            isHovered={
                              hoveredId === project.id || linkedVideoId === project.id
                            }
                            onHoverChange={(hovered) => {
                              if (linkedVideoId !== null) {
                                setLinkedVideoId(null);
                              }
                              setHoveredId(hovered ? project.id : null);
                            }}
                          />
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        <section
          id="certifications"
          ref={(el) => {
            sectionsRef.current[2] = el;
          }}
          className="py-10 sm:py-10 opacity-0"
        >
          <div className="space-y-12 sm:space-y-16">
            <h2 className="text-3xl sm:text-4xl font-light">Certifications</h2>

            <div className="flex flex-col gap-4">
              {[
                "f1f8ef56-36dc-4380-a7b8-b789c60818ba",
                "04493728-07b1-4527-964f-d82092a8f845",
                "5d78fc65-1e86-4316-a32b-613d537f1a19",
              ].map((badgeId) => (
                <div
                  key={badgeId}
                  className="flex w-full items-center justify-center rounded-2xl sm:rounded-[2.5rem] overflow-hidden border border-border bg-background py-6"
                >
                  <div
                    data-iframe-width="150"
                    data-iframe-height="270"
                    data-share-badge-id={badgeId}
                    data-share-badge-host="https://www.credly.com"
                  />
                </div>
              ))}
            </div>
            <Script
              src="https://cdn.credly.com/assets/utilities/embed.js"
              strategy="lazyOnload"
            />
          </div>
        </section>

        <section
          id="connect"
          ref={(el) => {
            sectionsRef.current[3] = el;
          }}
          className="py-10 sm:py-10 opacity-0"
        >
          <div className="grid lg:grid-cols-2 gap-12 sm:gap-16">
            <div className="space-y-6 sm:space-y-8">
              <h2 className="text-3xl sm:text-4xl font-light">Let&apos;s Connect</h2>

              <div className="space-y-6">
                <div className="space-y-4">
                  <Link
                    href="mailto:aprameyakannan@gmail.com"
                    className="group flex items-center gap-3 text-foreground hover:text-muted-foreground transition-colors duration-300"
                  >
                    <span className="text-base sm:text-lg">
                      aprameyakannan@gmail.com
                    </span>
                    <svg
                      className="w-5 h-5 transform group-hover:translate-x-1 transition-transform duration-300"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M17 8l4 4m0 0l-4 4m4-4H3"
                      />
                    </svg>
                  </Link>
                </div>
              </div>
            </div>

            <div className="space-y-6 sm:space-y-8">
              <div className="text-sm text-purple-accent font-mono">
                ELSEWHERE
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {[
                  {
                    name: "GitHub",
                    handle: "@aprameyak",
                    url: "https://github.com/aprameyak",
                  },
                  {
                    name: "LinkedIn",
                    handle: "aprameyak",
                    url: "https://www.linkedin.com/in/aprameyak/",
                  },
                ].map((social) => (
                  <Link
                    key={social.name}
                    href={social.url}
                    className="group p-4 border border-border rounded-lg hover:border-purple-accent/50 transition-all duration-300 glow-on-hover"
                  >
                    <div className="space-y-2">
                      <div className="text-foreground group-hover:text-muted-foreground transition-colors duration-300">
                        {social.name}
                      </div>
                      <div className="text-sm text-muted-foreground">
                        {social.handle}
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </section>

        <footer className=" border-t border-border">
          <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6 sm:gap-8 pt-5 pb-30">
            <div className="space-y-2">
              <div className="text-sm text-muted-foreground">Aprameya Kannan</div>
            </div>

            <div className="flex items-center gap-4"></div>
          </div>
        </footer>
      </main>

    </div>
  );
}

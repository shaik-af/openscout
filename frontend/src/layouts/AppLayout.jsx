import { useState as useThemeState, useLayoutEffect as useThemeLayoutEffect } from 'react'
import { useLayoutEffect, useRef } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import "./AppLayout.css";

function getNavClass({ isActive }) {
    return isActive
        ? "app-nav-link active"
        : "app-nav-link";
}

function OpenScoutSymbol() {
    return (
        <svg
            className="app-brand-symbol"
            width="32"
            height="32"
            viewBox="0 0 760 760"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
            focusable="false"
        >
            <g
                stroke="#91cf45"
                strokeWidth="30"
                strokeLinecap="round"
                strokeLinejoin="round"
            >
                <ellipse
                    cx="380"
                    cy="380"
                    rx="343"
                    ry="350"
                />
                <path
                    d="
                        M486 168
                        C371 122 220 192 196 275
                        C168 373 277 353 355 335
                        C445 314 537 326 563 392
                        C596 480 508 589 388 600
                        C317 606 257 580 224 531
                    "
                />
                <circle cx="526" cy="187" r="44" />
                <circle cx="205" cy="493" r="43" />
            </g>
        </svg>
    );
}

export default function AppLayout() {
    const location = useLocation();
    const [profileReady, setProfileReady] = useThemeState(false);
    const showFullNavigation =
        !location.pathname.startsWith("/profile") || profileReady;
    const headerRef = useRef(null);
    const navRef = useRef(null);

    const isDetails =
        location.pathname.startsWith("/issues/");

    const isContributions =
        location.pathname.startsWith("/contributions");

    const isProfile =
        location.pathname.startsWith("/profile");

    const pageClass = isContributions
        ? "app-page-contributions"
        : isProfile
            ? "app-page-profile"
            : isDetails
                ? "app-page-details"
                : "app-page-discover";

    useLayoutEffect(() => {
        const header = headerRef.current;
        const nav = navRef.current;

        if (!header || !nav) return;

        function measure() {
            const active = nav.querySelector(".active");
            const parentRect = nav.getBoundingClientRect();
            const activeRect = active?.getBoundingClientRect();

            nav.style.setProperty(
                "--nav-x",
                `${activeRect
                    ? activeRect.left - parentRect.left
                    : 0}px`
            );

            nav.style.setProperty(
                "--nav-y",
                `${activeRect
                    ? activeRect.top - parentRect.top
                    : 0}px`
            );

            nav.style.setProperty(
                "--nav-width",
                `${activeRect?.width || 0}px`
            );

            nav.style.setProperty(
                "--nav-height",
                `${activeRect?.height || 0}px`
            );

            document.documentElement.style.setProperty(
                "--os-header-height",
                `${header.offsetHeight}px`
            );
        }

        measure();

        const observer =
            typeof ResizeObserver !== "undefined"
                ? new ResizeObserver(measure)
                : null;

        observer?.observe(header);
        observer?.observe(nav);

        nav.querySelectorAll(".app-nav-link")
            .forEach(link => observer?.observe(link));

        window.addEventListener("resize", measure);

        return () => {
            observer?.disconnect();
            window.removeEventListener("resize", measure);

            document.documentElement.style.removeProperty(
                "--os-header-height"
            );
        };
    }, [location.pathname, showFullNavigation]);

    return (
        <div className={`app-shell ${pageClass}`}>
            <div
                className="app-background"
                aria-hidden="true"
            />

            <header
                className="app-header"
                ref={headerRef}
            >
                <NavLink
                    to={showFullNavigation ? "/discover" : "/profile"}
                    className="app-brand"
                >
                    <OpenScoutSymbol />
                    <span>OpenScout</span>
                </NavLink>

                <nav
                    className="app-navigation"
                    aria-label="Main navigation"
                    ref={navRef}
                >
          <OpenScoutThemeSwitch />
                    {showFullNavigation && (<>
                    <NavLink
                        to="/discover"
                        className={({ isActive }) =>
                            getNavClass({
                                isActive: isActive || isDetails
                            })
                        }
                    >
                        Discover
                    </NavLink>

                    <NavLink
                        to="/contributions"
                        className={getNavClass}
                    >
                        My Contributions
                    </NavLink>
                    </>)}

                    <NavLink
                        to="/profile"
                        className={getNavClass}
                    >
                        Profile
                    </NavLink>
                </nav>
            </header>

            <main className="app-content">
                <Outlet context={setProfileReady} />
            </main>
        </div>
    );
}

function OpenScoutThemeSwitch() {
  const [theme, setTheme] = useThemeState(() => {
    try {
      return localStorage.getItem("openscout-theme") === "light"
        ? "light"
        : "dark"
    } catch {
      return "dark"
    }
  })

  useThemeLayoutEffect(() => {
    document.documentElement.dataset.theme = theme

    try {
      localStorage.setItem("openscout-theme", theme)
    } catch {
      // Theme remains available for the current session.
    }
  }, [theme])

  const isLight = theme === "light"

  return (
    <button
      type="button"
      className="os-theme-switch"
      role="switch"
      aria-label="Light theme"
      aria-checked={isLight}
      title={isLight ? "Switch to dark theme" : "Switch to light theme"}
      onClick={() => setTheme(isLight ? "dark" : "light")}
    >
      <span className={`os-theme-icon ${isLight ? "selected" : ""}`}>
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5" />
        </svg>
      </span>

      <span className={`os-theme-icon ${!isLight ? "selected" : ""}`}>
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M20.9 13.35A9 9 0 0 1 10.65 3.1 9 9 0 1 0 20.9 13.35Z" />
        </svg>
      </span>
    </button>
  )
}

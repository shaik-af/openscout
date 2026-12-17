import { NavLink, Outlet } from "react-router-dom";
import "./AppLayout.css";

function getNavClass({ isActive }) {
    return isActive
        ? "app-nav-link active"
        : "app-nav-link";
}

export default function AppLayout() {
    return (
        <div className="app-shell">
            <header className="app-header">
                <NavLink
                    to="/discover"
                    className="app-brand"
                >
                    OpenScout
                </NavLink>

                <nav
                    className="app-navigation"
                    aria-label="Main navigation"
                >
                    <NavLink
                        to="/discover"
                        className={getNavClass}
                    >
                        Discover
                    </NavLink>

                    <NavLink
                        to="/contributions"
                        className={getNavClass}
                    >
                        My Contributions
                    </NavLink>

                    <NavLink
                        to="/profile"
                        className={getNavClass}
                    >
                        Profile
                    </NavLink>
                </nav>
            </header>

            <main className="app-content">
                <Outlet />
            </main>
        </div>
    );
}
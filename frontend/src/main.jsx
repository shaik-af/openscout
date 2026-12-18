// import { StrictMode } from "react";
// import { createRoot } from "react-dom/client";

// import {
//     BrowserRouter,
//     Navigate,
//     Route,
//     Routes
// } from "react-router-dom";

// import "./index.css";

// import App from "./App.jsx";

// import AppLayout
//     from "./layouts/AppLayout.jsx";

// import DiscoverPage
//     from "./pages/DiscoverPage.jsx";

// import IssueDetailsPage
//     from "./pages/IssueDetailsPage.jsx";

// import MyContributionsPage
//     from "./pages/MyContributionsPage.jsx";

// import NotFoundPage
//     from "./pages/NotFoundPage.jsx";

// import ContributionProvider
//     from "./context/ContributionProvider.jsx";

// createRoot(
//     document.getElementById("root")
// ).render(
//     <StrictMode>
//         <BrowserRouter>
//             <ContributionProvider>
//                 <Routes>
//                     <Route
//                         path="/"
//                         element={
//                             <Navigate
//                                 to="/profile"
//                                 replace
//                             />
//                         }
//                     />

//                     <Route
//                         path="/"
//                         element={<AppLayout />}
//                     >
//                         <Route
//                             path="discover"
//                             element={<DiscoverPage />}
//                         />

//                         <Route
//                             path="issues/:owner/:repo/:number"
//                             element={<IssueDetailsPage />}
//                         />

//                         <Route
//                             path="contributions"
//                             element={<MyContributionsPage />}
//                         />

//                         <Route
//                             path="profile"
//                             element={<App />}
//                         />

//                         <Route
//                             path="*"
//                             element={<NotFoundPage />}
//                         />
//                     </Route>
//                 </Routes>
//             </ContributionProvider>
//         </BrowserRouter>
//     </StrictMode>
// );
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import {
    BrowserRouter,
    Navigate,
    Route,
    Routes
} from "react-router-dom";

import "./index.css";

import App from "./App.jsx";

import AppLayout
    from "./layouts/AppLayout.jsx";

import DiscoverPage
    from "./pages/DiscoverPage.jsx";

import IssueDetailsPage
    from "./pages/IssueDetailsPage.jsx";

import MyContributionsPage
    from "./pages/MyContributionsPage.jsx";

import NotFoundPage
    from "./pages/NotFoundPage.jsx";

import ContributionProvider
    from "./context/ContributionProvider.jsx";

import "./OpenScoutTheme.css";

createRoot(
    document.getElementById("root")
).render(
    <StrictMode>
        <BrowserRouter>
            <ContributionProvider>
                <Routes>
                    <Route
    path="/"
    element={
        <Navigate
            to="/discover"
            replace
        />
    }
/>

                    <Route
                        path="/"
                        element={<AppLayout />}
                    >
                        <Route
                            path="discover"
                            element={<DiscoverPage />}
                        />

                        <Route
                            path="issues/:owner/:repo/:number"
                            element={<IssueDetailsPage />}
                        />

                        <Route
                            path="contributions"
                            element={<MyContributionsPage />}
                        />

                        <Route
                            path="profile"
                            element={<App />}
                        />

                        <Route
                            path="*"
                            element={<NotFoundPage />}
                        />
                    </Route>
                </Routes>
            </ContributionProvider>
        </BrowserRouter>
    </StrictMode>
);
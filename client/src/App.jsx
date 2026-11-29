import { Routes, Route } from "react-router-dom";
import { useState, useEffect } from "react";

import Home from "./pages/Home";
import About from "./pages/About";
import Login from "./pages/Login";
import Profile from "./pages/Profile";
import EditProfile from "./pages/EditProfile";
import Register from "./pages/Register";
import ForgotPassword from "./pages/ForgotPassword";
import VerifyOtp from "./pages/VerifyOtp";
import ResetPassword from "./pages/ResetPassword";
import Navbar from "./components/Navbar";
import SearchResults from "./pages/SearchResults";
import JobDetails from "./pages/JobDetails";
import RecomJobDetails from "./pages/recomJobDetails";
import SearchProfiles from "./pages/SearchProfiles";
import PublicProfile from "./pages/PublicProfile";
import SavedJobs from "./pages/SavedJobs";
import ApplicationTracking from "./pages/ApplicationTracking";
import Chat from "./pages/Chat";
import Interview from "./pages/Interview";
import Connections from "./pages/Connections";
import Feed from "./pages/Feed";
import ContactUs from "./pages/ContactUs";

import { ChatProvider } from "./context/ChatContext";

function App() {
  const [isLoggedIn, setIsLoggedIn] = useState(
    () => Boolean(localStorage.getItem("token"))
  );

  // Check authentication on page reload
  useEffect(() => {
    const token = localStorage.getItem("token");

    setIsLoggedIn(Boolean(token));
  }, []);

  // Synchronize messaging authentication
  // whenever the user logs in or logs out
  useEffect(() => {
    window.dispatchEvent(
      new Event("careersync:auth-change")
    );
  }, [isLoggedIn]);

  return (
    <ChatProvider>

      <Navbar
        isLoggedIn={isLoggedIn}
        setIsLoggedIn={setIsLoggedIn}
      />

      <Routes>

        <Route
          path="/"
          element={<Home />}
        />

        <Route
          path="/about"
          element={<About />}
        />

        <Route
          path="/login"
          element={
            <Login setIsLoggedIn={setIsLoggedIn} />
          }
        />

        <Route
          path="/profile"
          element={<Profile />}
        />

        <Route
          path="/edit-profile"
          element={<EditProfile />}
        />

        <Route
          path="/forgot-password"
          element={<ForgotPassword />}
        />

        <Route
          path="/verify-otp"
          element={<VerifyOtp />}
        />

        <Route
          path="/reset-password"
          element={<ResetPassword />}
        />

        <Route
          path="/register"
          element={<Register />}
        />

        <Route
          path="/search-results"
          element={<SearchResults />}
        />

        <Route
          path="/job-details"
          element={<JobDetails />}
        />

        <Route
          path="/recom-job-details"
          element={<RecomJobDetails />}
        />

        <Route
          path="/search-profiles"
          element={<SearchProfiles />}
        />

        <Route
          path="/public-profile/:userId"
          element={<PublicProfile />}
        />

        <Route
          path="/saved-jobs"
          element={<SavedJobs />}
        />

        <Route
          path="/application-tracking"
          element={<ApplicationTracking />}
        />

        <Route
          path="/chat/:userId"
          element={<Chat />}
        />

        <Route
          path="/interview"
          element={<Interview />}
        />

        <Route
          path="/connections"
          element={<Connections />}
        />

        <Route
          path="/feed"
          element={<Feed />}
        />

        <Route
          path="/contact"
          element={<ContactUs />}
        />

      </Routes>

    </ChatProvider>
  );
}

export default App;

import React from "react";
import { BrowserRouter as Router, Routes, Route, Link, useLocation } from "react-router-dom";

import UserRegister from "./UserRegister";
import UserLogin from "./UserLogin";
import AdminLogin from "./AdminLogin";
import AdminDashboard from "./AdminDashboard";
import UserHome from "./UserHome";
import "./App.css";


function App() {
  const location = useLocation();
  const hideNav = location.pathname === "/home" || location.pathname === "/admin/dashboard";
  return (
    <div className={hideNav ? "App dashboard-mode" : "App"}>
      {!hideNav && (
        <nav className="main-nav">
          <Link to="/register">User Register</Link>
          <Link to="/login">User Login</Link>
          <Link to="/admin">Admin Login</Link>
        </nav>
      )}
      <Routes>
        <Route path="/register" element={<UserRegister />} />
        <Route path="/login" element={<UserLogin />} />
        <Route path="/admin" element={<AdminLogin />} />
        <Route path="/admin/dashboard" element={<AdminDashboard />} />
        <Route path="/home" element={<UserHome />} />
        <Route path="*" element={<UserLogin />} />
      </Routes>
    </div>
  );
}


function AppWithRouter() {
  return (
    <Router>
      <App />
    </Router>
  );
}

export default AppWithRouter;

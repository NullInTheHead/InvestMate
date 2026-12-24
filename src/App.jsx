import { Navigate, Route, Routes } from "react-router-dom";
import Layout from "./components/Layout";
import Portfolio from "./pages/Portfolio";
import Market from "./pages/Market";
import AlertsPage from "./pages/AlertsPage";
import Transactions from "./pages/Transactions";
import Account from "./pages/Account";
import AuthPage from "./pages/AuthPage";
import Help from "./pages/Help";
import { guestTour } from "./firebase";
import { useAuth } from "./context/AuthContext";
import { BookProvider } from "./context/BookContext";

export default function App() {
  const { currentUser } = useAuth();
  return (
    <Routes>
      <Route
        path="/auth"
        element={guestTour ? <Navigate replace to="/" /> : <AuthPage />}
      />
      <Route
        element={
          <BookProvider key={currentUser?.uid || "visitor"}>
            <Layout />
          </BookProvider>
        }
      >
        <Route index element={<Portfolio />} />
        <Route path="portfolio" element={<Portfolio />} />
        <Route path="market" element={<Market />} />
        <Route
          path="crypto-prices"
          element={<Navigate replace to="/market" />}
        />
        <Route path="transactions" element={<Transactions />} />
        <Route path="alerts" element={<AlertsPage />} />
        <Route
          path="account"
          element={currentUser ? <Account /> : <Navigate replace to="/auth" />}
        />
        <Route path="support" element={<Help />} />
        <Route path="privacy" element={<Help privacy />} />
        <Route path="*" element={<Navigate replace to="/" />} />
      </Route>
    </Routes>
  );
}

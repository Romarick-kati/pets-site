import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { Layout } from './components/Layout';
import Home from './pages/Home';
import { Pets, PetDetail, Breeds, Contact, SimplePage, Match, FAQ, Blog, BlogDetail } from './pages/Pages';
import { Auth, AccountShell, Account, Saved, Enquiries, Orders, Profile, Settings } from './pages/Account';
import AdminShell, { AdminLogin } from './pages/Admin';
import Checkout from './pages/Checkout';
import NotFound from './pages/NotFound';
import PasswordReset from './pages/PasswordReset';
import { AuthProvider } from './lib/auth';
import { RegionProvider } from './lib/region';
import { Sell, Help, ReviewsPage, BreedDetail } from './pages/More';
import { PreferencesProvider } from './lib/preferences';

const content = ['about', 'how-it-works', 'standards', 'health-and-care', 'safety', 'privacy', 'terms', 'cookies'];

export default function App() {
  return (
    <BrowserRouter>
      <PreferencesProvider><RegionProvider><AuthProvider>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Home />} />
            <Route path="pets" element={<Pets />} />
            <Route path="pets/:slug" element={<PetDetail />} />
            <Route path="checkout/:slug" element={<Checkout />} />
            <Route path="breeds" element={<Breeds />} />
            <Route path="breeds/:slug" element={<BreedDetail />} />
            <Route path="sell" element={<Sell />} />
            <Route path="help" element={<Help />} />
            <Route path="reviews" element={<ReviewsPage />} />
            <Route path="match" element={<Match />} />
            {content.map((p) => <Route key={p} path={p} element={<SimplePage />} />)}
            <Route path="contact" element={<Contact />} />
            <Route path="faq" element={<FAQ />} />
            <Route path="blog" element={<Blog />} />
            <Route path="blog/:slug" element={<BlogDetail />} />
            <Route path="login" element={<Auth />} />
            <Route path="register" element={<Auth mode="register" />} />
            <Route path="forgot-password" element={<PasswordReset />} />
            <Route path="account" element={<AccountShell />}>
              <Route index element={<Account />} />
              <Route path="saved" element={<Saved />} />
              <Route path="orders" element={<Orders />} />
              <Route path="enquiries" element={<Enquiries />} />
              <Route path="profile" element={<Profile />} />
              <Route path="settings" element={<Settings />} />
            </Route>
          </Route>
          <Route path="/admin/login" element={<AdminLogin />} />
          <Route path="/admin/*" element={<AdminShell />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </AuthProvider></RegionProvider></PreferencesProvider>
    </BrowserRouter>
  );
}

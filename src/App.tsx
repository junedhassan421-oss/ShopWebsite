import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { AppProvider } from './context/AppContext.tsx';
import { Navbar } from './components/Navbar.tsx';
import { Footer } from './components/Footer.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { AboutPage } from './pages/AboutPage.tsx';
import { CollectionPage } from './pages/CollectionPage.tsx';
import { ProductDetailPage } from './pages/ProductDetailPage.tsx';
import { ProjectsPage } from './pages/ProjectsPage.tsx';
import { GalleryPage } from './pages/GalleryPage.tsx';
import { VideosPage } from './pages/VideosPage.tsx';
import { MaterialsPage } from './pages/MaterialsPage.tsx';
import { ContactPage } from './pages/ContactPage.tsx';
import { QuotePage } from './pages/QuotePage.tsx';
import { AuthPage } from './pages/AuthPage.tsx';
import { AccountPage } from './pages/AccountPage.tsx';
import { CartCheckoutPage } from './pages/CartCheckoutPage.tsx';
import { AdminPage } from './pages/AdminPage.tsx';

export default function App() {
  return (
    <BrowserRouter>
      <AppProvider>
        <div className="min-h-screen flex flex-col bg-[#0B0C0E] text-[#F4F5F7]">
          <Navbar />
          <main className="flex-1">
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/services" element={<CollectionPage />} />
              <Route path="/services/:slug" element={<CollectionPage />} />
              <Route path="/services/group/:group" element={<CollectionPage />} />
              <Route path="/product/:slug" element={<ProductDetailPage />} />
              <Route path="/projects" element={<ProjectsPage />} />
              <Route path="/gallery" element={<GalleryPage />} />
              <Route path="/videos" element={<VideosPage />} />
              <Route path="/materials" element={<MaterialsPage />} />
              <Route path="/contact" element={<ContactPage />} />
              <Route path="/quote" element={<QuotePage />} />
              <Route path="/login" element={<AuthPage />} />
              <Route path="/account" element={<AccountPage />} />
              <Route path="/cart" element={<CartCheckoutPage />} />
              <Route path="/admin" element={<AdminPage />} />
              <Route path="*" element={<HomePage />} />
            </Routes>
          </main>
          <Footer />
        </div>
      </AppProvider>
    </BrowserRouter>
  );
}

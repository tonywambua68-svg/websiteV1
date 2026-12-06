import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom'
import { lazy, Suspense } from 'react'
import Layout from '@/components/Layout'
import Home from '@/pages/Home'
import Shop from '@/pages/Shop'
import Categories from '@/pages/Categories'
import CategoryDetail from '@/pages/CategoryDetail'
import ProductDetail from '@/pages/ProductDetail'
import BlogListing from '@/pages/BlogListing'
import BlogArticle from '@/pages/BlogArticle'
import Cart from '@/pages/Cart'
import Checkout from '@/pages/Checkout'
import OrderTracking from '@/pages/OrderTracking'
import OrderConfirmation from '@/pages/OrderConfirmation'
import InvoiceDownload from '@/pages/InvoiceDownload'
import AboutUs from '@/pages/AboutUs'
import FAQ from '@/pages/FAQ'
import Contact from '@/pages/Contact'
import Login from '@/pages/Login'
import ResetPassword from '@/pages/ResetPassword'
import Account from '@/pages/Account'
import NotFound from '@/pages/NotFound'
import Wishlist from '@/pages/Wishlist'
import Compare from '@/pages/Compare'
import Maintenance from '@/pages/Maintenance'
import LaptopFinder from '@/pages/LaptopFinder'
import { InfoPage, SupportFormPage } from '@/pages/InfoPages'
import HelpCentre from '@/pages/HelpCentre'
import HelpArticle from '@/pages/HelpArticle'
import Returns from '@/pages/Returns'
import BusinessSales from '@/pages/BusinessSales'
import NewsletterUnsubscribe from '@/pages/NewsletterUnsubscribe'

// Admin is code-split so the storefront never downloads TipTap/XLSX/admin code.
const AdminDashboard = lazy(() => import('@/pages/admin/Dashboard'))
const AdminProducts = lazy(() => import('@/pages/admin/Products'))
const AdminProductForm = lazy(() => import('@/pages/admin/ProductForm'))
const AdminCategories = lazy(() => import('@/pages/admin/Categories'))
const AdminBlog = lazy(() => import('@/pages/admin/BlogAdmin'))
const AdminBlogPreview = lazy(() => import('@/pages/admin/BlogPreview'))
const AdminBrands = lazy(() => import('@/pages/admin/Brands'))
const AdminInventory = lazy(() => import('@/pages/admin/Inventory'))
const AdminOrders = lazy(() => import('@/pages/admin/Orders'))
const AdminOrderDetail = lazy(() => import('@/pages/admin/OrderDetail'))
const AdminResearch = lazy(() => import('@/pages/admin/Research'))
const AdminSuppliers = lazy(() => import('@/pages/admin/Suppliers'))
const AdminEmployees = lazy(() => import('@/pages/admin/Employees'))
const AdminCustomers = lazy(() => import('@/pages/admin/Customers'))
const AdminCustomerDetail = lazy(() => import('@/pages/admin/CustomerDetail'))
const AdminFinance = lazy(() => import('@/pages/admin/Finance'))
const AdminSettings = lazy(() => import('@/pages/admin/Settings'))
const AdminDeliveryManagement = lazy(() => import('@/pages/admin/DeliveryManagement'))
const AdminDeliveryZones = lazy(() => import('@/pages/admin/DeliveryZones'))
const AdminProductImport = lazy(() => import('@/pages/admin/ProductImport'))
const AdminProductReview = lazy(() => import('@/pages/admin/ProductReview'))
const AdminProductPublishing = lazy(() => import('@/pages/admin/ProductPublishing'))
const AdminPricingRules = lazy(() => import('@/pages/admin/PricingRules'))
const AdminMarketing = lazy(() => import('@/pages/admin/Marketing'))
const AdminSalesInsights = lazy(() => import('@/pages/admin/SalesInsights'))
const AdminReviews = lazy(() => import('@/pages/admin/Reviews'))
const AdminHomepageSections = lazy(() => import('@/pages/admin/HomepageSections'))
const AdminCollections = lazy(() => import('@/pages/admin/Collections'))
const AdminProductReports = lazy(() => import('@/pages/admin/ProductReports'))
const AdminReturns = lazy(() => import('@/pages/admin/Returns'))
const AdminSpecTemplates = lazy(() => import('@/pages/admin/SpecTemplates'))
const AdminHelp = lazy(() => import('@/pages/admin/HelpContent'))
const AdminBanners = lazy(() => import('@/pages/admin/Banners'))
const AdminBusinessEnquiries = lazy(() => import('@/pages/admin/BusinessEnquiries'))
const AdminPaymentSettings = lazy(() => import('@/pages/admin/PaymentSettings'))
const AdminNewsletter = lazy(() => import('@/pages/admin/Newsletter'))
const AdminEmailLog = lazy(() => import('@/pages/admin/EmailLog'))
const AdminInvoices = lazy(() => import('@/pages/admin/Invoices'))
const AdminSupport = lazy(() => import('@/pages/admin/Support'))
const AdminActivityCentre = lazy(() => import('@/pages/admin/ActivityCentre'))
const AdminAbandonedCarts = lazy(() => import('@/pages/admin/AbandonedCarts'))
const AdminCancellations = lazy(() => import('@/pages/admin/Cancellations'))
const AdminCustomerInsights = lazy(() => import('@/pages/admin/CustomerInsights'))

const AdminFallback = (
  <div className="grid min-h-[50vh] place-items-center text-sm text-muted">Loading…</div>
)

import EmployeeLayout from '@/pages/employee/EmployeeLayout'

const MAINTENANCE_MODE = import.meta.env.VITE_MAINTENANCE_MODE === 'true'

function App() {
  if (MAINTENANCE_MODE) {
    return <Maintenance />
  }

  return (
    <Router>
      <Suspense fallback={AdminFallback}>
      <Routes>
        <Route path="/" element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="shop" element={<Shop />} />
          <Route path="categories" element={<Categories />} />
          <Route path="category/:slug" element={<CategoryDetail />} />
          <Route path="product/:slug" element={<ProductDetail />} />
          <Route path="cart" element={<Cart />} />
          <Route path="checkout" element={<Checkout />} />
          <Route path="order-tracking" element={<OrderTracking />} />
          <Route path="order-confirmation/:orderNumber" element={<OrderConfirmation />} />
          <Route path="invoice/:invoiceNumber" element={<InvoiceDownload />} />
          <Route path="wishlist" element={<Wishlist />} />
          <Route path="compare" element={<Compare />} />
          <Route path="laptop-finder" element={<LaptopFinder />} />
          <Route path="policies/:slug" element={<InfoPage />} />
          <Route path="how-to-order" element={<InfoPage slug="how-to-order" />} />
          <Route path="help" element={<HelpCentre />} />
      <Route path="help/:slug" element={<HelpArticle />} />
          <Route path="product-request" element={<SupportFormPage kind="request" />} />
          <Route path="report-product" element={<SupportFormPage kind="report" />} />
          <Route path="bulk-orders" element={<SupportFormPage kind="bulk" />} />
          <Route path="business-sales" element={<BusinessSales />} />
          <Route path="newsletter-unsubscribe" element={<NewsletterUnsubscribe />} />
          <Route path="login" element={<Login />} />
          <Route path="register" element={<Login />} />
          <Route path="blog" element={<BlogListing />} />
          <Route path="blog/:slug" element={<BlogArticle />} />
          <Route path="account" element={<Account />} />
      <Route path="returns" element={<Returns />} />
          <Route path="reset-password" element={<ResetPassword />} />
        </Route>

        {/* Admin blog routes */}
        <Route path="admin/blog" element={<AdminBlog />} />
        <Route path="admin/blog/new" element={<AdminBlog />} />
        <Route path="admin/blog/edit/:id" element={<AdminBlog />} />
        <Route path="admin/blog/preview/:id" element={<AdminBlogPreview />} />

        {/* Admin routes — protected by Guard inside AdminLayout */}
        <Route path="admin" element={<AdminDashboard />} />
        <Route path="admin/products" element={<AdminProducts />} />
        <Route path="admin/products/new" element={<AdminProductForm />} />
        <Route path="admin/products/edit/:id" element={<AdminProductForm />} />
        <Route path="admin/categories" element={<AdminCategories />} />
        <Route path="admin/brands" element={<AdminBrands />} />
        <Route path="admin/inventory" element={<AdminInventory />} />
        <Route path="admin/orders" element={<AdminOrders />} />
        <Route path="admin/orders/:id" element={<AdminOrderDetail />} />
        <Route path="admin/research" element={<AdminResearch />} />
        <Route path="admin/suppliers" element={<AdminSuppliers />} />
        <Route path="admin/employees" element={<AdminEmployees />} />
        <Route path="admin/customers" element={<AdminCustomers />} />
        <Route path="admin/customers/:id" element={<AdminCustomerDetail />} />
        <Route path="admin/finance" element={<AdminFinance />} />
        <Route path="admin/settings" element={<AdminSettings />} />
        <Route path="admin/delivery-zones" element={<AdminDeliveryZones />} />
        <Route path="admin/delivery-management" element={<AdminDeliveryManagement />} />
        <Route path="admin/product-import" element={<AdminProductImport />} />
        <Route path="admin/product-review/:id" element={<AdminProductReview />} />
        <Route path="admin/product-publishing" element={<AdminProductPublishing />} />
        <Route path="admin/pricing-rules" element={<AdminPricingRules />} />
        <Route path="admin/marketing" element={<AdminMarketing />} />
        <Route path="admin/sales-insights" element={<AdminSalesInsights />} />
        <Route path="admin/reviews" element={<AdminReviews />} />
        <Route path="admin/homepage-sections" element={<AdminHomepageSections />} />
        <Route path="admin/collections" element={<AdminCollections />} />
        <Route path="admin/product-reports" element={<AdminProductReports />} />
      <Route path="admin/returns" element={<AdminReturns />} />
      <Route path="admin/spec-templates" element={<AdminSpecTemplates />} />
      <Route path="admin/help" element={<AdminHelp />} />
        <Route path="admin/banners" element={<AdminBanners />} />
        <Route path="admin/business-enquiries" element={<AdminBusinessEnquiries />} />
        <Route path="admin/payment-settings" element={<AdminPaymentSettings />} />
        <Route path="admin/newsletter" element={<AdminNewsletter />} />
        <Route path="admin/email-log" element={<AdminEmailLog />} />
        <Route path="admin/invoices" element={<AdminInvoices />} />
        <Route path="admin/support" element={<AdminSupport />} />
        <Route path="admin/activity-centre" element={<AdminActivityCentre />} />
        <Route path="admin/abandoned-carts" element={<AdminAbandonedCarts />} />
        <Route path="admin/cancellations" element={<AdminCancellations />} />
        <Route path="admin/customer-insights" element={<AdminCustomerInsights />} />

        {/* Employee routes — protected by Guard inside EmployeeLayout */}
        <Route path="employee" element={<EmployeeLayout />} />

        {/* Fallback */}
          <Route path="about" element={<AboutUs />} />
          <Route path="faq" element={<FAQ />} />
          <Route path="contact" element={<Contact />} />
          <Route path="*" element={<NotFound />} />
      </Routes>
      </Suspense>
    </Router>
  )
}

export default App

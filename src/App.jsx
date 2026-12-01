import { Routes, Route, Navigate } from "react-router-dom";
import ProtectedRoute from "./components/ProtectedRoute";
import Layout from "./components/Layout";

import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import AccountsList from "./pages/AccountsList";
import AccountDetail from "./pages/AccountDetail";
import AccountForm from "./pages/AccountForm";
import AppsList from "./pages/AppsList";
import AppDetail from "./pages/AppDetail";
import AppForm from "./pages/AppForm";
import AppsCompare from "./pages/AppsCompare";
import AppDetailFull from "./pages/AppDetailFull";
import Portfolio from "./pages/Portfolio";
import NgdApps from "./pages/NgdApps";
import LinksList from "./pages/LinksList";
import ClientsList from "./pages/ClientsList";
import ClientDetail from "./pages/ClientDetail";
import ClientForm from "./pages/ClientForm";
import EmployeesList from "./pages/EmployeesList";
import EmployeeDetail from "./pages/EmployeeDetail";
import EmployeeForm from "./pages/EmployeeForm";
import ImportEmployees from "./pages/ImportEmployees";
import InvoicesList from "./pages/InvoicesList";
import BusinessProfile from "./pages/BusinessProfile";
import InvoiceDetail from "./pages/InvoiceDetail";
import InvoiceForm from "./pages/InvoiceForm";
import UsersList from "./pages/UsersList";
import UserForm from "./pages/UserForm";
import AuditLog from "./pages/AuditLog";
import Archived from "./pages/Archived";

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />

      {/* Compare view renders standalone — NO sidebar/Layout — so a shared link is
          a clean full-page view. A saved :linkId link is PUBLIC (no login), so it
          opens for anyone who has the link. The ids-based form still needs sign-in
          (it reads the apps cache). */}
      <Route path="/apps/compare" element={<ProtectedRoute><AppsCompare /></ProtectedRoute>} />
      <Route path="/apps/compare/:linkId" element={<AppsCompare />} />
      {/* Full-screen (sidebar-less) app detail — used by "Full detail →" on a
          compare page so drilling in stays full-screen. Signed-in only. Normal
          /apps/:id (inside Layout, with sidebar) is unchanged. */}
      <Route path="/apps/:id/full" element={<ProtectedRoute requireView="apps"><AppDetailFull /></ProtectedRoute>} />

      <Route
        element={
          <ProtectedRoute>
            <Layout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Dashboard />} />

        <Route path="accounts" element={<ProtectedRoute requireView="accounts"><AccountsList /></ProtectedRoute>} />
        <Route path="accounts/new" element={<ProtectedRoute requireView="accounts"><AccountForm /></ProtectedRoute>} />
        <Route path="accounts/:id" element={<ProtectedRoute requireView="accounts"><AccountDetail /></ProtectedRoute>} />
        <Route path="accounts/:id/edit" element={<ProtectedRoute requireView="accounts"><AccountForm /></ProtectedRoute>} />

        <Route path="apps" element={<ProtectedRoute requireView="apps"><AppsList /></ProtectedRoute>} />
        <Route path="apps/new" element={<ProtectedRoute requireView="apps"><AppForm /></ProtectedRoute>} />
        <Route path="apps/:id" element={<ProtectedRoute requireView="apps"><AppDetail /></ProtectedRoute>} />
        <Route path="apps/:id/edit" element={<ProtectedRoute requireView="apps"><AppForm /></ProtectedRoute>} />

        <Route path="portfolio" element={<ProtectedRoute requireView="portfolio"><Portfolio /></ProtectedRoute>} />
        <Route path="ngd-apps" element={<ProtectedRoute requireView="ngdApps"><NgdApps /></ProtectedRoute>} />

        <Route path="clients" element={<ProtectedRoute requireView="clients"><ClientsList /></ProtectedRoute>} />
        <Route path="clients/new" element={<ProtectedRoute requireView="clients"><ClientForm /></ProtectedRoute>} />
        <Route path="clients/:id" element={<ProtectedRoute requireView="clients"><ClientDetail /></ProtectedRoute>} />
        <Route path="clients/:id/edit" element={<ProtectedRoute requireView="clients"><ClientForm /></ProtectedRoute>} />

        <Route path="employees" element={<ProtectedRoute requireView="employees"><EmployeesList /></ProtectedRoute>} />
        <Route path="employees/new" element={<ProtectedRoute requireView="employees"><EmployeeForm /></ProtectedRoute>} />
        <Route path="employees/:id" element={<ProtectedRoute requireView="employees"><EmployeeDetail /></ProtectedRoute>} />
        <Route path="employees/:id/edit" element={<ProtectedRoute requireView="employees"><EmployeeForm /></ProtectedRoute>} />
        {/* One-time spreadsheet import — remove after use */}
        <Route path="import-employees" element={<ProtectedRoute adminOnly><ImportEmployees /></ProtectedRoute>} />

        <Route path="business-profile" element={<ProtectedRoute adminOnly><BusinessProfile /></ProtectedRoute>} />

        {/* Invoices are admin-only, top to bottom. */}
        <Route path="invoices" element={<ProtectedRoute adminOnly><InvoicesList /></ProtectedRoute>} />
        <Route path="invoices/new" element={<ProtectedRoute adminOnly><InvoiceForm /></ProtectedRoute>} />
        <Route path="invoices/:id" element={<ProtectedRoute adminOnly><InvoiceDetail /></ProtectedRoute>} />
        <Route path="invoices/:id/edit" element={<ProtectedRoute adminOnly><InvoiceForm /></ProtectedRoute>} />

        <Route path="archived" element={<ProtectedRoute adminOnly><Archived /></ProtectedRoute>} />

        <Route path="users" element={<ProtectedRoute adminOnly><UsersList /></ProtectedRoute>} />
        <Route path="users/new" element={<ProtectedRoute adminOnly><UserForm /></ProtectedRoute>} />
        <Route path="users/:id/edit" element={<ProtectedRoute adminOnly><UserForm /></ProtectedRoute>} />

        <Route path="audit" element={<ProtectedRoute adminOnly><AuditLog /></ProtectedRoute>} />

        {/* Saved compare links — admin-only management screen. */}
        <Route path="links" element={<ProtectedRoute adminOnly><LinksList /></ProtectedRoute>} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

import { useState } from "react";
import { NavLink } from "react-router-dom";
import {
  LayoutDashboard,
  Users2,
  AppWindow,
  Briefcase,
  LayoutGrid,
  Contact,
  Users,
  ReceiptText,
  Building2,
  Archive,
  UserCog,
  ScrollText,
  Link2,
  LogOut,
  KeyRound,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { usePermissions } from "../hooks/usePermissions";
import ChangePasswordModal from "./ChangePasswordModal";

export default function Sidebar({ onNavigate }) {
  const { profile, signOut } = useAuth();
  const { isAdmin, can } = usePermissions();
  const [pwOpen, setPwOpen] = useState(false);

  const links = [
    { to: "/", label: "Dashboard", icon: LayoutDashboard, show: true, end: true },
    { to: "/accounts", label: "Accounts", icon: Users2, show: can("accounts", "view") },
    { to: "/apps", label: "Apps", icon: AppWindow, show: can("apps", "view") },
    { to: "/portfolio", label: "Portfolio", icon: Briefcase, show: can("portfolio", "view") },
    { to: "/ngd-apps", label: "NGD Apps", icon: LayoutGrid, show: can("ngdApps", "view") },
    { to: "/clients", label: "Client", icon: Contact, show: can("clients", "view") },
    { to: "/employees", label: "Employee", icon: Users, show: can("employees", "view") },
    { to: "/invoices", label: "Invoices", icon: ReceiptText, show: isAdmin },
    // Archived records are admin-only — sub-users never see them.
    { to: "/archived", label: "Archived", icon: Archive, show: isAdmin },
    { to: "/business-profile", label: "Business Profile", icon: Building2, show: isAdmin },
    { to: "/users", label: "Users", icon: UserCog, show: isAdmin },
    { to: "/audit", label: "Audit Log", icon: ScrollText, show: isAdmin },
    { to: "/links", label: "Links", icon: Link2, show: isAdmin },
  ];

  const base =
    "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors";
  const cls = ({ isActive }) =>
    `${base} ${
      isActive
        ? "bg-indigo-50 text-indigo-700"
        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
    }`;

  return (
    <div className="flex h-full flex-col">
      <div className="px-4 py-5">
        <div className="text-base font-semibold text-slate-900">Play Admin</div>
        <div className="text-xs text-slate-400">Console manager</div>
      </div>

      <nav className="flex-1 space-y-1 px-3">
        {links
          .filter((l) => l.show)
          .map((l) => (
            <NavLink key={l.to} to={l.to} end={l.end} className={cls} onClick={onNavigate}>
              <l.icon size={18} />
              {l.label}
            </NavLink>
          ))}
      </nav>

      <div className="border-t border-slate-200 p-3">
        <div className="truncate px-2 text-xs text-slate-500" title={profile?.email}>
          {profile?.displayName || profile?.email}
        </div>
        <div className="truncate px-2 text-xs text-slate-400" title={profile?.email}>
          {profile?.email}
        </div>
        <button
          onClick={() => setPwOpen(true)}
          className="mt-2 flex w-full items-center gap-2 rounded-lg px-2 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100"
        >
          <KeyRound size={16} />
          Change password
        </button>
        <button
          onClick={signOut}
          className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100"
        >
          <LogOut size={16} />
          Sign out
        </button>
      </div>

      <ChangePasswordModal open={pwOpen} onClose={() => setPwOpen(false)} />
    </div>
  );
}

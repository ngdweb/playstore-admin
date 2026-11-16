import { createContext, useContext, useEffect, useState, useCallback } from "react";
import { collection, doc, getDoc, getDocs, query, where } from "firebase/firestore";
import { db } from "../firebase";
import { useAuth } from "./AuthContext";
import { usePermissions } from "../hooks/usePermissions";

const DataCtx = createContext(null);
export const useData = () => useContext(DataCtx);

const snapToRows = (snap) => snap.docs.map((d) => ({ id: d.id, ...d.data() }));

export function DataProvider({ children }) {
  const { profile } = useAuth();
  const { can } = usePermissions();

  const [accounts, setAccounts] = useState([]);
  const [apps, setApps] = useState([]);
  const [clients, setClients] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [salaryHistory, setSalaryHistory] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [companyProfile, setCompanyProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  // Archived data is loaded lazily: only fetched when the user opens the Archived
  // screen or flips a list to the "Archived" status filter.
  const [archivedAccounts, setArchivedAccounts] = useState(null);
  const [archivedApps, setArchivedApps] = useState(null);
  const [archivedClients, setArchivedClients] = useState(null);
  const [archivedEmployees, setArchivedEmployees] = useState(null);
  const [archivedInvoices, setArchivedInvoices] = useState(null);
  const [archivedLoading, setArchivedLoading] = useState(false);

  const canViewAccounts = can("accounts", "view");
  const canViewApps = can("apps", "view");
  const canViewClients = can("clients", "view");
  const canViewEmployees = can("employees", "view");
  const isAdminUser = profile?.role === "admin"; // invoices are admin-only

  const load = useCallback(async () => {
    if (!profile) return;
    setLoading(true);
    // Only query collections the user is allowed to read, or rules will reject it.
    const [accSnap, appSnap, cliSnap, empSnap, salSnap, invSnap, coSnap] = await Promise.all([
      canViewAccounts
        ? getDocs(query(collection(db, "accounts"), where("status", "==", "active")))
        : Promise.resolve(null),
      canViewApps
        ? getDocs(query(collection(db, "apps"), where("status", "==", "active")))
        : Promise.resolve(null),
      canViewClients
        ? getDocs(query(collection(db, "clients"), where("status", "==", "active")))
        : Promise.resolve(null),
      canViewEmployees
        ? getDocs(query(collection(db, "employees"), where("status", "==", "active")))
        : Promise.resolve(null),
      canViewEmployees
        ? getDocs(query(collection(db, "salaryHistory"), where("status", "==", "active")))
        : Promise.resolve(null),
      isAdminUser
        ? getDocs(query(collection(db, "invoices"), where("status", "==", "active")))
        : Promise.resolve(null),
      // Business profile printed on invoices — one cheap doc read, admin only.
      isAdminUser ? getDoc(doc(db, "settings", "company")) : Promise.resolve(null),
    ]);
    setAccounts(accSnap ? snapToRows(accSnap) : []);
    setApps(appSnap ? snapToRows(appSnap) : []);
    setClients(cliSnap ? snapToRows(cliSnap) : []);
    setEmployees(empSnap ? snapToRows(empSnap) : []);
    setSalaryHistory(salSnap ? snapToRows(salSnap) : []);
    setInvoices(invSnap ? snapToRows(invSnap) : []);
    setCompanyProfile(coSnap?.exists() ? coSnap.data() : null);
    setLoading(false);
  }, [profile, canViewAccounts, canViewApps, canViewClients, canViewEmployees, isAdminUser]);

  useEffect(() => {
    load();
  }, [load]);

  // Load archived data once (or force a refresh). Invalidated after archive/restore.
  const loadArchived = useCallback(async () => {
    setArchivedLoading(true);
    const [accSnap, appSnap, cliSnap, empSnap, invSnap] = await Promise.all([
      canViewAccounts
        ? getDocs(query(collection(db, "accounts"), where("status", "==", "archived")))
        : Promise.resolve(null),
      canViewApps
        ? getDocs(query(collection(db, "apps"), where("status", "==", "archived")))
        : Promise.resolve(null),
      canViewClients
        ? getDocs(query(collection(db, "clients"), where("status", "==", "archived")))
        : Promise.resolve(null),
      canViewEmployees
        ? getDocs(query(collection(db, "employees"), where("status", "==", "archived")))
        : Promise.resolve(null),
      isAdminUser
        ? getDocs(query(collection(db, "invoices"), where("status", "==", "archived")))
        : Promise.resolve(null),
    ]);
    setArchivedAccounts(accSnap ? snapToRows(accSnap) : []);
    setArchivedApps(appSnap ? snapToRows(appSnap) : []);
    setArchivedClients(cliSnap ? snapToRows(cliSnap) : []);
    setArchivedEmployees(empSnap ? snapToRows(empSnap) : []);
    setArchivedInvoices(invSnap ? snapToRows(invSnap) : []);
    setArchivedLoading(false);
  }, [canViewAccounts, canViewApps, canViewClients, canViewEmployees, isAdminUser]);

  // Call after any write that changes status, so caches stay correct.
  const refresh = useCallback(async () => {
    await load();
    setArchivedAccounts(null);
    setArchivedApps(null);
    setArchivedClients(null);
    setArchivedEmployees(null);
    setArchivedInvoices(null);
  }, [load]);

  return (
    <DataCtx.Provider
      value={{
        accounts,
        apps,
        clients,
        employees,
        salaryHistory,
        invoices,
        companyProfile,
        loading,
        refresh,
        archivedAccounts,
        archivedApps,
        archivedClients,
        archivedEmployees,
        archivedInvoices,
        archivedLoading,
        loadArchived,
      }}
    >
      {children}
    </DataCtx.Provider>
  );
}

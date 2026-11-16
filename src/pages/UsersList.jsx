import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { collection, getDocs, doc, updateDoc, deleteDoc, serverTimestamp } from "firebase/firestore";
import { sendPasswordResetEmail } from "firebase/auth";
import { Plus, Pencil, KeyRound, Ban, CircleCheck, Trash2 } from "lucide-react";
import { auth, db } from "../firebase";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { logAction } from "../lib/audit";
import { formatDate } from "../lib/dates";
import Spinner from "../components/Spinner";
import ConfirmDialog from "../components/ConfirmDialog";

export default function UsersList() {
  const navigate = useNavigate();
  const { profile } = useAuth();
  const toast = useToast();
  const [users, setUsers] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const load = async () => {
    const snap = await getDocs(collection(db, "users"));
    setUsers(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
  };

  useEffect(() => {
    load();
  }, []);

  const toggleStatus = async (u) => {
    const next = u.status === "active" ? "disabled" : "active";
    try {
      await updateDoc(doc(db, "users", u.id), { status: next, updatedAt: serverTimestamp() });
      await logAction({
        action: "update",
        entity: "user",
        entityId: u.id,
        entityName: u.displayName || u.email,
        changes: { status: { from: u.status, to: next } },
      });
      toast.success(next === "disabled" ? "User disabled" : "User enabled");
      load();
    } catch {
      toast.error("Failed to update user");
    }
  };

  const resetPassword = async (u) => {
    try {
      await sendPasswordResetEmail(auth, u.email);
      toast.success(`Password reset sent to ${u.email}`);
    } catch {
      toast.error("Failed to send reset email");
    }
  };

  const deleteUser = async () => {
    const u = deleteTarget;
    setDeleteTarget(null);
    try {
      await deleteDoc(doc(db, "users", u.id));
      await logAction({
        action: "delete",
        entity: "user",
        entityId: u.id,
        entityName: u.displayName || u.email,
      });
      toast.success("User record deleted");
      load();
    } catch {
      toast.error("Failed to delete user");
    }
  };

  if (!users) return <Spinner />;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-slate-900">Users</h1>
        <button
          onClick={() => navigate("/users/new")}
          className="flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-700"
        >
          <Plus size={16} /> Create Sub-User
        </button>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-3 py-2.5 font-medium">Display Name</th>
              <th className="px-3 py-2.5 font-medium">Email</th>
              <th className="px-3 py-2.5 font-medium">Role</th>
              <th className="px-3 py-2.5 font-medium">Status</th>
              <th className="px-3 py-2.5 font-medium">Created</th>
              <th className="px-3 py-2.5 text-right font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u, i) => (
              <tr key={u.id} className={`border-t border-slate-100 ${i % 2 ? "bg-slate-50/40" : ""}`}>
                <td className="px-3 py-2.5 font-medium text-slate-800">{u.displayName || "—"}</td>
                <td className="px-3 py-2.5 text-slate-600">{u.email}</td>
                <td className="px-3 py-2.5">
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                      u.role === "admin" ? "bg-indigo-100 text-indigo-700" : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {u.role}
                  </span>
                </td>
                <td className="px-3 py-2.5">
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                      u.status === "active" ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"
                    }`}
                  >
                    {u.status}
                  </span>
                </td>
                <td className="px-3 py-2.5 text-slate-500">{formatDate(u.createdAt)}</td>
                <td className="px-3 py-2.5">
                  <div className="flex justify-end gap-1">
                    {u.role !== "admin" && (
                      <>
                        <IconBtn title="Edit permissions" onClick={() => navigate(`/users/${u.id}/edit`)}>
                          <Pencil size={15} />
                        </IconBtn>
                        <IconBtn title="Send password reset" onClick={() => resetPassword(u)}>
                          <KeyRound size={15} />
                        </IconBtn>
                        {u.id !== profile.id &&
                          (u.status === "active" ? (
                            <IconBtn title="Disable" danger onClick={() => toggleStatus(u)}>
                              <Ban size={15} />
                            </IconBtn>
                          ) : (
                            <IconBtn title="Enable" onClick={() => toggleStatus(u)}>
                              <CircleCheck size={15} />
                            </IconBtn>
                          ))}
                        {u.id !== profile.id && (
                          <IconBtn title="Delete user" danger onClick={() => setDeleteTarget(u)}>
                            <Trash2 size={15} />
                          </IconBtn>
                        )}
                      </>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ConfirmDialog
        open={!!deleteTarget}
        title="Delete this user?"
        message={
          deleteTarget
            ? `"${deleteTarget.displayName || deleteTarget.email}" will be permanently removed and can no longer sign in. This can't be undone. (Their login email stays registered in Firebase and can't be reused.)`
            : ""
        }
        confirmLabel="Delete user"
        danger
        onConfirm={deleteUser}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

function IconBtn({ children, title, onClick, danger }) {
  return (
    <button
      title={title}
      onClick={onClick}
      className={`rounded-lg p-1.5 ${
        danger ? "text-red-500 hover:bg-red-50" : "text-slate-500 hover:bg-slate-100"
      }`}
    >
      {children}
    </button>
  );
}

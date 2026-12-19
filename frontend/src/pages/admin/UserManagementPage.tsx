import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, Eye, RefreshCw, Shield, UserCheck, UserX } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { SearchBar } from '@/components/common/SearchBar';
import { FilterDropdown } from '@/components/common/FilterDropdown';
import { DataTable, type DataTableColumn } from '@/components/common/DataTable';
import { StatusBadge } from '@/components/common/StatusBadge';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { Pagination } from '@/components/common/Pagination';
import { Modal } from '@/components/common/Modal';
import { ConfirmationDialog } from '@/components/common/ConfirmationDialog';
import { FormSelect } from '@/components/forms/FormSelect';
import { useAuth } from '@/context/AuthContext';
import { useAppData } from '@/context/AppDataContext';
import { useToastContext } from '@/context/ToastContext';
import { useDebounce, usePagination } from '@/hooks';
import { adminService } from '@/services';
import type { AccountStatus, ApiError, User, UserRole } from '@/types';
import { formatDate } from '@/utils/format';

const PAGE_SIZE = 10;

/**
 * Admin user management — manages account status and role metadata only.
 * Does NOT display private vendor financial records.
 */
export function UserManagementPage() {
  const { user: currentAdmin } = useAuth();
  const { users, updateUserStatus, updateUserRole, isPreviewMode } = useAppData();
  const { toast } = useToastContext();

  const [liveUsers, setLiveUsers] = useState<User[]>([]);
  const [liveTotal, setLiveTotal] = useState(0);
  const [liveTotalPages, setLiveTotalPages] = useState(1);
  const [livePage, setLivePage] = useState(1);
  const [loading, setLoading] = useState(!isPreviewMode);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [detailUser, setDetailUser] = useState<User | null>(null);
  const [statusTarget, setStatusTarget] = useState<{
    target: User;
    nextStatus: 'ACTIVE' | 'INACTIVE';
  } | null>(null);
  const [roleTarget, setRoleTarget] = useState<User | null>(null);
  const [nextRole, setNextRole] = useState<UserRole>('FARMER');
  const [confirmRoleOpen, setConfirmRoleOpen] = useState(false);

  const debouncedSearch = useDebounce(search, 200);

  const loadLiveUsers = useCallback(async () => {
    if (isPreviewMode) return;
    setLoading(true);
    setError(null);
    try {
      const res = await adminService.getUsers({
        role: roleFilter !== 'ALL' ? (roleFilter as UserRole) : undefined,
        status: statusFilter !== 'ALL' ? (statusFilter as AccountStatus) : undefined,
        page: Math.max(0, livePage - 1),
        size: PAGE_SIZE,
      });
      setLiveUsers(
        res.data.items.map((u) => ({
          id: u.id,
          fullName: u.fullName,
          email: u.email,
          phone: u.phone,
          role: u.role,
          status: u.status,
          village: u.village ?? undefined,
          district: u.district ?? undefined,
          state: u.state ?? undefined,
          avatarUrl: u.avatarUrl ?? undefined,
          createdAt: u.createdAt,
        }))
      );
      setLiveTotal(res.data.total);
      setLiveTotalPages(Math.max(1, res.data.totalPages));
    } catch (err) {
      const apiErr = err as ApiError;
      setError(apiErr.message || 'Unable to load user accounts.');
    } finally {
      setLoading(false);
    }
  }, [isPreviewMode, roleFilter, statusFilter, livePage]);

  useEffect(() => {
    if (!isPreviewMode) {
      void loadLiveUsers();
    }
  }, [isPreviewMode, loadLiveUsers]);

  const filtered = useMemo(() => {
    const base = isPreviewMode ? users : liveUsers;
    const q = debouncedSearch.trim().toLowerCase();
    return base.filter((u) => {
      if (q && !`${u.fullName} ${u.email} ${u.phone} ${u.id}`.toLowerCase().includes(q)) {
        return false;
      }
      if (isPreviewMode) {
        if (roleFilter !== 'ALL' && u.role !== roleFilter) return false;
        if (statusFilter !== 'ALL' && u.status !== statusFilter) return false;
      }
      return true;
    });
  }, [isPreviewMode, users, liveUsers, debouncedSearch, roleFilter, statusFilter]);

  const previewPagination = usePagination(filtered, 8);
  const rows = isPreviewMode ? previewPagination.paginatedItems : filtered;

  const handleConfirmStatus = async () => {
    if (!statusTarget || !currentAdmin) return;
    if (!isPreviewMode) {
      setSaving(true);
      try {
        const res = await adminService.updateUserStatus(
          statusTarget.target.id,
          statusTarget.nextStatus
        );
        setLiveUsers((prev) =>
          prev.map((u) => (u.id === res.data.id ? { ...u, status: res.data.status } : u))
        );
        toast.success(
          'Account status updated',
          `${statusTarget.target.fullName} set to ${res.data.status}.`
        );
        setStatusTarget(null);
      } catch (err) {
        const apiErr = err as ApiError;
        toast.error('Cannot update status', apiErr.message);
      } finally {
        setSaving(false);
      }
      return;
    }

    updateUserStatus(statusTarget.target.id, statusTarget.nextStatus, currentAdmin.fullName);
    toast.success(
      'Account status updated',
      `${statusTarget.target.fullName} set to ${statusTarget.nextStatus} (sample).`
    );
    setStatusTarget(null);
  };

  const handleConfirmRoleChange = async () => {
    if (!roleTarget || !currentAdmin) return;
    if (!isPreviewMode) {
      setSaving(true);
      try {
        const res = await adminService.updateUserRole(roleTarget.id, nextRole);
        setLiveUsers((prev) =>
          prev.map((u) => (u.id === res.data.id ? { ...u, role: res.data.role } : u))
        );
        toast.success('User role updated', `${roleTarget.fullName} changed to ${res.data.role}.`);
        setConfirmRoleOpen(false);
        setRoleTarget(null);
      } catch (err) {
        const apiErr = err as ApiError;
        toast.error('Cannot change role', apiErr.message);
      } finally {
        setSaving(false);
      }
      return;
    }

    updateUserRole(roleTarget.id, nextRole, currentAdmin.fullName);
    toast.success('User role updated', `${roleTarget.fullName} changed to ${nextRole} (sample).`);
    setConfirmRoleOpen(false);
    setRoleTarget(null);
  };

  const columns: DataTableColumn<User>[] = [
    {
      key: 'user',
      header: 'User',
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">{row.fullName}</p>
          <p className="text-xs text-slate-500">
            {row.email} · {row.phone}
          </p>
        </div>
      ),
    },
    {
      key: 'role',
      header: 'Role',
      render: (row) => <StatusBadge status={row.role} />,
    },
    {
      key: 'status',
      header: 'Account Status',
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: 'location',
      header: 'Region',
      render: (row) => (
        <span className="text-xs text-slate-600">
          {[row.village, row.district].filter(Boolean).join(', ') || '—'}
        </span>
      ),
    },
    {
      key: 'joined',
      header: 'Created',
      render: (row) => <span className="text-xs text-slate-600">{formatDate(row.createdAt)}</span>,
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (row) => {
        const isSelf = row.id === currentAdmin?.id;
        return (
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setDetailUser(row)}
              className="btn-secondary px-2.5 py-1.5 text-xs"
            >
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              View
            </button>
            {!isSelf && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setRoleTarget(row);
                    setNextRole(row.role);
                  }}
                  className="btn-secondary px-2.5 py-1.5 text-xs"
                >
                  <Shield className="h-3.5 w-3.5" aria-hidden="true" />
                  Role
                </button>
                {row.status === 'ACTIVE' ? (
                  <button
                    type="button"
                    onClick={() => setStatusTarget({ target: row, nextStatus: 'INACTIVE' })}
                    className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50"
                  >
                    <UserX className="h-3.5 w-3.5" aria-hidden="true" />
                    Deactivate
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setStatusTarget({ target: row, nextStatus: 'ACTIVE' })}
                    className="btn-primary px-2.5 py-1.5 text-xs"
                  >
                    <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    Activate
                  </button>
                )}
              </>
            )}
          </div>
        );
      },
    },
  ];

  if (!isPreviewMode && loading) {
    return <LoadingSpinner label="Loading user accounts..." />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="User Management"
        description="Search accounts, filter by role or status, and manage account access. Actions require confirmation."
        badge={
          isPreviewMode ? (
            <StatusBadge status="PENDING" label="Sample Users" showDot={false} />
          ) : undefined
        }
      />

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700"
        >
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            {error}
          </span>
          <button
            type="button"
            onClick={() => void loadLiveUsers()}
            className="btn-secondary px-3 py-1.5 text-xs"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry
          </button>
        </div>
      )}

      <div className="card flex flex-col gap-3 p-4 md:flex-row md:items-center md:justify-between">
        <div className="w-full md:max-w-sm">
          <SearchBar
            value={search}
            onChange={(val) => {
              setSearch(val);
              if (isPreviewMode) previewPagination.resetPage();
            }}
            placeholder="Search by name, email, phone, or ID..."
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <FilterDropdown
            label="Role"
            value={roleFilter}
            onChange={(val) => {
              setRoleFilter(val);
              if (isPreviewMode) previewPagination.resetPage();
              else setLivePage(1);
            }}
            allLabel="All Roles"
            options={[
              { value: 'FARMER', label: 'Farmer' },
              { value: 'OPERATOR', label: 'Operator' },
              { value: 'OWNER', label: 'Owner' },
              { value: 'ADMIN', label: 'Admin' },
            ]}
          />
          <FilterDropdown
            label="Status"
            value={statusFilter}
            onChange={(val) => {
              setStatusFilter(val);
              if (isPreviewMode) previewPagination.resetPage();
              else setLivePage(1);
            }}
            allLabel="All Statuses"
            options={[
              { value: 'ACTIVE', label: 'Active' },
              { value: 'INACTIVE', label: 'Inactive' },
              { value: 'PENDING_APPROVAL', label: 'Pending Approval' },
              { value: 'REJECTED', label: 'Rejected' },
            ]}
          />
        </div>
      </div>

      <DataTable
        columns={columns}
        data={rows}
        keyExtractor={(row) => row.id}
        emptyTitle="No users match your filters"
        footer={
          isPreviewMode ? (
            <Pagination
              currentPage={previewPagination.currentPage}
              totalPages={previewPagination.totalPages}
              totalItems={previewPagination.totalItems}
              startIndex={previewPagination.startIndex}
              endIndex={previewPagination.endIndex}
              onPageChange={previewPagination.setPage}
            />
          ) : (
            <Pagination
              currentPage={livePage}
              totalPages={liveTotalPages}
              totalItems={liveTotal}
              startIndex={liveTotal === 0 ? 0 : (livePage - 1) * PAGE_SIZE + 1}
              endIndex={Math.min(livePage * PAGE_SIZE, liveTotal)}
              onPageChange={setLivePage}
            />
          )
        }
      />

      {/* User Details Modal */}
      <Modal
        open={Boolean(detailUser)}
        onClose={() => setDetailUser(null)}
        title={detailUser?.fullName ?? 'User Details'}
        description="Account metadata only — private business financials are not accessible here."
        size="sm"
        footer={
          <button type="button" onClick={() => setDetailUser(null)} className="btn-secondary">
            Close
          </button>
        }
      >
        {detailUser && (
          <dl className="space-y-2.5 text-xs">
            <div className="flex justify-between">
              <dt className="text-slate-500">User ID</dt>
              <dd className="font-semibold text-slate-900">{detailUser.id}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Role</dt>
              <dd>
                <StatusBadge status={detailUser.role} />
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Status</dt>
              <dd>
                <StatusBadge status={detailUser.status} />
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Email</dt>
              <dd className="text-slate-800">{detailUser.email}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Phone</dt>
              <dd className="text-slate-800">{detailUser.phone}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Created</dt>
              <dd className="text-slate-800">{formatDate(detailUser.createdAt)}</dd>
            </div>
          </dl>
        )}
      </Modal>

      {/* Role Picker Modal */}
      <Modal
        open={Boolean(roleTarget) && !confirmRoleOpen}
        onClose={() => setRoleTarget(null)}
        title="Manage User Role"
        description={roleTarget ? `Update role for ${roleTarget.fullName}.` : undefined}
        size="sm"
        footer={
          <>
            <button type="button" onClick={() => setRoleTarget(null)} className="btn-secondary">
              Cancel
            </button>
            <button
              type="button"
              disabled={!roleTarget || nextRole === roleTarget.role}
              onClick={() => setConfirmRoleOpen(true)}
              className="btn-primary"
            >
              Continue
            </button>
          </>
        }
      >
        <div className="space-y-3">
          <FormSelect
            label="Assign Role"
            value={nextRole}
            onChange={(e) => setNextRole(e.target.value as UserRole)}
            options={[
              { value: 'FARMER', label: 'Farmer' },
              { value: 'OPERATOR', label: 'Operator' },
              { value: 'OWNER', label: 'Owner' },
              { value: 'ADMIN', label: 'Admin (restricted — backend enforces)' },
            ]}
          />
          <p className="text-[11px] text-slate-500">
            Self-demotion and demoting the last active Admin are blocked on the backend (409).
          </p>
        </div>
      </Modal>

      {/* Confirmation for Role Change */}
      <ConfirmationDialog
        open={confirmRoleOpen}
        onClose={() => setConfirmRoleOpen(false)}
        onConfirm={() => void handleConfirmRoleChange()}
        title="Confirm Role Change"
        description={`Change ${roleTarget?.fullName ?? 'this user'}'s role from ${roleTarget?.role ?? ''} to ${nextRole}? This action is audit logged.`}
        confirmLabel={saving ? 'Saving...' : 'Confirm Role Change'}
        variant="warning"
      />

      {/* Confirmation for Status Change */}
      <ConfirmationDialog
        open={Boolean(statusTarget)}
        onClose={() => setStatusTarget(null)}
        onConfirm={() => void handleConfirmStatus()}
        title={
          statusTarget?.nextStatus === 'INACTIVE'
            ? 'Deactivate User Account'
            : 'Activate User Account'
        }
        description={`Set account status for "${statusTarget?.target.fullName ?? ''}" to ${statusTarget?.nextStatus ?? ''}? An audit log entry will be recorded.`}
        confirmLabel={
          saving
            ? 'Updating...'
            : statusTarget?.nextStatus === 'INACTIVE'
              ? 'Deactivate'
              : 'Activate'
        }
        variant={statusTarget?.nextStatus === 'INACTIVE' ? 'danger' : 'primary'}
      />
    </div>
  );
}
